import { createDefaultCommandRegistry } from "../builtin/registerCommands.js";
import { registerBuiltinShapes } from "../builtin/registerShapes.js";
import { ShapeRegistry } from "../model/ShapeRegistry.js";
import { AttributeHandlerRegistry } from "../plugin/AttributeHandlerRegistry.js";
import { CommandRegistry } from "../plugin/CommandRegistry.js";
import type { PluginContext } from "../plugin/PluginContext.js";
import { TreeDecoratorRegistry } from "../plugin/TreeDecoratorRegistry.js";
import statsPlugin from "../../plugins/command-stats/src/StatsPlugin.js";
import boxPlugin from "../../plugins/shape-box/src/BoxPlugin.js";

/** 一次启动用到的四类注册表。插件只往这里追加，不另建一套。 */
export interface HostRegistries {
	shapes: ShapeRegistry;
	commands: CommandRegistry;
	attributes: AttributeHandlerRegistry;
	decorators: TreeDecoratorRegistry;
}

/** 默认启动时的图形装配。不包含 box 等可选插件。 */
export function createDefaultShapeRegistry(): ShapeRegistry {
	const registry = new ShapeRegistry();
	registerBuiltinShapes(registry);
	return registry;
}

/** 默认不注册属性处理器。未命中时 set 仍走图形自己的白名单。 */
export function createDefaultAttributeRegistry(): AttributeHandlerRegistry {
	return new AttributeHandlerRegistry();
}

/** 默认不注册树标签。tree 输出与第一阶段逐字节相同。 */
export function createDefaultTreeDecoratorRegistry(): TreeDecoratorRegistry {
	return new TreeDecoratorRegistry();
}

/** 内置能力，再用代码装配激活 stats 和 box。配置文件不负责 box。 */
export function createBuiltinRegistries(): HostRegistries {
	const registries: HostRegistries = {
		shapes: createDefaultShapeRegistry(),
		commands: createDefaultCommandRegistry(),
		attributes: createDefaultAttributeRegistry(),
		decorators: createDefaultTreeDecoratorRegistry(),
	};
	statsPlugin.activate(pluginContext(registries));
	boxPlugin.activate(pluginContext(registries));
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
