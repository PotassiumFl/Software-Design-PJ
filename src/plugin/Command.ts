import type { EditorSession } from "../app/EditorSession.js";

/** 一条可注册命令。`recordsUndo` 表示成功执行后是否进入撤销栈。 */
export interface Command {
	readonly name: string;
	readonly helpLine: string;
	readonly recordsUndo: boolean;
	execute(session: EditorSession, tokens: string[]): string | null;
}
