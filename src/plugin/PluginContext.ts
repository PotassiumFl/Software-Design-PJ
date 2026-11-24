import type { AttributeHandler } from "./AttributeHandler.js";
import type { Command } from "./Command.js";
import type { ShapeProvider } from "./ShapeProvider.js";
import type { TreeDecorator } from "./TreeDecorator.js";

/** 插件向内核注册扩展的入口。加载器与代码装配都走这里。 */
export interface PluginContext {
	registerShape(provider: ShapeProvider): void;
	registerCommand(command: Command): void;
	registerAttribute(handler: AttributeHandler): void;
	registerDecorator(decorator: TreeDecorator): void;
}
