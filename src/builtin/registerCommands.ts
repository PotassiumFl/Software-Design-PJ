import type { EditorSession } from "../app/EditorSession.js";
import { INVALID_ARGUMENTS } from "../command/CommandMessages.js";
import type { ZOrderDirection } from "../command/ZOrderCommand.js";
import type { Command } from "../plugin/Command.js";
import { CommandRegistry } from "../plugin/CommandRegistry.js";

class InitCommand implements Command {
	readonly name = "init";
	readonly helpLine = "init [w] [h]     — new canvas (default 800×600)";
	readonly recordsUndo = false;
	execute(session: EditorSession, tokens: string[]): string {
		const width = tokens.length >= 2 ? Number(tokens[1]) : 800;
		const height = tokens.length >= 3 ? Number(tokens[2]) : 600;
		return session.runInit(width, height);
	}
}

class ReadCommand implements Command {
	readonly name = "read";
	readonly helpLine = "read <file.svg>  — load SVG";
	readonly recordsUndo = false;
	execute(session: EditorSession, tokens: string[]): string {
		const filePath = tokens[1];
		if (!filePath) {
			return INVALID_ARGUMENTS;
		}
		return session.runRead(filePath);
	}
}

class SaveCommand implements Command {
	readonly name = "save";
	readonly helpLine = "save [file.svg]  — save SVG";
	readonly recordsUndo = false;
	execute(session: EditorSession, tokens: string[]): string {
		return session.runSave(tokens[1]);
	}
}

class CanvasCommand implements Command {
	readonly name = "canvas";
	readonly helpLine = "canvas [w] [h]   — show or resize canvas";
	readonly recordsUndo = false;
	execute(session: EditorSession, tokens: string[]): string {
		if (tokens.length === 1) {
			return session.runCanvas();
		}
		if (tokens.length >= 3) {
			return session.runCanvas(Number(tokens[1]), Number(tokens[2]));
		}
		return INVALID_ARGUMENTS;
	}
}

class CreateCommand implements Command {
	readonly name = "create";
	readonly helpLine = "create …         — create shape";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		return session.runCreate(tokens.slice(1));
	}
}

class DeleteCommand implements Command {
	readonly name = "delete";
	readonly helpLine = "delete <id>      — delete shape";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		const id = tokens[1];
		if (!id) {
			return INVALID_ARGUMENTS;
		}
		return session.runDelete(id);
	}
}

class MoveCommand implements Command {
	readonly name = "move";
	readonly helpLine = "move <id> dx dy  — move shape";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		const id = tokens[1];
		const dx = tokens.length >= 3 ? Number(tokens[2]) : Number.NaN;
		const dy = tokens.length >= 4 ? Number(tokens[3]) : Number.NaN;
		if (!id) {
			return INVALID_ARGUMENTS;
		}
		return session.runMove(id, dx, dy);
	}
}

class ScaleCommand implements Command {
	readonly name = "scale";
	readonly helpLine = "scale <id> f     — scale shape";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		const id = tokens[1];
		const factor = tokens.length >= 3 ? Number(tokens[2]) : Number.NaN;
		if (!id) {
			return INVALID_ARGUMENTS;
		}
		return session.runScale(id, factor);
	}
}

class SetCommand implements Command {
	readonly name = "set";
	readonly helpLine = "set <id> attr v  — set attribute";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		const id = tokens[1];
		const attribute = tokens[2];
		const value = tokens[3];
		if (!id || attribute === undefined || value === undefined) {
			return INVALID_ARGUMENTS;
		}
		return session.runSet(id, attribute, value);
	}
}

class GroupCommand implements Command {
	readonly name = "group";
	readonly helpLine = "group …          — group shapes";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		const newGroupId = tokens[1];
		const memberIds = tokens.slice(2);
		if (!newGroupId || memberIds.length === 0) {
			return INVALID_ARGUMENTS;
		}
		return session.runGroup(newGroupId, memberIds);
	}
}

