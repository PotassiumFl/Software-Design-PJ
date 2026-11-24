import { Document } from "../model/Document.js";
import type { Shape } from "../model/Shape.js";
import type { TreeDecorator, TreeLine } from "../plugin/TreeDecorator.js";

export class TreeFormatter {
	static render(
		document: Document,
		rootId?: string,
		decorators: readonly TreeDecorator[] = [],
	): string {
		if (rootId !== undefined) {
			const shape = document.findById(rootId);
			if (!shape) {
				return `error: no such shape: ${rootId}`;
			}
			const lines = [
				TreeFormatter.formatRootLine(document, shape, decorators),
			];
			if (shape.isComposite()) {
				lines.push(
					...TreeFormatter.renderSiblingTrees(
						document,
						shape.getChildShapes(),
						"",
						decorators,
					),
				);
			}
			return lines.join("\n");
		}

		const lines: string[] = [
			`svg (${document.width}x${document.height})${TreeFormatter.suffix(document, decorators)}`,
		];
		const roots = document.getRootShapes();
		lines.push(
			...TreeFormatter.renderSiblingTrees(document, roots, "", decorators),
		);
		return lines.join("\n");
	}

	private static renderSiblingTrees(
		document: Document,
		shapes: readonly Shape[],
		prefix: string,
		decorators: readonly TreeDecorator[],
	): string[] {
		const labels = shapes.map((shape) => shape.treeLabel());
		const width = Math.max(...labels.map((label) => label.length), 0);
		const lines: string[] = [];

		for (let i = 0; i < shapes.length; i++) {
			const shape = shapes[i]!;
			const isLast = i === shapes.length - 1;
			const connector = isLast ? "└── " : "├── ";
			const attrs = shape.treeAttributes();
			const label = labels[i]!;
			const gap = Math.max(4, width - label.length + 1);
			const spacer = attrs ? " ".repeat(gap) : "";
			lines.push(
				`${prefix}${connector}${label}${spacer}${attrs}${TreeFormatter.suffix(document, decorators, shape)}`,
			);

			if (shape.isComposite()) {
				const childPrefix = prefix + (isLast ? "    " : "│   ");
				lines.push(
					...TreeFormatter.renderSiblingTrees(
						document,
						shape.getChildShapes(),
						childPrefix,
						decorators,
					),
				);
			}
		}

		return lines;
	}

	private static formatRootLine(
		document: Document,
		shape: Shape,
		decorators: readonly TreeDecorator[],
	): string {
		const label = shape.treeLabel();
		const attrs = shape.treeAttributes();
		const body = attrs ? `${label}  ${attrs}` : label;
		return `${body}${TreeFormatter.suffix(document, decorators, shape)}`;
	}

	private static suffix(
		document: Document,
		decorators: readonly TreeDecorator[],
		shape?: Shape,
	): string {
		const line: TreeLine = shape
			? { kind: "shape", document, shape }
			: { kind: "canvas", document };
		const labels = decorators
			.map((decorator) => decorator.labelFor(line))
			.filter((label) => label.length > 0);
		return labels.length === 0 ? "" : ` ${labels.join(" ")}`;
	}
}
