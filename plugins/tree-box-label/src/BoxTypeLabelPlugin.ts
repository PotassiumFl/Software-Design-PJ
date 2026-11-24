import type { PluginContext } from "../../../src/plugin/PluginContext.js";
import type { TreeDecorator, TreeLine } from "../../../src/plugin/TreeDecorator.js";

/** 只给 box 行加类型标注。不读取其他标签的状态。 */
export class BoxTypeLabel implements TreeDecorator {
	readonly name = "box-type-label";

	labelFor(line: TreeLine): string {
		if (line.kind === "shape" && line.shape.typeLabel() === "box") {
			return "(box)";
		}
		return "";
	}
}

export class BoxTypeLabelPlugin {
	private readonly label = new BoxTypeLabel();

	activate(ctx: PluginContext): void {
		ctx.registerDecorator(this.label);
	}
}

export default new BoxTypeLabelPlugin();
