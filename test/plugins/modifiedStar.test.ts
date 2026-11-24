import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

import { CommandDispatcher } from "../../src/cli/CommandDispatcher.js";
import { createEditorSession } from "../../src/cli/createSession.js";
import { createBuiltinRegistries } from "../../src/host/assemble.js";
import { loadPluginConfig } from "../../src/host/loadPlugins.js";
import type { PluginContext } from "../../src/plugin/PluginContext.js";
import { ModifiedStarPlugin } from "../../plugins/tree-modified-star/src/ModifiedStarPlugin.js";

const repoConfig = path.join(
	path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
	"plugins.config.json",
);

describe("modified-star", () => {
	it("marks a new document until the first save", () => {
		const dispatcher = withStar();
		dispatcher.dispatch(["init"]);
		assert.equal(dispatcher.dispatch(["tree"]), "svg (800x600) *");
		dispatcher.dispatch(["create", "rect", "child", "0", "0", "10", "10"]);
		const tree = dispatcher.dispatch(["tree"]) ?? "";
		assert.equal(tree.split("\n")[0], "svg (800x600) *");
		assert.match(line(tree, "rect#child") ?? "", /\*$/);
	});

	it("clears stars on save, marks the edited shape, and clears them when undo returns to the save point", async () => {
		const dispatcher = withStar();
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "child", "0", "0", "10", "10"]);
		dispatcher.dispatch(["group", "container", "child"]);

		const root = await mkdtemp(path.join(os.tmpdir(), "svg-star-"));
		try {
			const file = path.join(root, "doc.svg");
			dispatcher.dispatch(["save", file]);
			assertNoStars(dispatcher.dispatch(["tree"]) ?? "");

			dispatcher.dispatch(["set", "child", "fill", "red"]);
			const edited = dispatcher.dispatch(["tree"]) ?? "";
			assert.equal(edited.split("\n")[0], "svg (800x600) *");
			assert.doesNotMatch(line(edited, "g#container") ?? "", /\*$/);
			assert.match(line(edited, "rect#child") ?? "", /\*$/);

			dispatcher.dispatch(["undo"]);
			assertNoStars(dispatcher.dispatch(["tree"]) ?? "");

			dispatcher.dispatch(["set", "child", "fill", "red"]);
			dispatcher.dispatch(["undo"]);
			dispatcher.dispatch(["redo"]);
			assert.match(line(dispatcher.dispatch(["tree"]) ?? "", "rect#child") ?? "", /\*$/);
			dispatcher.dispatch(["undo"]);
			assertNoStars(dispatcher.dispatch(["tree"]) ?? "");

			dispatcher.dispatch(["canvas", "400", "200"]);
			const resized = dispatcher.dispatch(["tree"]) ?? "";
			assert.equal(resized.split("\n")[0], "svg (400x200) *");
			assert.doesNotMatch(line(resized, "rect#child") ?? "", /\*$/);

			const loaded = withStar();
			loaded.dispatch(["read", file]);
			assertNoStars(loaded.dispatch(["tree"]) ?? "");
			loaded.dispatch(["move", "child", "5", "0"]);
			assert.match(line(loaded.dispatch(["tree"]) ?? "", "rect#child") ?? "", /\*$/);
			assert.equal(loaded.dispatch(["tree"])?.split("\n")[0], "svg (800x600) *");
			loaded.dispatch(["undo"]);
			assertNoStars(loaded.dispatch(["tree"]) ?? "");
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("leaves phase 1 tree text unchanged when the decorator is absent", () => {
		const registries = createBuiltinRegistries();
		const dispatcher = new CommandDispatcher(
			createEditorSession(registries),
			registries.commands,
		);
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "r1", "0", "0", "10", "10"]);
		assert.equal(
			dispatcher.dispatch(["tree"]),
			["svg (800x600)", "└── rect#r1    x=0 y=0 w=10 h=10"].join("\n"),
		);
	});

	it("is loaded from the default config", async () => {
		const registries = createBuiltinRegistries();
		const errors = await loadPluginConfig(registries, repoConfig);
		assert.deepEqual(errors, []);
		assert.equal(registries.decorators.has("modified-star"), true);
		const dispatcher = new CommandDispatcher(
			createEditorSession(registries),
			registries.commands,
		);
		dispatcher.dispatch(["init"]);
		assert.equal(dispatcher.dispatch(["tree"]), "svg (800x600) *");
	});
});

function withStar(): CommandDispatcher {
	const registries = createBuiltinRegistries();
	new ModifiedStarPlugin().activate(bind(registries));
	return new CommandDispatcher(createEditorSession(registries), registries.commands);
}

function bind(registries: ReturnType<typeof createBuiltinRegistries>): PluginContext {
	return {
		registerShape: (provider) => registries.shapes.register(provider),
		registerCommand: (command) => registries.commands.register(command),
		registerAttribute: (handler) => registries.attributes.register(handler),
		registerDecorator: (decorator) => registries.decorators.register(decorator),
	};
}

function line(tree: string, label: string): string | undefined {
	return tree.split("\n").find((entry) => entry.includes(label));
}

function assertNoStars(tree: string): void {
	assert.equal(tree.split("\n")[0], "svg (800x600)");
	assert.doesNotMatch(tree, / \*/);
}
