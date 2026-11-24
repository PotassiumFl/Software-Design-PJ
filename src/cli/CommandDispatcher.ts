import type { EditorSession } from "../app/EditorSession.js";
import { createDefaultCommandRegistry } from "../builtin/registerCommands.js";
import { CommandRegistry } from "../plugin/CommandRegistry.js";

export class CommandDispatcher {
	constructor(
		private readonly session: EditorSession,
		private readonly commands: CommandRegistry = createDefaultCommandRegistry(),
	) {}

	dispatch(tokens: string[]): string | null {
		if (tokens.length === 0) {
			return null;
		}
		const name = tokens[0];
		if (name === undefined) {
			return null;
		}
		const command = this.commands.find(name);
		if (command === undefined) {
			return `error: unknown command: ${name}`;
		}
		const mark = this.session.editCount();
		const result = command.execute(this.session, tokens);
		const extra = this.session.editCount() - mark;
		if (!command.recordsUndo && extra > 0) {
			this.session.revertNewestEdits(extra);
		}
		return result;
	}
}
