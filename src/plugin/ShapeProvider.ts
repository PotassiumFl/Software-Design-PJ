import type { Shape } from "../model/Shape.js";

/** SVG 属性读取，供图形提供者从标签读回，避免 IO 层按类型分派。 */
export type SvgAttributeReader = {
	number(name: string, defaultValue: number): number;
	optionalString(name: string): string | undefined;
	optionalNumber(name: string): number | undefined;
	textContent(): string;
};

/** 一种图形类型的创建与 SVG 读回。 */
export interface ShapeProvider {
	readonly typeName: string;
	create(tokens: string[]): ShapeProviderCreateResult;
	createFromSvg(id: string, attrs: SvgAttributeReader): Shape;
}

export type ShapeProviderCreateResult =
	| { ok: true; shape: Shape }
	| { ok: false; message: string };
