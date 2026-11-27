import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export type MetricCategory = "kernel" | "assembly" | "plugin" | "vscode";

export type FileMetric = {
	path: string;
	category: MetricCategory;
	fromLines: number;
	toLines: number;
	fromComplexity: number;
	toComplexity: number;
};

export type CategoryTotal = {
	files: number;
	fromLines: number;
	toLines: number;
	fromComplexity: number;
	toComplexity: number;
};

export type MetricsReport = {
	fromRef: string;
	toRef: string;
	fromHash: string;
	toHash: string;
	note: string;
	files: FileMetric[];
	totals: Record<MetricCategory, CategoryTotal>;
	markdown: string;
};

const DUTY: Record<MetricCategory, string> = {
	kernel:
		"编辑器行为与扩展点。src/app、src/command、src/model、src/io、src/plugin、src/builtin、src/cli。",
	assembly: "组合根与插件加载。src/host 与 plugins.config.json。",
	plugin: "可选插件。plugins/ 下的源文件。没有插件包时这一类为 0。",
	vscode: "VSCode 扩展 vscode/svg-ext。单独列出，不计入 CLI 增量。",
};

const CODE_EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json"]);

export function classify(file: string): MetricCategory | null {
	const normalized = file.replaceAll("\\", "/");
	if (
		normalized.includes("/dist/") ||
		normalized.includes("/node_modules/") ||
		normalized.endsWith(".map") ||
		normalized.endsWith("package-lock.json")
	) {
		return null;
	}
	if (!CODE_EXT.has(path.posix.extname(normalized))) {
		return null;
	}
	if (normalized.startsWith("vscode/svg-ext/")) {
		return "vscode";
	}
	if (normalized.startsWith("plugins/")) {
		return "plugin";
	}
	if (normalized.startsWith("src/host/") || normalized === "plugins.config.json") {
		return "assembly";
	}
	if (normalized.startsWith("src/")) {
		return "kernel";
	}
	return null;
}

/** 去掉注释后仍有代码的行。 */
export function codeLineCount(source: string): number {
	let inBlock = false;
	let count = 0;
	for (const line of source.split(/\r?\n/)) {
		let code = "";
		let i = 0;
		while (i < line.length) {
			if (inBlock) {
				const end = line.indexOf("*/", i);
				if (end < 0) {
					i = line.length;
					break;
				}
				inBlock = false;
				i = end + 2;
				continue;
			}
			if (line.startsWith("//", i)) {
				break;
			}
			if (line.startsWith("/*", i)) {
				inBlock = true;
				i += 2;
				continue;
			}
			code += line[i];
			i += 1;
		}
		if (code.trim().length > 0) {
			count += 1;
		}
	}
	return count;
}

/**
 * 文件圈复杂度：没有代码时为 0，否则为 1 加决策点。
 * 决策点是 if、else if、for、while、case、catch、&&、||、?? 和三元 ?。
 * 注释、字符串、可选链 ?. 不计入。
 */
export function complexityOf(source: string): number {
	if (codeLineCount(source) === 0) {
		return 0;
	}
	return 1 + decisionCount(stripCommentsAndStrings(source));
}

export function buildReport(options?: {
	from?: string;
	to?: string;
}): MetricsReport {
	const fromRef = options?.from ?? "final";
	const requestedTo = options?.to;
	const useP2 = requestedTo === undefined && resolveRef("p2") !== null;
	const toRef = requestedTo ?? (useP2 ? "p2" : "HEAD");
	const fromHash = resolveRef(fromRef);
	const toHash = resolveRef(toRef);
	if (!fromHash || !toHash) {
		throw new Error(`missing git ref: ${fromHash ? toRef : fromRef}`);
	}
	const note =
		toRef === "p2"
			? "对比标签 final 与 p2。"
			: "标签 p2 尚未打上，本次对比 final 与当前 HEAD。打上 p2 后重新运行脚本即可。";

	const paths = new Set([
		...listFiles(fromRef),
		...listFiles(toRef),
	]);
	const files: FileMetric[] = [];
	for (const file of [...paths].sort()) {
		const category = classify(file);
		if (!category) {
			continue;
		}
		const fromText = readFileAt(fromRef, file);
		const toText = readFileAt(toRef, file);
		files.push({
			path: file,
			category,
			fromLines: fromText === null ? 0 : codeLineCount(fromText),
			toLines: toText === null ? 0 : codeLineCount(toText),
			fromComplexity: fromText === null ? 0 : complexityOf(fromText),
			toComplexity: toText === null ? 0 : complexityOf(toText),
		});
	}

	const totals = emptyTotals();
	for (const file of files) {
		const bucket = totals[file.category];
		bucket.files += 1;
		bucket.fromLines += file.fromLines;
		bucket.toLines += file.toLines;
		bucket.fromComplexity += file.fromComplexity;
		bucket.toComplexity += file.toComplexity;
	}

	const report: MetricsReport = {
		fromRef,
		toRef,
		fromHash,
		toHash,
		note,
		files,
		totals,
		markdown: "",
	};
	report.markdown = renderMarkdown(report);
	return report;
}

