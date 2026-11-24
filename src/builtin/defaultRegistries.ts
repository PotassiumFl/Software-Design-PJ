import { registerBuiltinShapes } from "./registerShapes.js";
import { ShapeRegistry } from "../model/ShapeRegistry.js";
import { AttributeHandlerRegistry } from "../plugin/AttributeHandlerRegistry.js";
import { TreeDecoratorRegistry } from "../plugin/TreeDecoratorRegistry.js";

/** 六种内置图形。不包含 box，也不加载插件包。 */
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
