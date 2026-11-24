import { GroupShape } from "../../model/GroupShape.js";
import type { Shape } from "../../model/Shape.js";
import type {
	ShapeProvider,
	ShapeProviderCreateResult,
	SvgAttributeReader,
} from "../../plugin/ShapeProvider.js";

export class GroupShapeProvider implements ShapeProvider {
	readonly typeName = "g";

	create(tokens: string[]): ShapeProviderCreateResult {
		const [, id] = tokens;
		if (!id) {
			return { ok: false, message: "error: invalid arguments" };
		}
		return { ok: true, shape: new GroupShape(id) };
	}

	createFromSvg(id: string, _attrs: SvgAttributeReader): Shape {
		return new GroupShape(id);
	}
}
