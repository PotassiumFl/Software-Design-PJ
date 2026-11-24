import { createDefaultCommandRegistry } from "../builtin/registerCommands.js";
import {
	createDefaultAttributeRegistry,
	createDefaultShapeRegistry,
	createDefaultTreeDecoratorRegistry,
} from "../builtin/defaultRegistries.js";
import { AttributeHandlerRegistry } from "../plugin/AttributeHandlerRegistry.js";
import { CommandRegistry } from "../plugin/CommandRegistry.js";
import { TreeDecoratorRegistry } from "../plugin/TreeDecoratorRegistry.js";
import { ShapeRegistry } from "../model/ShapeRegistry.js";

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

/** 内置图形和第一阶段命令。可选插件由配置或 activateChecked 装入。 */
export function createBuiltinRegistries(): HostRegistries {
	return {
		shapes: createDefaultShapeRegistry(),
		commands: createDefaultCommandRegistry(),
		attributes: createDefaultAttributeRegistry(),
		decorators: createDefaultTreeDecoratorRegistry(),
	};
}
