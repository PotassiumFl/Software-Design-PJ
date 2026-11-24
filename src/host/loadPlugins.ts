import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { HostRegistries } from "./assemble.js";
import type { AttributeHandler } from "../plugin/AttributeHandler.js";
import type { Command } from "../plugin/Command.js";
import type { PluginContext } from "../plugin/PluginContext.js";
import type { ShapeProvider } from "../plugin/ShapeProvider.js";
import type { TreeDecorator } from "../plugin/TreeDecorator.js";

const require = createRequire(import.meta.url);

const categories = ["attributes", "commands", "decorators", "shapes"] as const;

type Category = (typeof categories)[number];

type Contributes = Record<Category, string[]>;

type PluginEntry = {
	module: string;
	enabled: boolean;
	options?: unknown;
};

type Staged = {
	shapes: ShapeProvider[];
	commands: Command[];
	attributes: AttributeHandler[];
	decorators: TreeDecorator[];
};

/**
 * 按配置文件加载插件。只根据字符串做动态 import，不按插件名分支。
 * 失败时返回 error 行，不抛出，已成功的插件保留。
 */
export async function loadPluginConfig(
	registries: HostRegistries,
	configPath: string,
): Promise<string[]> {
	let raw: string;
	try {
		raw = readFileSync(configPath, "utf8");
	} catch {
		return ["error: invalid plugin config"];
	}

	const config = parseConfig(raw);
	if (!config) {
		return ["error: invalid plugin config"];
	}

	const configDir = path.dirname(path.resolve(configPath));
	const errors: string[] = [];
	for (const entry of config.plugins) {
		if (!entry.enabled) {
			continue;
		}
		const failure = await loadOne(registries, entry, configDir);
		if (failure) {
			errors.push(failure);
		}
	}
	return errors;
}

/**
 * 代码装配和配置装配共用这一条路径：先暂存注册，再核对清单，失败则整份丢弃。
 */
export async function activateChecked(
	registries: HostRegistries,
	plugin: object,
	declared: unknown,
	pluginName: string,
	options?: unknown,
): Promise<string | null> {
	const activate = readActivate(plugin);
	if (!activate) {
		return `error: plugin failed to activate: ${pluginName} (activate is not a function)`;
	}

	const contributes = normalizeContributes(declared);
	const staged = emptyStaged();
	const context = createStagingContext(registries, staged);
	try {
		await activate.call(plugin, context, options);
	} catch (err) {
		const reason = err instanceof Error ? err.message : String(err);
		if (reason.startsWith("error: duplicate registration:")) {
			return reason;
		}
		return activationError(pluginName, err);
	}

	const registered = stagedContributes(staged);
	if (!sameContributes(contributes, registered)) {
		return `error: plugin manifest mismatch: ${pluginName} (declared: ${formatContributes(contributes)}; registered: ${formatContributes(registered)})`;
	}

	commitStaged(registries, staged);
	return null;
}

async function loadOne(
	registries: HostRegistries,
	entry: PluginEntry,
	configDir: string,
): Promise<string | null> {
	const resolved = resolvePlugin(entry.module, configDir);
	if (!resolved) {
		return `error: plugin not found: ${entry.module}`;
	}

	const manifest = readManifest(resolved, entry.module, configDir);
	let imported: { default?: unknown };
	try {
		imported = await import(resolved);
	} catch (err) {
		return activationError(manifest.name, err);
	}

	if (imported.default == null) {
		return `error: plugin has no default export: ${entry.module}`;
	}

	return activateChecked(
		registries,
		imported.default,
		manifest.contributes,
		manifest.name,
		entry.options,
	);
}

function createStagingContext(
	registries: HostRegistries,
	staged: Staged,
): PluginContext {
	return {
		registerShape(provider) {
			const name = provider.typeName;
			if (
				registries.shapes.isKnownType(name) ||
				staged.shapes.some((item) => item.typeName === name)
			) {
				throw new Error(`error: duplicate registration: shapes/${name}`);
			}
			staged.shapes.push(provider);
		},
		registerCommand(command) {
			const name = command.name;
			if (
				registries.commands.find(name) ||
				staged.commands.some((item) => item.name === name)
			) {
				throw new Error(`error: duplicate registration: commands/${name}`);
			}
			staged.commands.push(command);
		},
		registerAttribute(handler) {
			const name = handler.name;
			if (
				registries.attributes.has(name) ||
				staged.attributes.some((item) => item.name === name)
			) {
				throw new Error(`error: duplicate registration: attributes/${name}`);
			}
			staged.attributes.push(handler);
		},
		registerDecorator(decorator) {
			const name = decorator.name;
			if (
				registries.decorators.has(name) ||
				staged.decorators.some((item) => item.name === name)
			) {
				throw new Error(`error: duplicate registration: decorators/${name}`);
			}
			staged.decorators.push(decorator);
		},
	};
}

