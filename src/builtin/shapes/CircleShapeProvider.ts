import { CircleShape } from "../../model/CircleShape.js";
import type { Shape } from "../../model/Shape.js";
import type {
	ShapeProvider,
	ShapeProviderCreateResult,
	SvgAttributeReader,
} from "../../plugin/ShapeProvider.js";

export class CircleShapeProvider implements ShapeProvider {
	readonly typeName = "circle";

	create(tokens: string[]): ShapeProviderCreateResult {
		const [, id, cxStr, cyStr, rStr, fill] = tokens;
		if (
			!id ||
			cxStr === undefined ||
			cyStr === undefined ||
			rStr === undefined
		) {
			return { ok: false, message: "error: invalid arguments" };
		}
		return {
			ok: true,
			shape: new CircleShape(
				id,
				Number(cxStr),
				Number(cyStr),
				Number(rStr),
				fill,
			),
		};
	}

	createFromSvg(id: string, attrs: SvgAttributeReader): Shape {
		return new CircleShape(
			id,
			attrs.number("cx", 0),
			attrs.number("cy", 0),
			attrs.number("r", 0),
			attrs.optionalString("fill"),
			attrs.optionalString("stroke"),
			attrs.optionalNumber("stroke-width"),
		);
	}
}
