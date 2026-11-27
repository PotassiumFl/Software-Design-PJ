import { GroupShape } from "../../../src/model/GroupShape.js";
import { RectShape } from "../../../src/model/RectShape.js";
import type { Shape } from "../../../src/model/Shape.js";
import { TextShape } from "../../../src/model/TextShape.js";
import type {
	AttributeContext,
	AttributeHandler,
	AttributeUpdate,
} from "../../../src/plugin/AttributeHandler.js";
import type { PluginContext } from "../../../src/plugin/PluginContext.js";
import type {
	ShapeProvider,
	ShapeProviderCreateResult,
	SvgAttributeReader,
} from "../../../src/plugin/ShapeProvider.js";

const DEFAULT_FILL = "#4a90d9";

/** 带标题的矩形框。必要子部件不能拆走，ungroup 也不放开。 */
export class BoxShape extends GroupShape {
	override typeLabel(): string {
		return "box";
	}

	override canUngroup(): boolean {
		return false;
	}

	override canDetachChild(child: Shape): boolean {
		return !isRequiredPart(this.id, child);
	}

	override addChild(shape: Shape): void {
		assertPartType(this.id, shape);
		super.addChild(shape);
	}

	override validateLoadedChildren(): void {
		const rect = this.getChildShapes().find((child) => child.id === `${this.id}-rect`);
		const label = this.getChildShapes().find((child) => child.id === `${this.id}-label`);
		if (rect?.typeLabel() !== "rect" || label?.typeLabel() !== "text") {
			throw new Error(`box ${this.id} is incomplete`);
		}
	}

	override serializeSvg(indent: string): string[] {
		const lines = [`${indent}<g id="${this.id}" data-kind="box">`];
		for (const child of this.getChildShapes()) {
			lines.push(...child.serializeSvg(`${indent}  `));
		}
		lines.push(`${indent}</g>`);
		return lines;
	}
}

export class BoxShapeProvider implements ShapeProvider {
	readonly typeName = "box";

	create(tokens: string[]): ShapeProviderCreateResult {
		const [, id, xStr, yStr, wStr, hStr, title] = tokens;
		const x = Number(xStr);
		const y = Number(yStr);
		const width = Number(wStr);
		const height = Number(hStr);
		if (
			!id ||
			xStr === undefined ||
			yStr === undefined ||
			wStr === undefined ||
			hStr === undefined ||
			title === undefined ||
			!Number.isFinite(x) ||
			!Number.isFinite(y) ||
			!Number.isFinite(width) ||
			!Number.isFinite(height)
		) {
			return { ok: false, message: "error: invalid arguments" };
		}

		const box = new BoxShape(id);
		box.addChild(new RectShape(`${id}-rect`, x, y, width, height, DEFAULT_FILL));
		box.addChild(new TextShape(`${id}-label`, x + 20, y + 35, title));
		return { ok: true, shape: box };
	}

	createFromSvg(id: string, _attrs: SvgAttributeReader): Shape {
		return new BoxShape(id);
	}
}

/** fill 改内部矩形，label 改内部文字。一次 apply 只改一处，撤销由快照负责。 */
export class BoxAttributeHandler implements AttributeHandler {
	readonly name = "box-attributes";

	handles(shape: Shape, attr: string): boolean {
		return shape.typeLabel() === "box" && (attr === "fill" || attr === "label");
	}

	apply(
		shape: Shape,
		attr: string,
		value: string,
		_ctx: AttributeContext,
	): AttributeUpdate {
		if (attr === "fill") {
			const rect = requirePart(shape, "rect");
			const previous = rect instanceof RectShape ? (rect.fill ?? "") : "";
			const updated = rect.trySetAttribute(rect.id, "fill", value);
			if (!updated.ok) {
				throw new Error(updated.error);
			}
			return {
				message: `box#${shape.id} fill propagated to ${rect.id}`,
				undoMessage: `box#${shape.id} fill restored: ${previous}`,
			};
		}

		const label = requirePart(shape, "label");
		const previous = label instanceof TextShape ? label.content : "";
		const updated = label.trySetAttribute(label.id, "text", value);
		if (!updated.ok) {
			throw new Error(updated.error);
		}
		return {
			message: `box#${shape.id} label updated: "${value}"`,
			undoMessage: `box#${shape.id} label restored: "${previous}"`,
		};
	}
}

export class BoxPlugin {
	activate(ctx: PluginContext): void {
		ctx.registerShape(new BoxShapeProvider());
		ctx.registerAttribute(new BoxAttributeHandler());
	}
}

export default new BoxPlugin();

function requirePart(shape: Shape, suffix: "rect" | "label"): Shape {
	const id = `${shape.id}-${suffix}`;
	const part = shape.getChildShapes().find((child) => child.id === id);
	if (!part) {
		throw new Error(`box ${shape.id} is missing ${id}`);
	}
	assertPartType(shape.id, part);
	return part;
}

function isRequiredPart(boxId: string, child: Shape): boolean {
	return child.id === `${boxId}-rect` || child.id === `${boxId}-label`;
}

function assertPartType(boxId: string, child: Shape): void {
	if (child.id === `${boxId}-rect` && child.typeLabel() !== "rect") {
		throw new Error(`box ${boxId} requires a rect child`);
	}
	if (child.id === `${boxId}-label` && child.typeLabel() !== "text") {
		throw new Error(`box ${boxId} requires a text child`);
	}
}
