import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

import { EditorSession } from "../../src/app/EditorSession.js";
import { bootstrap } from "../../src/host/bootstrap.js";
import { createBuiltinRegistries } from "../../src/host/assemble.js";
import { activateChecked, loadPluginConfig } from "../../src/host/loadPlugins.js";
import { AttributeHandlerRegistry } from "../../src/plugin/AttributeHandlerRegistry.js";
import { TreeDecoratorRegistry } from "../../src/plugin/TreeDecoratorRegistry.js";
import { ShapeRegistry } from "../../src/model/ShapeRegistry.js";

const repoConfig = path.join(
	path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
	"plugins.config.json",
);

async function writePlugin(
	root: string,
	folder: string,
	source: string,
	contributes: Record<string, string[]> = {},
	name = folder,
): Promise<string> {
	const dir = path.join(root, folder);
	await mkdir(dir, { recursive: true });
	await writeFile(
		path.join(dir, "package.json"),
		JSON.stringify({ name, type: "module", contributes }),
	);
	await writeFile(path.join(dir, "index.js"), source);
	return `./${folder}/index.js`;
}

describe("plugin config loader", () => {
	it("loads dir and box from the default config", async () => {
		const registries = createBuiltinRegistries();
		const errors = await loadPluginConfig(registries, repoConfig);

		assert.deepEqual(errors, []);
		for (const type of ["rect", "circle", "ellipse", "line", "text", "g"]) {
			assert.equal(registries.shapes.isKnownType(type), true);
		}
		assert.equal(registries.shapes.isKnownType("box"), true);
		assert.equal(registries.attributes.has("box-attributes"), true);
		assert.equal(registries.commands.find("stats")?.helpLine, "stats            — count shapes");
		assert.equal(registries.commands.find("dir")?.helpLine, "dir              — list directory");
		assert.ok(registries.commands.find("help"));
	});

	it("reports the four loader failures and continues", async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), "svg-plugins-"));
		try {
			const noDefault = await writePlugin(
				root,
				"no-default",
				"export const value = 1;\n",
				{},
				"no-default",
			);
			const mismatch = await writePlugin(
				root,
				"mismatch",
				`export default { activate() {} };\n`,
				{ shapes: ["widget"] },
				"mismatch-plugin",
			);
			const broken = await writePlugin(
				root,
				"broken",
				`export default { activate() { throw new Error("boom"); } };\n`,
				{},
				"broken-plugin",
			);
			const dep = await writePlugin(
				root,
				"dep-fail",
				`import "./missing-dep.js";\nexport default { activate() {} };\n`,
				{},
				"dep-fail",
			);
			const kept = await writePlugin(
				root,
				"kept",
				`export default {
  activate(ctx) {
    ctx.registerCommand({
      name: "kept",
      helpLine: "kept — stays",
      recordsUndo: false,
      execute() { return "kept"; },
    });
  },
};\n`,
				{ commands: ["kept"] },
				"kept-plugin",
			);
			const configPath = path.join(root, "plugins.config.json");
			await writeFile(
				configPath,
				JSON.stringify({
					plugins: [
						{ module: "./missing.js" },
						{ module: noDefault },
						{ module: mismatch },
						{ module: broken },
						{ module: dep },
						{ module: kept },
					],
				}),
			);

			const registries = createBuiltinRegistries();
			const errors = await loadPluginConfig(registries, configPath);

			assert.deepEqual(errors, [
				"error: plugin not found: ./missing.js",
				"error: plugin has no default export: ./no-default/index.js",
				"error: plugin manifest mismatch: mismatch-plugin (declared: attributes=[], commands=[], decorators=[], shapes=[widget]; registered: attributes=[], commands=[], decorators=[], shapes=[])",
				"error: plugin failed to activate: broken-plugin (boom)",
				errors[4],
			]);
			assert.match(
				errors[4] ?? "",
				/^error: plugin failed to activate: dep-fail \(/,
			);
			assert.equal(
				errors.some((line) => line.startsWith("error: plugin not found: ./dep-fail")),
				false,
			);
			assert.equal(registries.commands.find("kept")?.execute({} as never, []), "kept");
			assert.equal(registries.shapes.isKnownType("widget"), false);
			assert.equal(registries.shapes.isKnownType("rect"), true);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("rolls back a plugin that repeats a registration and keeps the previous one", async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), "svg-plugins-"));
		try {
			const first = await writePlugin(
				root,
				"first",
				`export default {
  activate(ctx) {
    ctx.registerCommand({
      name: "alpha",
      helpLine: "alpha — first",
      recordsUndo: false,
      execute() { return "alpha"; },
    });
  },
};\n`,
				{ commands: ["alpha"] },
				"first-plugin",
			);
			const dup = await writePlugin(
				root,
				"dup",
				`export default {
  activate(ctx) {
    ctx.registerCommand({
      name: "extra",
      helpLine: "extra — rolled back",
      recordsUndo: false,
      execute() { return "extra"; },
    });
    ctx.registerShape({
      typeName: "rect",
      create() { return { ok: false, message: "no" }; },
      createFromSvg() { throw new Error("unused"); },
    });
  },
};\n`,
				{ commands: ["extra"], shapes: ["rect"] },
				"dup-plugin",
			);
			const configPath = path.join(root, "plugins.config.json");
			await writeFile(
				configPath,
				JSON.stringify({ plugins: [{ module: first }, { module: dup }] }),
			);

			const registries = createBuiltinRegistries();
			const errors = await loadPluginConfig(registries, configPath);

			assert.deepEqual(errors, ["error: duplicate registration: shapes/rect"]);
			assert.equal(registries.commands.find("alpha")?.helpLine, "alpha — first");
			assert.equal(registries.commands.find("extra"), undefined);
			assert.equal(registries.shapes.isKnownType("rect"), true);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("passes options, skips disabled entries, and resolves modules beside the config", async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), "svg-plugins-"));
		try {
			const nested = path.join(root, "nested");
			await mkdir(nested);
			const spec = await writePlugin(
				nested,
				"opt",
				`export default {
  activate(ctx, options) {
    ctx.registerCommand({
      name: "opt",
      helpLine: "opt " + options.fill,
      recordsUndo: false,
      execute() { return null; },
    });
  },
};\n`,
				{ commands: ["opt"] },
				"opt-plugin",
			);
			const configPath = path.join(nested, "plugins.config.json");
			await writeFile(
				configPath,
				JSON.stringify({
					plugins: [
						{ module: "./missing-skipped.js", enabled: false },
						{ module: spec, options: { fill: "#f5a623" } },
					],
				}),
			);

			const registries = createBuiltinRegistries();
			const errors = await loadPluginConfig(registries, configPath);

			assert.deepEqual(errors, []);
			assert.equal(registries.commands.find("opt")?.helpLine, "opt #f5a623");
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("falls back to builtins when the config is not valid", async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), "svg-plugins-"));
		try {
			const configPath = path.join(root, "plugins.config.json");
			await writeFile(configPath, "{");

			const registries = createBuiltinRegistries();
			const errors = await loadPluginConfig(registries, configPath);

			assert.deepEqual(errors, ["error: invalid plugin config"]);
			assert.equal(registries.shapes.isKnownType("rect"), true);
			assert.equal(registries.shapes.isKnownType("box"), false);
			assert.equal(registries.commands.find("help")?.name, "help");
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("uses the same check when a plugin is activated in code", async () => {
		const registries = createBuiltinRegistries();
		const boom = await activateChecked(
			registries,
			{
				activate(ctx: {
					registerCommand(command: { name: string; [key: string]: unknown }): void;
				}): void {
					ctx.registerCommand({
						name: "temp",
						helpLine: "",
						recordsUndo: false,
						execute: () => "temp",
					});
					throw new Error("boom");
				},
			},
			{ commands: ["temp"] },
			"temp-plugin",
		);
		assert.match(boom ?? "", /plugin failed to activate: temp-plugin \(boom\)/);
		assert.equal(registries.commands.find("temp"), undefined);

		const mismatch = await activateChecked(
			registries,
			{
				activate(ctx: {
					registerCommand(command: { name: string; [key: string]: unknown }): void;
				}): void {
					ctx.registerCommand({
						name: "other",
						helpLine: "",
						recordsUndo: false,
						execute: () => "other",
					});
				},
			},
			{ commands: [] },
			"mismatch-plugin",
		);
		assert.match(mismatch ?? "", /plugin manifest mismatch: mismatch-plugin/);
		assert.equal(registries.commands.find("other"), undefined);
	});

	it("can disable stats and dir independently", async () => {
		const root = await mkdtemp(path.join(os.tmpdir(), "svg-plugins-"));
		const stats = path.join(
			path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
			"plugins/command-stats/src/StatsPlugin.ts",
		);
		const dir = path.join(
			path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
			"plugins/command-dir/src/DirPlugin.ts",
		);
		try {
			const onlyDir = path.join(root, "dir-only.json");
			await writeFile(
				onlyDir,
				JSON.stringify({
					plugins: [{ module: stats, enabled: false }, { module: dir }],
				}),
			);
			const dirOnly = createBuiltinRegistries();
			assert.deepEqual(await loadPluginConfig(dirOnly, onlyDir), []);
			assert.equal(dirOnly.commands.find("stats"), undefined);
			assert.equal(dirOnly.commands.find("dir")?.name, "dir");

			const onlyStats = path.join(root, "stats-only.json");
			await writeFile(
				onlyStats,
				JSON.stringify({
					plugins: [{ module: stats }, { module: dir, enabled: false }],
				}),
			);
			const statsOnly = createBuiltinRegistries();
			assert.deepEqual(await loadPluginConfig(statsOnly, onlyStats), []);
			assert.equal(statsOnly.commands.find("stats")?.name, "stats");
			assert.equal(statsOnly.commands.find("dir"), undefined);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it("uses the injected shape registry", () => {
		const session = new EditorSession(
			{ renderTree: () => "", renderShow: () => "" },
			new AttributeHandlerRegistry(),
			new TreeDecoratorRegistry(),
			new ShapeRegistry(),
		);
		session.runInit();

		assert.equal(
			session.runCreate(["rect", "r1", "0", "0", "1", "1"]),
			"error: unknown shape type: rect (is the plugin loaded?)",
		);
	});

	it("starts from builtins when --config is omitted", async () => {
		const started = await bootstrap(["node", "cli"]);

		assert.deepEqual(started.errors, []);
		assert.equal(started.commands.find("dir")?.helpLine, "dir              — list directory");
		started.session.runInit();
		assert.match(started.session.runCreate(["rect", "r1", "0", "0", "1", "1"]), /^rect#r1 created/);
	});
});
