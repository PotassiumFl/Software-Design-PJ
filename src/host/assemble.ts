import { registerBuiltinShapes } from "../builtin/registerShapes.js";
import { ShapeRegistry } from "../model/ShapeRegistry.js";

/** 默认启动时的图形装配。不包含 box 等可选插件。 */
export function createDefaultShapeRegistry(): ShapeRegistry {
	const registry = new ShapeRegistry();
	registerBuiltinShapes(registry);
	return registry;
}
