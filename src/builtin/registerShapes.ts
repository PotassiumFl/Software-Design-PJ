import type { ShapeRegistry } from "../model/ShapeRegistry.js";

import { CircleShapeProvider } from "./shapes/CircleShapeProvider.js";
import { EllipseShapeProvider } from "./shapes/EllipseShapeProvider.js";
import { GroupShapeProvider } from "./shapes/GroupShapeProvider.js";
import { LineShapeProvider } from "./shapes/LineShapeProvider.js";
import { RectShapeProvider } from "./shapes/RectShapeProvider.js";
import { TextShapeProvider } from "./shapes/TextShapeProvider.js";

export function registerBuiltinShapes(registry: ShapeRegistry): void {
	registry.register(new RectShapeProvider());
	registry.register(new CircleShapeProvider());
	registry.register(new EllipseShapeProvider());
	registry.register(new LineShapeProvider());
	registry.register(new TextShapeProvider());
	registry.register(new GroupShapeProvider());
}
