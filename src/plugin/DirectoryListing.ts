export type DirectoryEntryKind = "dir" | "file";

export interface DirectoryEntry {
	name: string;
	kind: DirectoryEntryKind;
}

/** 目录列表端口。dir 命令以后通过它访问文件系统，本阶段不提供实现。 */
export interface DirectoryListing {
	list(dir: string): DirectoryEntry[];
}
