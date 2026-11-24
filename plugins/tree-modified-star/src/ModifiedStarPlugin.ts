import type { Document } from "../../../src/model/Document.js";
import type { Shape } from "../../../src/model/Shape.js";
import { SvgWriter } from "../../../src/io/SvgWriter.js";
import type { PluginContext } from "../../../src/plugin/PluginContext.js";
import type { TreeDecorator, TreeLine } from "../../../src/plugin/TreeDecorator.js";

/**
 * 未保存的变化标 `*`。比较的是图形自身的序列化，不含子树，所以祖先容器不跟着标。
 * 基准只存在这个实例上。
 */
export class ModifiedStar implements TreeDecorator {
	readonly name = "modified-star";
	private baseline: string | null = null;
	private signatures = new Map<string, string>();

	onPersisted(document: Document): void {
		this.baseline = SvgWriter.serialize(document);
		this.signatures = indexShapes(document);
	}

	labelFor(line: TreeLine): string {
		if (this.baseline === null) {
			return "*";
		}
		if (line.kind === "canvas") {
			return SvgWriter.serialize(line.document) === this.baseline ? "" : "*";
		}
		const saved = this.signatures.get(line.shape.id);
		return saved === ownSignature(line.shape) ? "" : "*";
	}
}

export class ModifiedStarPlugin {
	private readonly star = new ModifiedStar();

	activate(ctx: PluginContext): void {
		ctx.registerDecorator(this.star);
	}
}

export default new ModifiedStarPlugin();

function ownSignature(shape: Shape): string {
	const lines = shape.serializeSvg("");
	if (shape.isComposite()) {
		return lines[0] ?? "";
	}
	return lines.join("\n");
}

function indexShapes(document: Document): Map<string, string> {
	const signatures = new Map<string, string>();
	const visit = (shape: Shape): void => {
		signatures.set(shape.id, ownSignature(shape));
		for (const child of shape.getChildShapes()) {
			visit(child);
		}
	};
	for (const root of document.getRootShapes()) {
		visit(root);
	}
	return signatures;
}
