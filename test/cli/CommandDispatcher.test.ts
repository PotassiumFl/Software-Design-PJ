import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CommandDispatcher } from "../../src/cli/CommandDispatcher.js";
import { createEditorSession } from "../../src/cli/createSession.js";

describe("CommandDispatcher.dispatch", () => {
	it("returns null for empty tokens", () => {
		const dispatcher = new CommandDispatcher(createEditorSession());
		assert.equal(dispatcher.dispatch([]), null);
	});

	it("returns help text for help command", () => {
		const dispatcher = new CommandDispatcher(createEditorSession());
		const output = dispatcher.dispatch(["help"]);
		assert.ok(output?.includes("init"));
		assert.ok(output?.includes("create"));
	});

	it("returns unknown command for unimplemented commands", () => {
		const dispatcher = new CommandDispatcher(createEditorSession());
		assert.equal(
			dispatcher.dispatch(["foo"]),
			"error: unknown command: foo",
		);
	});
});

describe("CommandDispatcher.init", () => {
	it("creates canvas with explicit size", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);

		assert.equal(
			dispatcher.dispatch(["init", "800", "600"]),
			"canvas 800x600 created",
		);
		assert.equal(session.hasDocument, true);
	});

	it("creates canvas with default 800x600", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);

		assert.equal(dispatcher.dispatch(["init"]), "canvas 800x600 created");
		assert.equal(session.hasDocument, true);
	});

});

describe("CommandDispatcher.create and tree", () => {
	it("requires a document before create", () => {
		const dispatcher = new CommandDispatcher(createEditorSession());
		assert.equal(
			dispatcher.dispatch(["create", "rect", "r", "0", "0", "1", "1"]),
			"error: no document. use 'init' or 'read' first",
		);
	});

	it("creates rect after init", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init", "800", "600"]);

		assert.equal(
			dispatcher.dispatch([
				"create",
				"rect",
				"bg",
				"0",
				"0",
				"100",
				"50",
				"#ffffff",
			]),
			"rect#bg created",
		);
	});

	it("reports unknown shape type for create box", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init"]);

		assert.equal(
			dispatcher.dispatch([
				"create",
				"box",
				"n1",
				"0",
				"0",
				"10",
				"10",
				"title",
			]),
			"error: unknown shape type: box (is the plugin loaded?)",
		);
	});

	it("renders tree for current document", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init", "800", "600"]);
		dispatcher.dispatch(["create", "rect", "bg", "0", "0", "800", "600", "#ffffff"]);

		const output = dispatcher.dispatch(["tree"]);
		assert.ok(output?.includes("svg (800x600)"));
		assert.ok(output?.includes("rect#bg"));
	});

	it("creates circle and text at root after init", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init"]);

		assert.equal(
			dispatcher.dispatch([
				"create",
				"text",
				"title",
				"20",
				"40",
				"My Diagram",
			]),
			"text#title created",
		);
		assert.equal(
			dispatcher.dispatch([
				"create",
				"circle",
				"c1",
				"100",
				"100",
				"20",
				"red",
			]),
			"circle#c1 created",
		);
	});
});

describe("CommandDispatcher hierarchy (S12–S13)", () => {
	it("runs flowchart skeleton from phase_cli_1 section 6", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init", "800", "600"]);

		assert.equal(
			dispatcher.dispatch(["create", "g", "flowchart"]),
			"g#flowchart created",
		);
		assert.equal(
			dispatcher.dispatch(["create", "g", "node1", "in", "flowchart"]),
			"g#node1 created in g#flowchart",
		);
		assert.equal(
			dispatcher.dispatch([
				"create",
				"rect",
				"start",
				"120",
				"100",
				"160",
				"60",
				"#4a90d9",
				"in",
				"node1",
			]),
			"rect#start created in g#node1",
		);

		const tree = dispatcher.dispatch(["tree"]);
		assert.ok(tree?.includes("g#flowchart"));
		assert.ok(tree?.includes("rect#start"));
		assert.ok(tree?.includes("├──") || tree?.includes("└──"));
	});
});

describe("CommandDispatcher move undo redo (S15)", () => {
	it("matches phase_cli_1 section 6 move undo redo on circle", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init", "800", "600"]);
		dispatcher.dispatch([
			"create",
			"circle",
			"c1",
			"100",
			"100",
			"20",
			"red",
		]);

		assert.equal(
			dispatcher.dispatch(["move", "c1", "30", "0"]),
			"circle#c1 moved to (130,100)",
		);
		assert.equal(
			dispatcher.dispatch(["undo"]),
			"circle#c1 moved back to (100,100)",
		);
		assert.equal(
			dispatcher.dispatch(["redo"]),
			"circle#c1 moved to (130,100)",
		);
	});

	it("does not put display commands on the undo stack", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "r1", "0", "0", "1", "1"]);
		dispatcher.dispatch(["tree"]);

		assert.equal(
			dispatcher.dispatch(["undo"]),
			"rect#r1 removed",
		);
	});
});

