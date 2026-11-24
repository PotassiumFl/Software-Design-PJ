import { LineShape } from "../../model/LineShape.js";
import type { Shape } from "../../model/Shape.js";
import type {
	ShapeProvider,
	ShapeProviderCreateResult,
	SvgAttributeReader,
} from "../../plugin/ShapeProvider.js";

export class LineShapeProvider implements ShapeProvider {
	readonly typeName = "line";

	create(tokens: string[]): ShapeProviderCreateResult {
		const [, id, x1Str, y1Str, x2Str, y2Str, stroke] = tokens;
		if (
			!id ||
			x1Str === undefined ||
			y1Str === undefined ||
			x2Str === undefined ||
			y2Str === undefined
		) {
			return { ok: false, message: "error: invalid arguments" };
		}
		return {
			ok: true,
			shape: new LineShape(
				id,
				Number(x1Str),
				Number(y1Str),
				Number(x2Str),
				Number(y2Str),
				stroke,
			),
		};
	}

	createFromSvg(id: string, attrs: SvgAttributeReader): Shape {
		return new LineShape(
			id,
			attrs.number("x1", 0),
			attrs.number("y1", 0),
			attrs.number("x2", 0),
			attrs.number("y2", 0),
			attrs.optionalString("stroke"),
			attrs.optionalNumber("stroke-width"),
			attrs.optionalString("fill"),
		);
	}
}
