import { existsSync } from "node:fs";
import path from "node:path";

import { createEditorSession } from "../cli/createSession.js";
import type { EditorSession } from "../app/EditorSession.js";
import type { CommandRegistry } from "../plugin/CommandRegistry.js";

import { createBuiltinRegistries } from "./assemble.js";
import { loadPluginConfig } from "./loadPlugins.js";

export type HostStart = {
	errors: string[];
	session: EditorSession;
	commands: CommandRegistry;
};

/** 先装内置能力，再按 --config 或当前目录的 plugins.config.json 加载插件。 */
export async function bootstrap(
	argv: string[] = process.argv,
): Promise<HostStart> {
	const registries = createBuiltinRegistries();
	const errors = await readConfigErrors(argv, registries);
	return {
		errors,
		commands: registries.commands,
		session: createEditorSession(registries),
	};
}

async function readConfigErrors(
	argv: string[],
	registries: ReturnType<typeof createBuiltinRegistries>,
): Promise<string[]> {
	const configArg = readConfigArg(argv);
	if (configArg === "missing") {
		return ["error: invalid plugin config"];
	}
	if (configArg !== undefined) {
		return loadPluginConfig(registries, path.resolve(configArg));
	}

	const defaultPath = path.join(process.cwd(), "plugins.config.json");
	if (!existsSync(defaultPath)) {
		return [];
	}
	return loadPluginConfig(registries, defaultPath);
}

function readConfigArg(argv: string[]): string | undefined | "missing" {
	const index = argv.indexOf("--config");
	if (index < 0) {
		return undefined;
	}
	const value = argv[index + 1];
	if (value === undefined || value.startsWith("--")) {
		return "missing";
	}
	return value;
}