class UngroupCommand implements Command {
	readonly name = "ungroup";
	readonly helpLine = "ungroup <gid>    — ungroup";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		const groupId = tokens[1];
		if (!groupId) {
			return INVALID_ARGUMENTS;
		}
		return session.runUngroup(groupId);
	}
}

class AddToCommand implements Command {
	readonly name = "addto";
	readonly helpLine = "addto <gid> <id> — move into group";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		const groupId = tokens[1];
		const shapeId = tokens[2];
		if (!groupId || !shapeId) {
			return INVALID_ARGUMENTS;
		}
		return session.runAddTo(groupId, shapeId);
	}
}

class FrontCommand implements Command {
	readonly name = "front";
	readonly helpLine = "front/back <id>  — z-order";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		return runZOrder(session, "front", tokens);
	}
}

class BackCommand implements Command {
	readonly name = "back";
	readonly helpLine = "";
	readonly recordsUndo = true;
	execute(session: EditorSession, tokens: string[]): string {
		return runZOrder(session, "back", tokens);
	}
}

class TreeCommand implements Command {
	readonly name = "tree";
	readonly helpLine = "tree [id]        — structure tree";
	readonly recordsUndo = false;
	execute(session: EditorSession, tokens: string[]): string {
		return session.runTree(tokens[1]);
	}
}

class ShowCommand implements Command {
	readonly name = "show";
	readonly helpLine = "show <id>        — shape details";
	readonly recordsUndo = false;
	execute(session: EditorSession, tokens: string[]): string {
		const id = tokens[1];
		if (!id) {
			return INVALID_ARGUMENTS;
		}
		return session.runShow(id);
	}
}

class UndoCommand implements Command {
	readonly name = "undo";
	readonly helpLine = "undo / redo      — edit history";
	readonly recordsUndo = false;
	execute(session: EditorSession): string {
		return session.runUndo();
	}
}

class RedoCommand implements Command {
	readonly name = "redo";
	readonly helpLine = "";
	readonly recordsUndo = false;
	execute(session: EditorSession): string {
		return session.runRedo();
	}
}

class HelpCommand implements Command {
	readonly name = "help";
	readonly helpLine = "help             — this message";
	readonly recordsUndo = false;
	constructor(private readonly registry: CommandRegistry) {}
	execute(): string {
		return this.registry.helpText();
	}
}

class QuitCommand implements Command {
	readonly name = "quit";
	readonly helpLine = "quit             — exit";
	readonly recordsUndo = false;
	execute(): null {
		return null;
	}
}

function runZOrder(
	session: EditorSession,
	direction: ZOrderDirection,
	tokens: string[],
): string {
	const id = tokens[1];
	if (!id) {
		return INVALID_ARGUMENTS;
	}
	return session.runZOrder(id, direction);
}

/** 按第一阶段 help 的顺序注册内置命令。dir 与 stats 不在这里。 */
export function registerBuiltinCommands(registry: CommandRegistry): void {
	registry.register(new InitCommand());
	registry.register(new ReadCommand());
	registry.register(new SaveCommand());
	registry.register(new CanvasCommand());
	registry.register(new CreateCommand());
	registry.register(new DeleteCommand());
	registry.register(new MoveCommand());
	registry.register(new ScaleCommand());
	registry.register(new SetCommand());
	registry.register(new GroupCommand());
	registry.register(new UngroupCommand());
	registry.register(new AddToCommand());
	registry.register(new FrontCommand());
	registry.register(new BackCommand());
	registry.register(new TreeCommand());
	registry.register(new ShowCommand());
	registry.register(new UndoCommand());
	registry.register(new RedoCommand());
	registry.register(new HelpCommand(registry));
	registry.register(new QuitCommand());
}

export function createDefaultCommandRegistry(): CommandRegistry {
	const registry = new CommandRegistry();
	registerBuiltinCommands(registry);
	return registry;
}
