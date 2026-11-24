import { EllipseShape } from "../../model/EllipseShape.js";
import type { Shape } from "../../model/Shape.js";
import type {
	ShapeProvider,
	ShapeProviderCreateResult,
	SvgAttributeReader,
} from "../../plugin/ShapeProvider.js";

export class EllipseShapeProvider implements ShapeProvider {
	readonly typeName = "ellipse";

	create(tokens: string[]): ShapeProviderCreateResult {
		const [, id, cxStr, cyStr, rxStr, ryStr, fill] = tokens;
		if (
			!id ||
			cxStr === undefined ||
			cyStr === undefined ||
			rxStr === undefined ||
			ryStr === undefined
		) {
			return { ok: false, message: "error: invalid arguments" };
		}
		return {
			ok: true,
			shape: new EllipseShape(
				id,
				Number(cxStr),
				Number(cyStr),
				Number(rxStr),
				Number(ryStr),
				fill,
			),
		};
	}

	createFromSvg(id: string, attrs: SvgAttributeReader): Shape {
		return new EllipseShape(
			id,
			attrs.number("cx", 0),
			attrs.number("cy", 0),
			attrs.number("rx", 0),
			attrs.number("ry", 0),
			attrs.optionalString("fill"),
			attrs.optionalString("stroke"),
			attrs.optionalNumber("stroke-width"),
		);
	}
}
