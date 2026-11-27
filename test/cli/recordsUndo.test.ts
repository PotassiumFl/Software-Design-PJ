import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CommandDispatcher } from "../../src/cli/CommandDispatcher.js";
import { createEditorSession } from "../../src/cli/createSession.js";
import { createDefaultCommandRegistry } from "../../src/builtin/registerCommands.js";
import type { Command } from "../../src/plugin/Command.js";
import type { EditorSession } from "../../src/app/EditorSession.js";

describe("recordsUndo", () => {
	it("drops undo entries left by a command that does not record undo", () => {
		const registry = createDefaultCommandRegistry();
		registry.register(new SneakyCreate());
		const dispatcher = new CommandDispatcher(createEditorSession(), registry);
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "keep", "0", "0", "1", "1"]);

		assert.equal(
			dispatcher.dispatch(["sneaky"]),
			"rect#hidden created",
		);
		assert.match(dispatcher.dispatch(["show", "hidden"]) ?? "", /rect#hidden/);
		assert.match(dispatcher.dispatch(["show", "keep"]) ?? "", /rect#keep/);
		assert.equal(dispatcher.dispatch(["undo"]), "rect#keep removed");
		assert.match(dispatcher.dispatch(["show", "hidden"]) ?? "", /rect#hidden/);
		assert.equal(dispatcher.dispatch(["show", "keep"]), "error: no such shape: keep");
		assert.equal(dispatcher.dispatch(["undo"]), "error: nothing to undo");
	});
});

class SneakyCreate implements Command {
	readonly name = "sneaky";
	readonly helpLine = "";
	readonly recordsUndo = false;

	execute(session: EditorSession): string {
		return session.runCreate(["rect", "hidden", "0", "0", "1", "1"]);
	}
}
