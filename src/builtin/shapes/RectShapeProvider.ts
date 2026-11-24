import { RectShape } from "../../model/RectShape.js";
import type { Shape } from "../../model/Shape.js";
import type {
	ShapeProvider,
	ShapeProviderCreateResult,
	SvgAttributeReader,
} from "../../plugin/ShapeProvider.js";

export class RectShapeProvider implements ShapeProvider {
	readonly typeName = "rect";

	create(tokens: string[]): ShapeProviderCreateResult {
		const [, id, xStr, yStr, wStr, hStr, fill] = tokens;
		if (
			!id ||
			xStr === undefined ||
			yStr === undefined ||
			wStr === undefined ||
			hStr === undefined
		) {
			return { ok: false, message: "error: invalid arguments" };
		}
		return {
			ok: true,
			shape: new RectShape(
				id,
				Number(xStr),
				Number(yStr),
				Number(wStr),
				Number(hStr),
				fill,
			),
		};
	}

	createFromSvg(id: string, attrs: SvgAttributeReader): Shape {
		return new RectShape(
			id,
			attrs.number("x", 0),
			attrs.number("y", 0),
			attrs.number("width", 0),
			attrs.number("height", 0),
			attrs.optionalString("fill"),
			attrs.optionalString("stroke"),
			attrs.optionalNumber("stroke-width"),
		);
	}
}
