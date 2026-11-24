import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { CommandDispatcher } from "../../src/cli/CommandDispatcher.js";
import { CommandLineTokenizer } from "../../src/cli/CommandLineTokenizer.js";
import { createEditorSession } from "../../src/cli/createSession.js";
import type { HostRegistries } from "../../src/host/assemble.js";

const BANNER = "svg-editor 0.1 — type 'help' for commands";

/** 按 REPL 的规则回放命令文件，输出提示符、命令和结果。 */
export function replay(registries: HostRegistries, script: string): string {
	const dispatcher = new CommandDispatcher(
		createEditorSession(registries),
		registries.commands,
	);
	const out = [BANNER, ""];
	for (const line of script.split(/\r?\n/)) {
		const tokens = CommandLineTokenizer.tokenize(line);
		if (tokens.length === 0) {
			continue;
		}
		out.push(`svg> ${line.trim()}`);
		if (tokens[0] === "quit") {
			break;
		}
		try {
			const message = dispatcher.dispatch(tokens);
			if (message !== null) {
				out.push(message);
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			out.push(`error: ${msg}`);
		}
	}
	return `${out.join("\n")}\n`;
}

/** dir 会话使用的固定目录：两个子目录、两个文件，没有日志。 */
export function seedListingDir(dir: string): void {
	mkdirSync(path.join(dir, "docs"), { recursive: true });
	mkdirSync(path.join(dir, "plugins"), { recursive: true });
	writeFileSync(path.join(dir, "demo.svg"), "<svg/>\n");
	writeFileSync(path.join(dir, "package.json"), "{}\n");
}
