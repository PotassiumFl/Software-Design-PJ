import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { EditorSession } from "../../src/app/EditorSession.js";
import { createDefaultCommandRegistry } from "../../src/builtin/registerCommands.js";
import { CommandDispatcher } from "../../src/cli/CommandDispatcher.js";
import { CommandRegistry } from "../../src/plugin/CommandRegistry.js";
import type { DirectoryListing } from "../../src/plugin/DirectoryListing.js";

const PHASE1_HELP = [
	"init [w] [h]     — new canvas (default 800×600)",
	"read <file.svg>  — load SVG",
	"save [file.svg]  — save SVG",
	"canvas [w] [h]   — show or resize canvas",
	"create …         — create shape",
	"delete <id>      — delete shape",
	"move <id> dx dy  — move shape",
	"scale <id> f     — scale shape",
	"set <id> attr v  — set attribute",
	"group …          — group shapes",
	"ungroup <gid>    — ungroup",
	"addto <gid> <id> — move into group",
	"front/back <id>  — z-order",
	"tree [id]        — structure tree",
	"show <id>        — shape details",
	"undo / redo      — edit history",
	"help             — this message",
	"quit             — exit",
].join("\n");

describe("builtin commands", () => {
	it("does not know init until commands are registered", () => {
		const session = new EditorSession({
			renderTree: () => "",
			renderShow: () => "",
		});
		const dispatcher = new CommandDispatcher(session, new CommandRegistry());

		assert.equal(
			dispatcher.dispatch(["init"]),
			"error: unknown command: init",
		);
	});

	it("keeps the phase 1 help text and leaves dir unregistered", () => {
		const registry = createDefaultCommandRegistry();
		const dispatcher = new CommandDispatcher(
			new EditorSession({
				renderTree: () => "",
				renderShow: () => "",
			}),
			registry,
		);

		assert.equal(dispatcher.dispatch(["help"]), PHASE1_HELP);
		assert.equal(registry.find("dir"), undefined);
		assert.equal(registry.find("create")?.recordsUndo, true);
		assert.equal(registry.find("tree")?.recordsUndo, false);
		assert.equal(registry.find("undo")?.recordsUndo, false);
	});

	it("appends a later command help line after quit", () => {
		const registry = createDefaultCommandRegistry();
		registry.register({
			name: "stats",
			helpLine: "stats            — count shapes",
			recordsUndo: false,
			execute: () => "stats-ran",
		});

		assert.equal(
			registry.helpText(),
			`${PHASE1_HELP}\nstats            — count shapes`,
		);
	});

	it("renders tree and show through the injected port", () => {
		const session = new EditorSession({
			renderTree: () => "from-tree-port",
			renderShow: () => "from-show-port",
		});
		session.runInit();

		assert.equal(session.runTree(), "from-tree-port");
		assert.equal(session.runShow("missing"), "from-show-port");
	});

	it("accepts a directory listing port without shipping dir", () => {
		const listing: DirectoryListing = {
			list() {
				return [{ name: "a", kind: "file" }];
			},
		};

		assert.deepEqual(listing.list("."), [{ name: "a", kind: "file" }]);
	});
});
