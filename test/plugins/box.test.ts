import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

import { CommandDispatcher } from "../../src/cli/CommandDispatcher.js";
import { createEditorSession } from "../../src/cli/createSession.js";
import {
	createBuiltinRegistries,
	createDefaultShapeRegistry,
} from "../../src/host/assemble.js";
import { activateChecked, loadPluginConfig } from "../../src/host/loadPlugins.js";
import { SvgReader } from "../../src/io/SvgReader.js";
import { BoxPlugin } from "../../plugins/shape-box/src/BoxPlugin.js";

const repoConfig = path.join(
	path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
	"plugins.config.json",
);

describe("box", () => {
	it("stays unknown until the config loads it", async () => {
		const registries = createBuiltinRegistries();
		assert.equal(registries.shapes.isKnownType("box"), false);
		const before = new CommandDispatcher(
			createEditorSession(registries),
			registries.commands,
		);
		before.dispatch(["init"]);
		assert.equal(
			before.dispatch(["create", "box", "n1", "0", "0", "10", "10", "title"]),
			"error: unknown shape type: box (is the plugin loaded?)",
		);

		const errors = await loadPluginConfig(registries, repoConfig);
		assert.deepEqual(errors, []);
		assert.equal(registries.shapes.isKnownType("box"), true);
		assert.equal(registries.attributes.has("box-attributes"), true);
	});

	it("creates both parts and rejects an id clash without leaving the box", async () => {
		const dispatcher = await assembled();
		dispatcher.dispatch(["init", "800", "600"]);

		assert.equal(
			dispatcher.dispatch(["create", "box", "n1", "120", "100", "160", "60", "开始"]),
			"box#n1 created",
		);
		const tree = dispatcher.dispatch(["tree", "n1"]) ?? "";
		assert.match(tree, /^g#n1\n/);
		assert.match(tree, /rect#n1-rect\s+x=120 y=100 w=160 h=60 fill=#4a90d9/);
		assert.match(tree, /text#n1-label\s+\(140,135\) "开始"/);

		dispatcher.dispatch(["create", "rect", "n2-rect", "0", "0", "1", "1"]);
		assert.equal(
			dispatcher.dispatch(["create", "box", "n2", "0", "0", "10", "10", "clash"]),
			"error: id already exists: n2-rect",
		);
		assert.equal(dispatcher.dispatch(["show", "n2"]), "error: no such shape: n2");
		assert.equal(
			dispatcher.dispatch(["create", "box", "n1"]),
			"error: invalid arguments",
		);
	});

	it("refuses ungroup and removal of the required parts", async () => {
		const dispatcher = await assembled();
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "box", "n1", "120", "100", "160", "60", "开始"]);

		assert.equal(
			dispatcher.dispatch(["ungroup", "n1"]),
			"error: cannot ungroup composite shape: n1",
		);
		assert.equal(
			dispatcher.dispatch(["delete", "n1-rect"]),
			"error: cannot detach child: n1-rect",
		);
		assert.equal(
			dispatcher.dispatch(["addto", "n1", "n1-label"]),
			"error: cannot detach child: n1-label",
		);
		assert.equal(dispatcher.dispatch(["delete", "n1"]), "box#n1 deleted");
		assert.equal(dispatcher.dispatch(["undo"]), "box#n1 restored");
		assert.match(dispatcher.dispatch(["tree"]) ?? "", /text#n1-label/);
	});

	it("propagates fill and label as separate undo units", async () => {
		const dispatcher = await assembled();
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "box", "n2", "520", "100", "160", "60", "处理数据"]);

		assert.equal(
			dispatcher.dispatch(["set", "n2", "fill", "#f5a623"]),
			"box#n2 fill propagated to n2-rect",
		);
		assert.equal(
			dispatcher.dispatch(["set", "n2", "label", "处理数据 v2"]),
			'box#n2 label updated: "处理数据 v2"',
		);
		assert.equal(
			dispatcher.dispatch(["undo"]),
			'box#n2 label restored: "处理数据"',
		);
		assert.match(dispatcher.dispatch(["tree", "n2"]) ?? "", /fill=#f5a623/);
		assert.equal(
			dispatcher.dispatch(["undo"]),
			"box#n2 fill restored: #4a90d9",
		);
		assert.equal(dispatcher.dispatch(["redo"]), "box#n2 fill propagated to n2-rect");
		assert.equal(
			dispatcher.dispatch(["ungroup", "n2"]),
			"error: cannot ungroup composite shape: n2",
		);
	});

	it("runs the phase 1 version B flowchart session", async () => {
		const dispatcher = await assembled();
		assert.equal(dispatcher.dispatch(["init", "800", "600"]), "canvas 800x600 created");
		assert.equal(
			dispatcher.dispatch(["create", "box", "n1", "120", "100", "160", "60", "开始"]),
			"box#n1 created",
		);
		assert.equal(
			dispatcher.dispatch(["create", "box", "n2", "520", "100", "160", "60", "处理数据"]),
			"box#n2 created",
		);
		assert.equal(
			dispatcher.dispatch(["create", "line", "arrow1", "280", "130", "520", "130", "black"]),
			"line#arrow1 created",
		);
		assert.equal(
			dispatcher.dispatch(["group", "flowchart", "n1", "n2", "arrow1"]),
			"g#flowchart created with 3 children",
		);
		assert.equal(dispatcher.dispatch(["move", "n2", "0", "100"]), "g#n2 moved by (0,100)");
		assert.equal(dispatcher.dispatch(["undo"]), "g#n2 moved back by (0,-100)");
		assert.equal(
			dispatcher.dispatch(["set", "n2", "fill", "#f5a623"]),
			"box#n2 fill propagated to n2-rect",
		);
		assert.equal(
			dispatcher.dispatch(["set", "n2", "label", "处理数据 v2"]),
			'box#n2 label updated: "处理数据 v2"',
		);
		assert.equal(
			dispatcher.dispatch(["undo"]),
			'box#n2 label restored: "处理数据"',
		);

		const tree = dispatcher.dispatch(["tree"]) ?? "";
		assert.match(tree, /rect#n1-rect\s+x=120 y=100 w=160 h=60 fill=#4a90d9/);
		assert.match(tree, /text#n1-label\s+\(140,135\) "开始"/);
		assert.match(tree, /rect#n2-rect\s+x=520 y=100 w=160 h=60 fill=#f5a623/);
		assert.match(tree, /text#n2-label\s+\(540,135\) "处理数据"/);
		assert.match(tree, /line#arrow1/);

		const root = await mkdtemp(path.join(os.tmpdir(), "svg-box-"));
		try {
			const file = path.join(root, "flowchart-box.svg");
			assert.equal(
				dispatcher.dispatch(["save", file]),
				"saved to flowchart-box.svg (8 elements)",
			);
			const text = await readFile(file, "utf8");
			assert.match(text, /<g id="n1" data-kind="box">/);
			assert.match(text, /<g id="n2" data-kind="box">/);

			assert.equal(
				dispatcher.dispatch([
					"create",
					"box",
					"n3",
					"0",
					"0",
					"10",
					"10",
					"inner",
					"in",
					"n1",
				]),
				"box#n3 created in g#n1",
			);
			assert.equal(
				dispatcher.dispatch(["set", "n3", "label", "内层"]),
				'box#n3 label updated: "内层"',
			);

			const again = await assembled();
			again.dispatch(["init", "100", "100"]);
			const before = again.dispatch(["tree"]);
			assert.equal(again.dispatch(["read", file]), "read flowchart-box.svg (8 elements)");
			assert.notEqual(again.dispatch(["tree"]), before);
			assert.equal(
				again.dispatch(["ungroup", "n1"]),
				"error: cannot ungroup composite shape: n1",
			);

			const degraded = SvgReader.parseSvg(text, createDefaultShapeRegistry());
			assert.equal(degraded.document?.findById("n1")?.typeLabel(), "g");
			assert.equal(degraded.document?.findById("n1")?.canUngroup(), true);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("rejects an in-clause id clash and indexes both parts", async () => {
		const dispatcher = await assembled();
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "g", "outer"]);
		dispatcher.dispatch(["create", "rect", "n3-rect", "0", "0", "1", "1"]);

		assert.equal(
			dispatcher.dispatch([
				"create",
				"box",
				"n3",
				"0",
				"0",
				"10",
				"10",
				"inner",
				"in",
				"outer",
			]),
			"error: id already exists: n3-rect",
		);
		assert.equal(dispatcher.dispatch(["show", "n3"]), "error: no such shape: n3");
		assert.equal(dispatcher.dispatch(["show", "n3-label"]), "error: no such shape: n3-label");
		assert.match(dispatcher.dispatch(["show", "n3-rect"]) ?? "", /x=0 y=0 w=1 h=1/);

		assert.equal(
			dispatcher.dispatch([
				"create",
				"box",
				"n4",
				"0",
				"0",
				"10",
				"10",
				"inner",
				"in",
				"outer",
			]),
			"box#n4 created in g#outer",
		);
		assert.match(dispatcher.dispatch(["show", "n4-rect"]) ?? "", /rect#n4-rect/);
		assert.match(dispatcher.dispatch(["show", "n4-label"]) ?? "", /text#n4-label/);
	});

	it("rejects a read that repeats an id and keeps the current document", async () => {
		const dispatcher = await assembled();
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "keep", "0", "0", "1", "1"]);
		const before = dispatcher.dispatch(["tree"]);
		const root = await mkdtemp(path.join(os.tmpdir(), "svg-box-dup-"));
		try {
			const file = path.join(root, "dup.svg");
			await writeFile(
				file,
				`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <rect id="a" x="0" y="0" width="1" height="1"/>
  <rect id="a" x="2" y="2" width="1" height="1"/>
</svg>`,
			);
			assert.throws(() => dispatcher.dispatch(["read", file]), /id already exists: a/);
			assert.equal(dispatcher.dispatch(["tree"]), before);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("rejects a broken box file and keeps the current document", async () => {
		const dispatcher = await assembled();
		dispatcher.dispatch(["init"]);
		dispatcher.dispatch(["create", "rect", "keep", "0", "0", "1", "1"]);
		const before = dispatcher.dispatch(["tree"]);
		const root = await mkdtemp(path.join(os.tmpdir(), "svg-box-bad-"));
		try {
			const wrongType = path.join(root, "wrong.svg");
			await writeFile(
				wrongType,
				`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <g id="n1" data-kind="box">
    <circle id="n1-rect" cx="0" cy="0" r="1"/>
    <text id="n1-label" x="0" y="0">x</text>
  </g>
</svg>`,
			);
			assert.throws(
				() => dispatcher.dispatch(["read", wrongType]),
				/box n1 requires a rect child/,
			);

			const incomplete = path.join(root, "incomplete.svg");
			await writeFile(
				incomplete,
				`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <g id="n1" data-kind="box">
    <rect id="n1-rect" x="0" y="0" width="1" height="1"/>
  </g>
</svg>`,
			);
			assert.throws(
				() => dispatcher.dispatch(["read", incomplete]),
				/box n1 is incomplete/,
			);
			assert.equal(dispatcher.dispatch(["tree"]), before);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});
});

async function assembled(): Promise<CommandDispatcher> {
	const registries = createBuiltinRegistries();
	assert.equal(
		await activateChecked(
			registries,
			new BoxPlugin(),
			{ shapes: ["box"], attributes: ["box-attributes"] },
			"@svgframe/plugin-shape-box",
		),
		null,
	);
	return new CommandDispatcher(createEditorSession(registries), registries.commands);
}