function renderMarkdown(report: MetricsReport): string {
	const cli = (["kernel", "assembly", "plugin"] as const).map((category) =>
		totalRow(category, report.totals[category]),
	);
	const lines = [
		"# 度量",
		"",
		report.note,
		"",
		`- from: \`${report.fromRef}\` (\`${report.fromHash}\`)`,
		`- to: \`${report.toRef}\` (\`${report.toHash}\`)`,
		"",
		"行数是去掉注释和空行之后的代码行。圈复杂度按文件计算：该文件有代码时为 1 加决策点数，决策点为 `if`、`else if`、`for`、`while`、`case`、`catch`、`&&`、`||`、`??` 和三元 `?`。注释、字符串和可选链 `?.` 不计入。依赖包、构建产物、测试和文档不计入。",
		"",
		"## CLI",
		"",
		"| 类别 | 职责 | 文件数 | final 行数 | 当前行数 | 行数增量 | final 复杂度 | 当前复杂度 | 复杂度增量 |",
		"| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
		...cli,
		"",
		"## VSCode 扩展",
		"",
		"这一节不计入上面的 CLI 增量。",
		"",
		"| 类别 | 职责 | 文件数 | final 行数 | 当前行数 | 行数增量 | final 复杂度 | 当前复杂度 | 复杂度增量 |",
		"| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
		totalRow("vscode", report.totals.vscode),
		"",
		"## 文件",
		"",
		"| 路径 | 类别 | final 行数 | 当前行数 | 行数增量 | final 复杂度 | 当前复杂度 | 复杂度增量 |",
		"| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
		...report.files.map((file) => fileRow(file)),
		"",
	];
	return lines.join("\n");
}

function totalRow(category: MetricCategory, total: CategoryTotal): string {
	return `| ${categoryLabel(category)} | ${DUTY[category]} | ${total.files} | ${total.fromLines} | ${total.toLines} | ${delta(total.fromLines, total.toLines)} | ${total.fromComplexity} | ${total.toComplexity} | ${delta(total.fromComplexity, total.toComplexity)} |`;
}

function fileRow(file: FileMetric): string {
	return `| \`${file.path}\` | ${categoryLabel(file.category)} | ${file.fromLines} | ${file.toLines} | ${delta(file.fromLines, file.toLines)} | ${file.fromComplexity} | ${file.toComplexity} | ${delta(file.fromComplexity, file.toComplexity)} |`;
}

function categoryLabel(category: MetricCategory): string {
	switch (category) {
		case "kernel":
			return "内核";
		case "assembly":
			return "装配";
		case "plugin":
			return "插件";
		case "vscode":
			return "VSCode";
	}
}

function delta(before: number, after: number): string {
	const value = after - before;
	return value > 0 ? `+${value}` : String(value);
}

function emptyTotals(): Record<MetricCategory, CategoryTotal> {
	return {
		kernel: zeroTotal(),
		assembly: zeroTotal(),
		plugin: zeroTotal(),
		vscode: zeroTotal(),
	};
}

function zeroTotal(): CategoryTotal {
	return {
		files: 0,
		fromLines: 0,
		toLines: 0,
		fromComplexity: 0,
		toComplexity: 0,
	};
}

function decisionCount(source: string): number {
	let text = source;
	let count = 0;
	const take = (pattern: RegExp) => {
		const matches = text.match(pattern);
		count += matches?.length ?? 0;
		text = text.replace(pattern, " ");
	};
	take(/\belse\s+if\b/g);
	take(/\bif\b/g);
	take(/\bfor\b/g);
	take(/\bwhile\b/g);
	take(/\bcase\b/g);
	take(/\bcatch\b/g);
	take(/&&/g);
	take(/\|\|/g);
	take(/\?\?/g);
	take(/\?(?!\.)/g);
	return count;
}

function stripCommentsAndStrings(source: string): string {
	let out = "";
	let i = 0;
	while (i < source.length) {
		const two = source.slice(i, i + 2);
		if (two === "//") {
			const end = source.indexOf("\n", i);
			i = end < 0 ? source.length : end;
			continue;
		}
		if (two === "/*") {
			const end = source.indexOf("*/", i + 2);
			i = end < 0 ? source.length : end + 2;
			continue;
		}
		const quote = source[i];
		if (quote === '"' || quote === "'" || quote === "`") {
			i = skipString(source, i);
			out += " ";
			continue;
		}
		out += source[i];
		i += 1;
	}
	return out;
}

function skipString(source: string, start: number): number {
	const quote = source[start];
	let i = start + 1;
	while (i < source.length) {
		if (source[i] === "\\") {
			i += 2;
			continue;
		}
		if (source[i] === quote) {
			return i + 1;
		}
		i += 1;
	}
	return source.length;
}

function listFiles(ref: string): string[] {
	const output = git(["ls-tree", "-r", "--name-only", ref]);
	return output.split(/\r?\n/).filter((line) => line.length > 0);
}

function readFileAt(ref: string, file: string): string | null {
	try {
		return execFileSync("git", ["show", `${ref}:${file}`], {
			encoding: "utf8",
			cwd: repoRoot(),
			stdio: ["ignore", "pipe", "ignore"],
		});
	} catch {
		return null;
	}
}

function resolveRef(ref: string): string | null {
	try {
		const hash = git(["rev-parse", "--verify", "--quiet", ref]);
		return hash.trim() || null;
	} catch {
		return null;
	}
}

function git(args: string[]): string {
	return execFileSync("git", args, {
		encoding: "utf8",
		cwd: repoRoot(),
	});
}

let root: string | undefined;

function repoRoot(): string {
	if (!root) {
		root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
			encoding: "utf8",
		}).trim();
	}
	return root;
}

function main(): void {
	const args = process.argv.slice(2);
	const from = readArg(args, "--from");
	const to = readArg(args, "--to");
	const out = readArg(args, "--out") ?? path.join("docs", "metrics", "report.md");
	const report = buildReport({
		from,
		to,
	});
	const target = path.resolve(repoRoot(), out);
	mkdirSync(path.dirname(target), { recursive: true });
	writeFileSync(target, report.markdown, "utf8");
	process.stdout.write(`${target}\n`);
}

function readArg(args: string[], name: string): string | undefined {
	const index = args.indexOf(name);
	if (index < 0) {
		return undefined;
	}
	return args[index + 1];
}

const invokedDirectly =
	process.argv[1] !== undefined &&
	import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
	main();
}
