import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { badgeForSvgFile } from "../../vscode/svg-ext/src/svgFileBadge.js";

describe("svg file badge", () => {
	it("marks an svg file with []", () => {
		assert.equal(
			badgeForSvgFile({ path: "example.svg", isDirectory: false }),
			"[]",
		);
	});

	it("marks an svg file inside a directory", () => {
		assert.equal(
			badgeForSvgFile({
				path: "docs/images/icon.svg",
				isDirectory: false,
			}),
			"[]",
		);
	});

	it("marks an svg file on a Windows path", () => {
		assert.equal(
			badgeForSvgFile({
				path: "docs\\images\\icon.svg",
				isDirectory: false,
			}),
			"[]",
		);
	});

	it("marks an svg file whose extension is uppercase", () => {
		assert.equal(
			badgeForSvgFile({ path: "diagram.SVG", isDirectory: false }),
			"[]",
		);
	});

	it("does not mark a non-svg file", () => {
		assert.equal(
			badgeForSvgFile({ path: "readme.md", isDirectory: false }),
			undefined,
		);
	});

	it("does not mark a file that only contains svg in the name", () => {
		assert.equal(
			badgeForSvgFile({ path: "notes.svg.txt", isDirectory: false }),
			undefined,
		);
	});

	it("does not mark a directory", () => {
		assert.equal(
			badgeForSvgFile({ path: "icons", isDirectory: true }),
			undefined,
		);
	});

	it("does not mark a directory whose name ends with .svg", () => {
		assert.equal(
			badgeForSvgFile({ path: "assets/example.svg", isDirectory: true }),
			undefined,
		);
	});
});
