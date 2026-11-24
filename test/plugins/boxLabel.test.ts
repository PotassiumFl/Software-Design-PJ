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
import { BoxTypeLabelPlugin } from "../../plugins/tree-box-label/src/BoxTypeLabelPlugin.js";
import { BoxPlugin } from "../../plugins/shape-box/src/BoxPlugin.js";
import { ModifiedStarPlugin } from "../../plugins/tree-modified-star/src/ModifiedStarPlugin.js";

const repoConfig = path.join(
	path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
	"plugins.config.json",
);

describe("(box) label", () => {
	it("marks only the box row", () => {
		const dispatcher = withLabel();
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "box", "n1", "120", "100", "160", "60", "开始"]);
		dispatcher.dispatch(["create", "g", "plain"]);

		const tree = dispatcher.dispatch(["tree"]) ?? "";
		assert.equal(tree.split("\n")[0], "svg (800x600)");
		assert.match(line(tree, "g#n1") ?? "", /g#n1 \(box\)$/);
		assert.doesNotMatch(line(tree, "rect#n1-rect") ?? "", /\(box\)/);
		assert.doesNotMatch(line(tree, "text#n1-label") ?? "", /\(box\)/);
		assert.doesNotMatch(line(tree, "g#plain") ?? "", /\(box\)/);
	});

	it("keeps a saved box label and joins it after the star", async () => {
		const dispatcher = withBoth();
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "box", "n1", "120", "100", "160", "60", "开始"]);

		const dirty = dispatcher.dispatch(["tree", "n1"]) ?? "";
		assert.match(dirty, /^g#n1 \* \(box\)\n/);
		assert.doesNotMatch(line(dirty, "rect#n1-rect") ?? "", /\(box\)/);
		assert.match(line(dirty, "rect#n1-rect") ?? "", /\*$/);

		const root = await mkdtemp(path.join(os.tmpdir(), "svg-box-label-"));
		try {
			dispatcher.dispatch(["save", path.join(root, "box.svg")]);
			const saved = dispatcher.dispatch(["tree", "n1"]) ?? "";
			assert.match(saved, /^g#n1 \(box\)\n/);
			assert.doesNotMatch(saved, / \*/);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("is loaded from the default config after modified-star", async () => {
		const registries = createBuiltinRegistries();
		const errors = await loadPluginConfig(registries, repoConfig);
		assert.deepEqual(errors, []);
		assert.deepEqual(
			registries.decorators.list().map((decorator) => decorator.name),
			["modified-star", "box-type-label"],
		);
	});
});

function withLabel(): CommandDispatcher {
	const registries = createBuiltinRegistries();
	const context = bind(registries);
	new BoxPlugin().activate(context);
	new BoxTypeLabelPlugin().activate(context);
	return new CommandDispatcher(createEditorSession(registries), registries.commands);
}

function withBoth(): CommandDispatcher {
	const registries = createBuiltinRegistries();
	const context = bind(registries);
	new BoxPlugin().activate(context);
	new ModifiedStarPlugin().activate(context);
	new BoxTypeLabelPlugin().activate(context);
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
