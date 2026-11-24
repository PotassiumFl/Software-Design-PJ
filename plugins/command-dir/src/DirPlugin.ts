import { readdirSync } from "node:fs";

import type { Command } from "../../../src/plugin/Command.js";
import type {
	DirectoryEntry,
	DirectoryListing,
} from "../../../src/plugin/DirectoryListing.js";
import type { PluginContext } from "../../../src/plugin/PluginContext.js";

/**
 * 文件系统适配器。只看 Dirent 自身类型，不 stat、不进入链接目标。
 * isDirectory() 为目录；符号链接、目录联接和其他特殊项记为文件。
 */
export class NodeFsDirectoryListing implements DirectoryListing {
	list(dir: string): DirectoryEntry[] {
		return readdirSync(dir, { withFileTypes: true }).map((entry) => ({
			name: entry.name,
			kind: entry.isDirectory() ? "dir" : "file",
		}));
	}
}

export class DirCommand implements Command {
	readonly name = "dir";
	readonly helpLine = "dir              — list directory";
	readonly recordsUndo = false;

	constructor(
		private readonly listing: DirectoryListing,
		private readonly currentDirectory: () => string = () => process.cwd(),
	) {}

	execute(
		_session: Parameters<Command["execute"]>[0],
		tokens: string[],
	): string {
		if (tokens.length !== 1) {
			return "error: invalid arguments";
		}
		const dir = this.currentDirectory();
		try {
			return renderDirectory(this.listing.list(dir));
		} catch {
			return `error: cannot read directory: ${dir}`;
		}
	}
}

/** 配置装配使用默认导出；代码装配可以传入同一个目录访问接口。 */
export class DirPlugin {
	constructor(
		private readonly listing: DirectoryListing = new NodeFsDirectoryListing(),
		private readonly currentDirectory: () => string = () => process.cwd(),
	) {}

	activate(ctx: PluginContext): void {
		ctx.registerCommand(new DirCommand(this.listing, this.currentDirectory));
	}
}

export default new DirPlugin();

function renderDirectory(entries: readonly DirectoryEntry[]): string {
	const visible = entries.filter((entry) => entry.name !== "." && entry.name !== "..");
	if (visible.length === 0) {
		return "(empty directory)";
	}
	const sorted = [...visible].sort((left, right) => {
		if (left.kind !== right.kind) {
			return left.kind === "dir" ? -1 : 1;
		}
		return left.name.localeCompare(right.name, "en");
	});
	// [DIR] 少一个字符，多补一格，名称与 [FILE] 对齐。
	return sorted
		.map((entry) => {
			const tag = entry.kind === "dir" ? "[DIR] " : "[FILE]";
			return `${tag} ${entry.name}`;
		})
		.join("\n");
}
