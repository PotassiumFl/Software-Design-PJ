import type { Shape } from "../../../src/model/Shape.js";
import type { Command } from "../../../src/plugin/Command.js";
import type { PluginContext } from "../../../src/plugin/PluginContext.js";

/** 深度优先统计画布子树。复合图形只计容器，叶子按首次出现的 typeLabel 计数。 */
export function renderStats(roots: readonly Shape[]): string {
	const counts = new Map<string, number>();
	const order: string[] = [];
	let total = 0;
	let containers = 0;

	const visit = (shape: Shape): void => {
		if (shape.isComposite()) {
			containers += 1;
			for (const child of shape.getChildShapes()) {
				visit(child);
			}
			return;
		}
		total += 1;
		const type = shape.typeLabel();
		if (!counts.has(type)) {
			counts.set(type, 0);
			order.push(type);
		}
		counts.set(type, (counts.get(type) ?? 0) + 1);
	};

	for (const root of roots) {
		visit(root);
	}

	const summary = `(total ${total}, containers ${containers})`;
	if (order.length === 0) {
		return summary;
	}
	const parts = order.map((type) => `${type}: ${counts.get(type)}`);
	return `${parts.join("  ")}  ${summary}`;
}

export class StatsCommand implements Command {
	readonly name = "stats";
	readonly helpLine = "stats            — count shapes";
	readonly recordsUndo = false;

	execute(session: Parameters<Command["execute"]>[0]): string {
		if (!session.hasDocument) {
			return session.noDocumentMessage();
		}
		return renderStats(session.rootShapes());
	}
}

/** 代码装配和配置装配都调用这个类的 activate。 */
export class StatsPlugin {
	activate(ctx: PluginContext): void {
		ctx.registerCommand(new StatsCommand());
	}
}

export default new StatsPlugin();
