import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src");

describe("kernel import boundary", () => {
	it("does not import the host or plugin packages from the editor core", () => {
		const offenders: string[] = [];
		for (const file of walk(src)) {
			const relative = path.relative(src, file).replaceAll("\\", "/");
			if (relative.startsWith("host/") || relative.startsWith("cli/")) {
				continue;
			}
			const text = readFileSync(file, "utf8");
			if (
				text.includes("/host/") ||
				text.includes("plugins/command-") ||
				text.includes("plugins/shape-") ||
				text.includes("plugins/tree-")
			) {
				offenders.push(relative);
			}
		}
		assert.deepEqual(offenders, []);
	});
});

function walk(dir: string): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = path.join(dir, entry);
		if (statSync(full).isDirectory()) {
			files.push(...walk(full));
			continue;
		}
		if (entry.endsWith(".ts")) {
			files.push(full);
		}
	}
	return files;
}