function commitStaged(registries: HostRegistries, staged: Staged): void {
	for (const provider of staged.shapes) {
		registries.shapes.register(provider);
	}
	for (const command of staged.commands) {
		registries.commands.register(command);
	}
	for (const handler of staged.attributes) {
		registries.attributes.register(handler);
	}
	for (const decorator of staged.decorators) {
		registries.decorators.register(decorator);
	}
}

function resolvePlugin(spec: string, configDir: string): string | null {
	if (spec.startsWith("./") || spec.startsWith("../")) {
		const base = pathToFileURL(
			configDir.endsWith(path.sep) ? configDir : configDir + path.sep,
		);
		let url: URL;
		try {
			url = new URL(spec, base);
		} catch {
			return null;
		}
		if (!existsSync(fileURLToPath(url))) {
			return null;
		}
		return url.href;
	}

	if (path.isAbsolute(spec)) {
		if (!existsSync(spec)) {
			return null;
		}
		return pathToFileURL(spec).href;
	}

	try {
		return pathToFileURL(require.resolve(spec)).href;
	} catch {
		return null;
	}
}

function readManifest(
	resolvedHref: string,
	specifier: string,
	configDir: string,
): { name: string; contributes: Contributes } {
	let dir = path.dirname(fileURLToPath(resolvedHref));
	const stop = path.resolve(configDir);
	while (true) {
		const pkgPath = path.join(dir, "package.json");
		if (existsSync(pkgPath)) {
			return parsePackage(pkgPath, specifier);
		}
		if (path.resolve(dir) === stop) {
			break;
		}
		const parent = path.dirname(dir);
		if (parent === dir) {
			break;
		}
		dir = parent;
	}
	return { name: specifier, contributes: emptyContributes() };
}

function parsePackage(
	pkgPath: string,
	specifier: string,
): { name: string; contributes: Contributes } {
	try {
		const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
			name?: unknown;
			contributes?: unknown;
		};
		const name = typeof pkg.name === "string" ? pkg.name : specifier;
		return { name, contributes: normalizeContributes(pkg.contributes) };
	} catch {
		return { name: specifier, contributes: emptyContributes() };
	}
}

function parseConfig(raw: string): { plugins: PluginEntry[] } | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
		return null;
	}
	const plugins = (parsed as { plugins?: unknown }).plugins;
	if (!Array.isArray(plugins)) {
		return null;
	}

	const entries: PluginEntry[] = [];
	for (const entry of plugins) {
		if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
			return null;
		}
		const record = entry as Record<string, unknown>;
		if (record.enabled !== undefined && typeof record.enabled !== "boolean") {
			return null;
		}
		if (record.enabled === false) {
			entries.push({ module: "", enabled: false });
			continue;
		}
		if (typeof record.module !== "string" || record.module.length === 0) {
			return null;
		}
		if (record.options !== undefined && !isOptions(record.options)) {
			return null;
		}
		entries.push({
			module: record.module,
			enabled: true,
			options: record.options,
		});
	}
	return { plugins: entries };
}

function isOptions(value: unknown): boolean {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readActivate(
	plugin: unknown,
): ((this: unknown, ctx: PluginContext, options?: unknown) => unknown) | null {
	if (!plugin || (typeof plugin !== "object" && typeof plugin !== "function")) {
		return null;
	}
	const activate = (plugin as { activate?: unknown }).activate;
	if (typeof activate !== "function") {
		return null;
	}
	return activate as (
		this: unknown,
		ctx: PluginContext,
		options?: unknown,
	) => unknown;
}

function emptyStaged(): Staged {
	return { shapes: [], commands: [], attributes: [], decorators: [] };
}

function emptyContributes(): Contributes {
	return { attributes: [], commands: [], decorators: [], shapes: [] };
}

function normalizeContributes(value: unknown): Contributes {
	const result = emptyContributes();
	if (!value || typeof value !== "object" || Array.isArray(value)) {
		return result;
	}
	const source = value as Record<string, unknown>;
	for (const category of categories) {
		const list = source[category];
		if (!Array.isArray(list)) {
			continue;
		}
		result[category] = list.filter((item): item is string => typeof item === "string");
	}
	return result;
}

function stagedContributes(staged: Staged): Contributes {
	return {
		attributes: staged.attributes.map((handler) => handler.name),
		commands: staged.commands.map((command) => command.name),
		decorators: staged.decorators.map((decorator) => decorator.name),
		shapes: staged.shapes.map((provider) => provider.typeName),
	};
}

function sameContributes(declared: Contributes, registered: Contributes): boolean {
	return categories.every(
		(category) => nameKey(declared[category]) === nameKey(registered[category]),
	);
}

function nameKey(names: string[]): string {
	return [...names].sort().join("\0");
}

function formatContributes(contributes: Contributes): string {
	return categories
		.map((category) => `${category}=[${[...contributes[category]].sort().join(",")}]`)
		.join(", ");
}

function activationError(name: string, err: unknown): string {
	const reason = err instanceof Error ? err.message : String(err);
	return `error: plugin failed to activate: ${name} (${reason})`;
}
