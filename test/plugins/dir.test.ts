import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

import { CommandDispatcher } from "../../src/cli/CommandDispatcher.js";
import { createEditorSession } from "../../src/cli/createSession.js";
import { createDefaultCommandRegistry } from "../../src/builtin/registerCommands.js";
import {
	createBuiltinRegistries,
	type HostRegistries,
} from "../../src/host/assemble.js";
import { loadPluginConfig, activateChecked } from "../../src/host/loadPlugins.js";
import type { DirectoryEntry, DirectoryListing } from "../../src/plugin/DirectoryListing.js";
import type { PluginContext } from "../../src/plugin/PluginContext.js";
import {
	DirCommand,
	DirPlugin,
	NodeFsDirectoryListing,
} from "../../plugins/command-dir/src/DirPlugin.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const repoConfig = path.join(repoRoot, "plugins.config.json");

class FakeListing implements DirectoryListing {
	seen = "";
	calls = 0;

	constructor(private readonly result: DirectoryEntry[] | Error) {}

	list(dir: string): DirectoryEntry[] {
		this.calls += 1;
		this.seen = dir;
		if (this.result instanceof Error) {
			throw this.result;
		}
		return this.result;
	}
}

describe("dir", { concurrency: 1 }, () => {
	it("sorts directories before files and keeps hidden names", () => {
		const entries: DirectoryEntry[] = [
			{ name: "file2", kind: "file" },
			{ name: "plugins", kind: "dir" },
			{ name: ".hidden", kind: "file" },
			{ name: ".", kind: "dir" },
			{ name: "docs", kind: "dir" },
			{ name: "..", kind: "dir" },
			{ name: "file10", kind: "file" },
			{ name: ".git", kind: "dir" },
		];
		const before = entries.map((entry) => ({ ...entry }));
		const listing = new FakeListing(entries);
		const command = new DirCommand(listing, () => "D:\\work");

		assert.equal(
			command.execute(createEditorSession(), ["dir"]),
			[
				"[DIR]  .git",
				"[DIR]  docs",
				"[DIR]  plugins",
				"[FILE] .hidden",
				"[FILE] file10",
				"[FILE] file2",
			].join("\n"),
		);
		assert.equal(listing.seen, "D:\\work");
		assert.deepEqual(entries, before);
	});

	it("reports an empty directory and a read failure without touching the document", () => {
		const empty = new DirCommand(new FakeListing([]), () => "D:\\empty");
		assert.equal(
			empty.execute(createEditorSession(), ["dir"]),
			"(empty directory)",
		);

		const onlyDots = new DirCommand(
			new FakeListing([
				{ name: ".", kind: "dir" },
				{ name: "..", kind: "dir" },
			]),
			() => "D:\\dots",
		);
		assert.equal(
			onlyDots.execute(createEditorSession(), ["dir"]),
			"(empty directory)",
		);

		const failing = new FakeListing(new Error("EACCES"));
		const denied = new DirCommand(failing, () => "D:\\denied");
		const registries = createBuiltinRegistries();
		new DirPlugin(failing, () => "D:\\denied").activate(bind(registries));
		const dispatcher = new CommandDispatcher(
			createEditorSession(registries),
			registries.commands,
		);
		assert.equal(dispatcher.dispatch(["dir"]), "error: cannot read directory: D:\\denied");
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "a", "0", "0", "10", "10"]);
		const tree = dispatcher.dispatch(["tree"]);
		const cwd = process.cwd();
		assert.equal(dispatcher.dispatch(["dir"]), "error: cannot read directory: D:\\denied");
		assert.equal(process.cwd(), cwd);
		assert.equal(dispatcher.dispatch(["tree"]), tree);
		assert.equal(dispatcher.dispatch(["undo"]), "rect#a removed");
		assert.equal(denied.execute(createEditorSession(), ["dir", "extra"]), "error: invalid arguments");
		assert.equal(failing.calls, 2);
	});

	it("stays unknown on the builtin command table", () => {
		const session = createEditorSession();
		assert.equal(
			new CommandDispatcher(session, createDefaultCommandRegistry()).dispatch(["dir"]),
			"error: unknown command: dir",
		);
	});

	it("works before init and does not enter the undo stack", () => {
		const registries = createBuiltinRegistries();
		new DirPlugin(
			new FakeListing([{ name: "demo.svg", kind: "file" }]),
			() => "D:\\fixed",
		).activate(bind(registries));
		const dir = registries.commands.find("dir");
		assert.equal(dir?.recordsUndo, false);
		assert.equal(dir?.helpLine, "dir              — list directory");

		const dispatcher = new CommandDispatcher(
			createEditorSession(registries),
			registries.commands,
		);
		assert.equal(dispatcher.dispatch(["dir"]), "[FILE] demo.svg");
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "a", "0", "0", "10", "10"]);
		const tree = dispatcher.dispatch(["tree"]);
		assert.equal(dispatcher.dispatch(["dir"]), "[FILE] demo.svg");
		assert.equal(dispatcher.dispatch(["tree"]), tree);
		assert.equal(dispatcher.dispatch(["undo"]), "rect#a removed");
	});

	it("lists a real directory and matches code assembly with config assembly", async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), "svg-dir-"));
		const previous = process.cwd();
		try {
			await mkdir(path.join(root, "docs"));
			await mkdir(path.join(root, "plugins"));
			await mkdir(path.join(root, ".secret"));
			await writeFile(path.join(root, "demo.svg"), "<svg/>");
			await writeFile(path.join(root, "package.json"), "{}");
			await writeFile(path.join(root, ".gitignore"), "");
			await symlink(path.join(root, "docs"), path.join(root, "link-dir"), "junction");
			await symlink(path.join(root, "demo.svg"), path.join(root, "link-file"), "junction");

			const expected = [
				"[DIR]  .secret",
				"[DIR]  docs",
				"[DIR]  plugins",
				"[FILE] .gitignore",
				"[FILE] demo.svg",
				"[FILE] link-dir",
				"[FILE] link-file",
				"[FILE] package.json",
			].join("\n");

			const codeRegistries = createBuiltinRegistries();
			assert.equal(
				await activateChecked(
					codeRegistries,
					new DirPlugin(new NodeFsDirectoryListing(), () => root),
					{ commands: ["dir"] },
					"@svgframe/plugin-command-dir",
				),
				null,
			);
			const codeOutput = new CommandDispatcher(
				createEditorSession(codeRegistries),
				codeRegistries.commands,
			).dispatch(["dir"]);

			process.chdir(root);
			const configRegistries = createBuiltinRegistries();
			const errors = await loadPluginConfig(configRegistries, repoConfig);
			assert.deepEqual(errors, []);
			const configOutput = new CommandDispatcher(
				createEditorSession(configRegistries),
				configRegistries.commands,
			).dispatch(["dir"]);

			assert.equal(codeOutput, expected);
			assert.equal(configOutput, codeOutput);
			assert.match(
				configRegistries.commands.helpText(),
				/stats\s+— count shapes\ndir\s+— list directory$/,
			);

			const empty = await mkdtemp(path.join(os.tmpdir(), "svg-dir-empty-"));
			try {
				assert.equal(
					new DirCommand(new NodeFsDirectoryListing(), () => empty).execute(
						createEditorSession(),
						["dir"],
					),
					"(empty directory)",
				);
			} finally {
				await rm(empty, { recursive: true, force: true });
			}

			const missing = path.join(root, "missing");
			assert.equal(
				new DirCommand(new NodeFsDirectoryListing(), () => missing).execute(
					createEditorSession(),
					["dir"],
				),
				`error: cannot read directory: ${missing}`,
			);
		} finally {
			process.chdir(previous);
			await rm(root, { recursive: true, force: true });
		}
	});
});

function bind(registries: HostRegistries): PluginContext {
	return {
		registerShape: (provider) => registries.shapes.register(provider),
		registerCommand: (command) => registries.commands.register(command),
		registerAttribute: (handler) => registries.attributes.register(handler),
		registerDecorator: (decorator) => registries.decorators.register(decorator),
	};
}
