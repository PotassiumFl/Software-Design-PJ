import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	buildReport,
	classify,
	codeLineCount,
	complexityOf,
} from "../../scripts/metrics.js";

describe("metrics", () => {
	it("classifies kernel, assembly, plugins, and the vscode extension", () => {
		assert.equal(classify("src/model/Shape.ts"), "kernel");
		assert.equal(classify("src/cli/TreeFormatter.ts"), "kernel");
		assert.equal(classify("src/host/assemble.ts"), "assembly");
		assert.equal(classify("plugins.config.json"), "assembly");
		assert.equal(classify("plugins/command-dir/src/index.ts"), "plugin");
		assert.equal(classify("vscode/svg-ext/src/extension.ts"), "vscode");
		assert.equal(classify("vscode/svg-ext/dist/extension.js"), null);
		assert.equal(classify("test/cli/CommandDispatcher.test.ts"), null);
		assert.equal(classify("doc/README.md"), null);
	});

	it("counts code lines and decisions, skipping comments and strings", () => {
		assert.equal(codeLineCount("\n\n// if (a && b)\nconst x = 1;\n"), 1);
		assert.equal(
			complexityOf("function f(a, b) {\n  if (a && b) return 1;\n}\n"),
			3,
		);
		assert.equal(complexityOf("// if (a && b)\nconst x = 1;\n"), 1);
		assert.equal(complexityOf("const x = a?.b ?? c;\n"), 2);
		assert.equal(complexityOf('const s = "if (a && b)";\nconst x = 1;\n'), 1);
		assert.equal(complexityOf(""), 0);
	});

	it("builds category totals from git history", () => {
		const report = buildReport({ from: "final", to: "HEAD" });
		for (const category of ["kernel", "assembly", "plugin", "vscode"] as const) {
			const listed = report.files.filter((file) => file.category === category);
			const lines = listed.reduce((sum, file) => sum + file.toLines, 0);
			const complexity = listed.reduce(
				(sum, file) => sum + file.toComplexity,
				0,
			);
			assert.equal(report.totals[category].toLines, lines);
			assert.equal(report.totals[category].toComplexity, complexity);
			assert.equal(report.totals[category].files, listed.length);
		}
		assert.ok(report.totals.kernel.toLines > report.totals.kernel.fromLines);
		assert.equal(report.totals.plugin.toLines, 0);
		assert.match(report.markdown, /内核/);
		assert.match(report.markdown, /装配/);
		assert.match(report.note, /p2/);
	});
});
