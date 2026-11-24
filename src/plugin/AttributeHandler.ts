import type { Shape } from "../model/Shape.js";

/** 处理器通过公开查询拿到图形，不接触文档的私有索引。 */
export interface AttributeContext {
	findShape(id: string): Shape | undefined;
}

/** apply 的用户可见文案。撤销时内核恢复结构，并返回 undoMessage。 */
export interface AttributeUpdate {
	message: string;
	undoMessage: string;
}

/**
 * 某个属性在某类图形上的领域语义。
 * handles 不得修改文档。多个处理器同时命中时由内核拒绝。
 */
export interface AttributeHandler {
	readonly name: string;
	handles(shape: Shape, attr: string): boolean;
	apply(
		shape: Shape,
		attr: string,
		value: string,
		ctx: AttributeContext,
	): AttributeUpdate;
}
