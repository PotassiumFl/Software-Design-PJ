import type { UndoableCommand } from "../command/UndoableCommand.js";

export class CommandHistory {
	private readonly undoStack: UndoableCommand[] = [];
	private readonly redoStack: UndoableCommand[] = [];
	private committed = 0;

	execute(command: UndoableCommand): string {
		const result = command.execute();
		if (result.startsWith("error:")) {
			return result;
		}
		this.undoStack.push(command);
		this.redoStack.length = 0;
		this.committed += 1;
		return result;
	}

	undo(): string {
		const command = this.undoStack.pop();
		if (!command) {
			return "error: nothing to undo";
		}
		this.redoStack.push(command);
		return command.undo();
	}

	redo(): string {
		const command = this.redoStack.pop();
		if (!command) {
			return "error: nothing to redo";
		}
		this.undoStack.push(command);
		return command.redo();
	}

	clear(): void {
		this.undoStack.length = 0;
		this.redoStack.length = 0;
		this.committed = 0;
	}

	/** 成功进入撤销栈的次数。undo / redo 只搬移已有记录，不增加这个计数。 */
	committedCount(): number {
		return this.committed;
	}

	/** 撤销并丢掉最近 count 次新提交的编辑。 */
	discardNewest(count: number): void {
		for (let i = 0; i < count; i++) {
			const command = this.undoStack.pop();
			command?.undo();
			this.committed -= 1;
		}
		this.redoStack.length = 0;
	}
}
