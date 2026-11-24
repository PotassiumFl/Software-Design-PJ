import { createDefaultCommandRegistry } from "../builtin/registerCommands.js";
import {
	createDefaultAttributeRegistry,
	createDefaultShapeRegistry,
	createDefaultTreeDecoratorRegistry,
} from "../builtin/defaultRegistries.js";
import { AttributeHandlerRegistry } from "../plugin/AttributeHandlerRegistry.js";
import { CommandRegistry } from "../plugin/CommandRegistry.js";
import type { PluginContext } from "../plugin/PluginContext.js";
import { TreeDecoratorRegistry } from "../plugin/TreeDecoratorRegistry.js";
import { ShapeRegistry } from "../model/ShapeRegistry.js";
import statsPlugin from "../../plugins/command-stats/src/StatsPlugin.js";

export {
	createDefaultAttributeRegistry,
	createDefaultShapeRegistry,
	createDefaultTreeDecoratorRegistry,
};

/** 一次启动用到的四类注册表。插件只往这里追加，不另建一套。 */
export interface HostRegistries {
	shapes: ShapeRegistry;
	commands: CommandRegistry;
	attributes: AttributeHandlerRegistry;
	decorators: TreeDecoratorRegistry;
}

/** 默认启动时的图形装配。不包含 box 等可选插件。 */
export function createBuiltinRegistries(): HostRegistries {
	const registries: HostRegistries = {
		shapes: createDefaultShapeRegistry(),
		commands: createDefaultCommandRegistry(),
		attributes: createDefaultAttributeRegistry(),
		decorators: createDefaultTreeDecoratorRegistry(),
	};
	statsPlugin.activate(pluginContext(registries));
	return registries;
}

function pluginContext(registries: HostRegistries): PluginContext {
	return {
		registerShape: (provider) => registries.shapes.register(provider),
		registerCommand: (command) => registries.commands.register(command),
		registerAttribute: (handler) => registries.attributes.register(handler),
		registerDecorator: (decorator) => registries.decorators.register(decorator),
	};
}
