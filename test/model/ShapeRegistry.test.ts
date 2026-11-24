import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createDefaultShapeRegistry } from "../../src/host/assemble.js";

describe("ShapeRegistry", () => {
	const BUILTIN_TYPES = [
		"rect",
		"circle",
		"ellipse",
		"line",
		"text",
		"g",
	] as const;

	for (const type of BUILTIN_TYPES) {
		it(`registers builtin type ${type}`, () => {
			const registry = createDefaultShapeRegistry();
			assert.equal(registry.isKnownType(type), true);
		});
	}

	it("rejects unknown types with assignment message", () => {
		const registry = createDefaultShapeRegistry();
		assert.equal(
			registry.unknownTypeMessage("box"),
			"error: unknown shape type: box (is the plugin loaded?)",
		);
	});
});