describe("CommandDispatcher delete set scale (E2)", () => {
	it("sets text content after create", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch([
			"create",
			"text",
			"title",
			"20",
			"40",
			"My Diagram",
		]);

		assert.equal(
			dispatcher.dispatch(["set", "title", "text", "My Diagram v2"]),
			'text#title updated: text="My Diagram v2"',
		);
	});

	it("deletes a root shape", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "r1", "0", "0", "10", "10"]);

		assert.equal(dispatcher.dispatch(["delete", "r1"]), "rect#r1 deleted");
		assert.equal(dispatcher.dispatch(["undo"]), "rect#r1 restored");
	});

	it("rejects non-positive scale factor", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "box", "200", "80", "60", "60"]);

		assert.equal(
			dispatcher.dispatch(["scale", "box", "0"]),
			"error: scale factor must be positive",
		);
	});
});

describe("CommandDispatcher group (F1 S18)", () => {
	it("groups root shapes like phase_cli_1 section 6", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init", "800", "600"]);
		dispatcher.dispatch([
			"create",
			"circle",
			"c1",
			"100",
			"100",
			"20",
			"red",
		]);
		dispatcher.dispatch([
			"create",
			"rect",
			"box",
			"200",
			"80",
			"60",
			"60",
			"#3366ff",
		]);

		assert.equal(
			dispatcher.dispatch(["group", "markers", "c1", "box"]),
			"g#markers created with 2 children",
		);

		const tree = dispatcher.dispatch(["tree"]);
		assert.ok(tree?.includes("g#markers"));
		assert.ok(tree?.includes("circle#c1"));
	});
});

describe("CommandDispatcher F2 (S19–S21)", () => {
	it("show, front, and canvas resize", () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		dispatcher.dispatch(["init", "800", "600"]);
		dispatcher.dispatch([
			"create",
			"rect",
			"bg",
			"0",
			"0",
			"800",
			"600",
			"#ffffff",
		]);
		dispatcher.dispatch([
			"create",
			"circle",
			"c1",
			"100",
			"100",
			"20",
			"red",
		]);
		dispatcher.dispatch([
			"create",
			"rect",
			"box",
			"200",
			"80",
			"60",
			"60",
			"#3366ff",
		]);
		dispatcher.dispatch(["group", "markers", "c1", "box"]);

		const show = dispatcher.dispatch(["show", "c1"]);
		assert.equal(
			show,
			[
				"circle#c1  parent=g#markers",
				"  cx=100 cy=100 r=20",
				"  fill=red",
			].join("\n"),
		);

		assert.equal(
			dispatcher.dispatch(["front", "c1"]),
			"circle#c1 moved to front",
		);

		assert.equal(dispatcher.dispatch(["canvas"]), "canvas 800x600");

		assert.equal(
			dispatcher.dispatch(["canvas", "1024", "768"]),
			"canvas 1024x768 resized",
		);
		const tree = dispatcher.dispatch(["tree"]);
		assert.ok(tree?.startsWith("svg (1024x768)"));
	});
});

describe("CommandDispatcher IO (G S22–S24)", () => {
	it("wires read and save commands", async () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		const { mkdtemp, writeFile, readFile } = await import("node:fs/promises");
		const os = await import("node:os");
		const path = await import("node:path");
		const dir = await mkdtemp(path.join(os.tmpdir(), "svg-dispatch-"));
		const filePath = path.join(dir, "tiny.svg");

		dispatcher.dispatch(["init", "100", "100"]);
		dispatcher.dispatch(["create", "rect", "r1", "0", "0", "50", "50"]);
		assert.equal(
			dispatcher.dispatch(["save", filePath]),
			"saved to tiny.svg (1 elements)",
		);
		assert.equal(dispatcher.dispatch(["undo"]), IO_LOCK_MESSAGE);

		await writeFile(
			filePath,
			[
				'<?xml version="1.0" encoding="UTF-8"?>',
				'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">',
				'<rect id="r1" x="0" y="0" width="50" height="50"/>',
				"</svg>",
			].join("\n"),
		);

		const readOutput = dispatcher.dispatch(["read", filePath]);
		assert.match(readOutput!, /^read tiny\.svg \(1 elements\)$/);

		const saved = await readFile(filePath, "utf8");
		dispatcher.dispatch(["set", "r1", "width", "80"]);
		assert.equal(
			dispatcher.dispatch(["save", filePath]),
			"saved to tiny.svg (1 elements)",
		);
		const updated = await readFile(filePath, "utf8");
		assert.notEqual(saved, updated);
		assert.match(updated, /width="80"/);
	});

	it("allows bare save after an explicit save path", async () => {
		const session = createEditorSession();
		const dispatcher = new CommandDispatcher(session);
		const { mkdtemp } = await import("node:fs/promises");
		const os = await import("node:os");
		const path = await import("node:path");
		const dir = await mkdtemp(path.join(os.tmpdir(), "svg-bare-save-"));
		const filePath = path.join(dir, "1.svg");

		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "r1", "0", "0", "1", "1"]);
		assert.equal(
			dispatcher.dispatch(["save", filePath]),
			"saved to 1.svg (1 elements)",
		);
		assert.equal(
			dispatcher.dispatch(["save"]),
			"saved to 1.svg (1 elements)",
		);
	});
});

const IO_LOCK_MESSAGE = "error: undo not allowed after io command";
