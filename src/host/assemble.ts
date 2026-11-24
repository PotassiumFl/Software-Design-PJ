import { registerBuiltinShapes } from "../builtin/registerShapes.js";
import { ShapeRegistry } from "../model/ShapeRegistry.js";
import { AttributeHandlerRegistry } from "../plugin/AttributeHandlerRegistry.js";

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
