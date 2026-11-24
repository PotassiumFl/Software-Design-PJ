import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { RectShapeProvider } from "../../src/builtin/shapes/RectShapeProvider.js";
import { createDefaultShapeRegistry } from "../../src/host/assemble.js";
import { SvgReader } from "../../src/io/SvgReader.js";
import { ShapeRegistry } from "../../src/model/ShapeRegistry.js";
import type { SvgAttributeReader } from "../../src/plugin/ShapeProvider.js";
import type { Shape } from "../../src/model/Shape.js";

const BUILTIN_TYPES = ["rect", "circle", "ellipse", "line", "text", "g"] as const;

function rectAttrs(): SvgAttributeReader {
	const values: Record<string, number> = { x: 1, y: 2, width: 3, height: 4 };
	return {
		number(name, fallback) {
			return values[name] ?? fallback;
		},
		optionalString() {
			return undefined;
		},
		optionalNumber() {
			return undefined;
		},
		textContent() {
			return "";
		},
	};
}

describe("builtin shape providers", () => {
	it("does not know rect until that provider is registered", () => {
		const registry = new ShapeRegistry();
		assert.equal(registry.isKnownType("rect"), false);

		registry.register(new RectShapeProvider());

		assert.equal(registry.isKnownType("rect"), true);
		const created = registry.createFromCliTokens("rect", [
			"rect",
			"r1",
			"1",
			"2",
			"3",
			"4",
		]);
		assert.equal(created.shape?.id, "r1");
		const fromSvg = registry.createFromSvgTag("rect", "r1", rectAttrs());
		assert.equal(fromSvg?.id, "r1");
	});

	it("registers the six builtins and leaves box unknown", () => {
		const registry = createDefaultShapeRegistry();

		for (const type of BUILTIN_TYPES) {
			assert.equal(registry.isKnownType(type), true, type);
		}
		assert.equal(registry.isKnownType("box"), false);
		assert.equal(
			registry.unknownTypeMessage("box"),
			"error: unknown shape type: box (is the plugin loaded?)",
		);
	});

	it("uses the registry passed to SvgReader", () => {
		const svg = '<svg><rect id="r1" x="0" y="0" width="1" height="1"/></svg>';

		const missed = SvgReader.parseSvg(svg, new ShapeRegistry());
		assert.equal(missed.elementCount, 0);

		const loaded = SvgReader.parseSvg(svg, createDefaultShapeRegistry());
		assert.equal(loaded.elementCount, 1);
		assert.equal(loaded.document?.findById("r1")?.typeLabel(), "rect");
	});

	it("reads an unregistered data-kind as an ordinary group", () => {
		const svg = '<svg><g id="b1" data-kind="box"></g></svg>';
		const result = SvgReader.parseSvg(svg, createDefaultShapeRegistry());
		const shape = result.document?.findById("b1");

		assert.equal(shape?.typeLabel(), "g");
		assert.equal(shape?.isComposite(), true);
	});

	it("lets a registered provider claim its data-kind", () => {
		const registry = createDefaultShapeRegistry();
		registry.register({
			typeName: "widget",
			create() {
				return { ok: false, message: "cli not used" };
			},
			createFromSvg(id): Shape {
				return {
					id,
					typeLabel: () => "widget",
					isComposite: () => false,
					getChildShapes: () => [],
				} as unknown as Shape;
			},
		});

		const svg = '<svg><g id="w1" data-kind="widget"></g></svg>';
		const result = SvgReader.parseSvg(svg, registry);

		assert.equal(result.document?.findById("w1")?.typeLabel(), "widget");
	});
});
