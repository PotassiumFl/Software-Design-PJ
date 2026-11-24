import type { Shape } from "../model/Shape.js";

import type { AttributeHandler } from "./AttributeHandler.js";

/** 按注册顺序保存属性处理器。命中与否由各处理器的 handles 决定。 */
export class AttributeHandlerRegistry {
	private readonly handlers: AttributeHandler[] = [];
	private readonly byName = new Map<string, AttributeHandler>();

	register(handler: AttributeHandler): void {
		if (this.byName.has(handler.name)) {
			throw new Error(
				`error: duplicate registration: attributes/${handler.name}`,
			);
		}
		this.byName.set(handler.name, handler);
		this.handlers.push(handler);
	}

	has(name: string): boolean {
		return this.byName.has(name);
	}

	matching(shape: Shape, attr: string): AttributeHandler[] {
		return this.handlers.filter((handler) => handler.handles(shape, attr));
	}
}
