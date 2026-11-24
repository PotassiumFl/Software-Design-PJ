import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
	parseSvgOutline,
	type SvgOutlineNode,
} from "../../vscode/svg-ext/src/svgOutline.js";

function names(nodes: readonly SvgOutlineNode[]): unknown[] {
	return nodes.map((node) => ({
		name: node.name,
		children: names(node.children),
	}));
}

describe("svg outline", () => {
	it("shows nested groups with tag#id", () => {
		const text = [
			'<svg id="diagram">',
			'  <g id="box">',
			'    <rect id="start"/>',
			"    <text>hello</text>",
			"  </g>",
			"</svg>",
		].join("\n");

		assert.deepEqual(names(parseSvgOutline(text)), [
			{
				name: "svg#diagram",
				children: [
					{
						name: "g#box",
						children: [
							{ name: "rect#start", children: [] },
							{ name: "text", children: [] },
						],
					},
				],
			},
		]);
	});

	it("shows the tag name when an element has no id", () => {
		const text = "<svg>\n  <text>plain</text>\n</svg>\n";

		assert.deepEqual(names(parseSvgOutline(text)), [
			{
				name: "svg",
				children: [{ name: "text", children: [] }],
			},
		]);
	});

	it("points rect#start at its source line", () => {
		const text = [
			'<svg id="diagram">',
			'  <g id="box">',
			'    <rect id="start"/>',
			"  </g>",
			"</svg>",
		].join("\n");

		const rect = parseSvgOutline(text)[0]?.children[0]?.children[0];
		assert.equal(rect?.name, "rect#start");
		assert.equal(rect?.start.line, 2);
		assert.equal(rect?.start.character, 4);
	});

	it("updates the outline after the text changes", () => {
		const before = '<svg><rect id="a"/></svg>';
		const after = '<svg><rect id="b"/><circle id="c"/></svg>';

		assert.deepEqual(names(parseSvgOutline(before)), [
			{
				name: "svg",
				children: [{ name: "rect#a", children: [] }],
			},
		]);
		assert.deepEqual(names(parseSvgOutline(after)), [
			{
				name: "svg",
				children: [
					{ name: "rect#b", children: [] },
					{ name: "circle#c", children: [] },
				],
			},
		]);
	});

	it("returns an empty outline for incomplete xml", () => {
		const incomplete = ['<svg id="diagram">', '  <g id="box">', "    <rect"].join(
			"\n",
		);

		assert.deepEqual(parseSvgOutline(incomplete), []);
	});

	it("does not throw when an end tag does not match", () => {
		assert.doesNotThrow(() => {
			assert.deepEqual(parseSvgOutline("<svg></g>"), []);
		});
	});

	it("parses the submitted example with rect#start on editor line 3", () => {
		const path = join(
			dirname(fileURLToPath(import.meta.url)),
			"../../doc/examples/example.svg",
		);
		const text = readFileSync(path, "utf8");
		const rect = parseSvgOutline(text)[0]?.children[0]?.children[0];

		assert.deepEqual(names(parseSvgOutline(text)), [
			{
				name: "svg#diagram",
				children: [
					{
						name: "g#box",
						children: [
							{ name: "rect#start", children: [] },
							{ name: "text", children: [] },
						],
					},
				],
			},
		]);
		assert.equal(rect?.start.line, 2);
	});
});
