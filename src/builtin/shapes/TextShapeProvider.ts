import type { Shape } from "../../model/Shape.js";
import { TextShape } from "../../model/TextShape.js";
import type {
	ShapeProvider,
	ShapeProviderCreateResult,
	SvgAttributeReader,
} from "../../plugin/ShapeProvider.js";

export class TextShapeProvider implements ShapeProvider {
	readonly typeName = "text";

	create(tokens: string[]): ShapeProviderCreateResult {
		const [, id, xStr, yStr, content] = tokens;
		if (
			!id ||
			xStr === undefined ||
			yStr === undefined ||
			content === undefined
		) {
			return { ok: false, message: "error: invalid arguments" };
		}
		return {
			ok: true,
			shape: new TextShape(id, Number(xStr), Number(yStr), content),
		};
	}

	createFromSvg(id: string, attrs: SvgAttributeReader): Shape {
		return new TextShape(
			id,
			attrs.number("x", 0),
			attrs.number("y", 0),
			attrs.textContent(),
			attrs.optionalString("fill"),
			attrs.optionalString("stroke"),
			attrs.optionalNumber("stroke-width"),
		);
	}
}
