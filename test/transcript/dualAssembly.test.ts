import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

import { createDefaultCommandRegistry } from "../../src/builtin/registerCommands.js";
import {
	createBuiltinRegistries,
	createDefaultAttributeRegistry,
	createDefaultShapeRegistry,
	createDefaultTreeDecoratorRegistry,
	type HostRegistries,
} from "../../src/host/assemble.js";
import { activateChecked, loadPluginConfig } from "../../src/host/loadPlugins.js";
import { StatsPlugin } from "../../plugins/command-stats/src/StatsPlugin.js";
import { DirPlugin } from "../../plugins/command-dir/src/DirPlugin.js";
import { BoxPlugin } from "../../plugins/shape-box/src/BoxPlugin.js";
import { ModifiedStarPlugin } from "../../plugins/tree-modified-star/src/ModifiedStarPlugin.js";
import { BoxTypeLabelPlugin } from "../../plugins/tree-box-label/src/BoxTypeLabelPlugin.js";
import { replay, seedListingDir } from "./replay.js";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const transcript = path.join(repo, "doc/transcript");
const repoConfig = path.join(repo, "plugins.config.json");

describe("dual assembly transcripts", () => {
	it("keeps the phase 1 basic session when optional plugins are off", async () => {
		const script = readFileSync(path.join(transcript, "cli-basic.txt"), "utf8");
		const expected = readFileSync(path.join(transcript, "cli-basic.out.txt"), "utf8");
		const dir = scratch("basic-");
		copyFileSync(path.join(transcript, "other.svg"), path.join(dir, "other.svg"));
		try {
			const phase1 = await inDir(dir, () => replay(phase1Registries(), script));
			const withStats = await inDir(dir, () => replay(createBuiltinRegistries(), script));
			const disabled = createBuiltinRegistries();
			const config = path.join(dir, "off.config.json");
			writeFileSync(
				config,
				JSON.stringify({
					plugins: [{ enabled: false }, { enabled: false }, { enabled: false }],
				}),
			);
			assert.deepEqual(await loadPluginConfig(disabled, config), []);
			const withDisabled = await inDir(dir, () => replay(disabled, script));

			assert.equal(phase1, expected);
			assert.equal(withStats, expected);
			assert.equal(withDisabled, expected);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("prints the same box session from code assembly and config assembly", async () => {
		const script = readFileSync(path.join(transcript, "cli-box.txt"), "utf8");
		const expected = readFileSync(path.join(transcript, "cli-box.out.txt"), "utf8");
		const dir = scratch("box-");
		try {
			const codeRegs = await codeAssembly();
			const code = await inDir(dir, () => replay(codeRegs, script));
			const configured = await configAssembly();
			const config = await inDir(dir, () => replay(configured, script));
			assert.equal(code, config);
			assert.equal(code, expected);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("prints the same stats and dir session from both assemblies", async () => {
		const script = readFileSync(path.join(transcript, "cli-stats-dir.txt"), "utf8");
		const expected = readFileSync(path.join(transcript, "cli-stats-dir.out.txt"), "utf8");
		const dir = scratch("list-");
		seedListingDir(dir);
		const outside = path.join(path.dirname(dir), "dir-log.txt");
		try {
			const codeRegs = await codeAssembly();
			const code = await inDir(dir, () => replay(codeRegs, script));
			const configured = await configAssembly();
			const config = await inDir(dir, () => replay(configured, script));
			writeFileSync(outside, code);
			assert.equal(code, config);
			assert.equal(code, expected);
			assert.deepEqual(
				readFileSync(outside, "utf8").split(/\r?\n/).filter((line) => line.startsWith("[")),
				["[DIR]  docs", "[DIR]  plugins", "[FILE] demo.svg", "[FILE] package.json"],
			);
		} finally {
			rmSync(dir, { recursive: true, force: true });
			rmSync(outside, { force: true });
		}
	});
});

function phase1Registries(): HostRegistries {
	return {
		shapes: createDefaultShapeRegistry(),
		commands: createDefaultCommandRegistry(),
		attributes: createDefaultAttributeRegistry(),
		decorators: createDefaultTreeDecoratorRegistry(),
	};
}

async function codeAssembly(): Promise<HostRegistries> {
	const registries = createBuiltinRegistries();
	assert.equal(
		await activateChecked(registries, new StatsPlugin(), { commands: ["stats"] }, "stats"),
		null,
	);
	assert.equal(
		await activateChecked(registries, new DirPlugin(), { commands: ["dir"] }, "dir"),
		null,
	);
	assert.equal(
		await activateChecked(
			registries,
			new BoxPlugin(),
			{ shapes: ["box"], attributes: ["box-attributes"] },
			"box",
		),
		null,
	);
	assert.equal(
		await activateChecked(
			registries,
			new ModifiedStarPlugin(),
			{ decorators: ["modified-star"] },
			"modified-star",
		),
		null,
	);
	assert.equal(
		await activateChecked(
			registries,
			new BoxTypeLabelPlugin(),
			{ decorators: ["box-type-label"] },
			"box-type-label",
		),
		null,
	);
	return registries;
}

async function configAssembly(): Promise<HostRegistries> {
	const registries = createBuiltinRegistries();
	assert.deepEqual(await loadPluginConfig(registries, repoConfig), []);
	return registries;
}

function scratch(prefix: string): string {
	const root = path.join(repo, ".scratch");
	mkdirSync(root, { recursive: true });
	return mkdtempSync(path.join(root, prefix));
}

async function inDir<T>(dir: string, run: () => T | Promise<T>): Promise<T> {
	const previous = process.cwd();
	process.chdir(dir);
	try {
		return await run();
	} finally {
		process.chdir(previous);
	}
}
