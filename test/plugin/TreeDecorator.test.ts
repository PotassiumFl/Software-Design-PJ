import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import { EditorSession } from "../../src/app/EditorSession.js";
import { AddToCommand } from "../../src/command/AddToCommand.js";
import { DeleteShapeCommand } from "../../src/command/DeleteShapeCommand.js";
import { GroupCommand } from "../../src/command/GroupCommand.js";
import { UngroupCommand } from "../../src/command/UngroupCommand.js";
import { CliDocumentRenderer } from "../../src/cli/CliDocumentRenderer.js";
import { TreeFormatter } from "../../src/cli/TreeFormatter.js";
import { Document } from "../../src/model/Document.js";
import { DocumentStore } from "../../src/model/DocumentStore.js";
import { GroupShape } from "../../src/model/GroupShape.js";
import { RectShape } from "../../src/model/RectShape.js";
import { Shape } from "../../src/model/Shape.js";
import { AttributeHandlerRegistry } from "../../src/plugin/AttributeHandlerRegistry.js";
import type { TreeDecorator, TreeLine } from "../../src/plugin/TreeDecorator.js";
import { TreeDecoratorRegistry } from "../../src/plugin/TreeDecoratorRegistry.js";

class LockedGroup extends Shape {
	private readonly children: Shape[] = [];

	typeLabel(): string {
		return "locked";
	}

	translate(): void {}

	scale(): void {}

	treeLabel(): string {
		return `locked#${this.id}`;
	}

	treeAttributes(): string {
		return "";
	}

	showAttributeLines(): string[] {
		return [];
	}

	movePositionLabel(): string {
		return "(0,0)";
	}

	serializeSvg(): string[] {
		return [];
	}

	trySetAttribute(_shapeId: string, attribute: string) {
		return { ok: false as const, error: `error: unknown attribute: ${attribute}` };
	}

	override isComposite(): boolean {
		return true;
	}

	override getChildShapes(): readonly Shape[] {
		return this.children;
	}

	override addChild(shape: Shape): void {
		this.children.push(shape);
	}

	override removeChild(shape: Shape): void {
		const index = this.children.indexOf(shape);
		if (index >= 0) {
			this.children.splice(index, 1);
		}
	}

	override insertChildAt(index: number, shape: Shape): void {
		this.children.splice(index, 0, shape);
	}

	override canUngroup(): boolean {
		return false;
	}

	override canDetachChild(): boolean {
		return false;
	}
}

function rectDocument(): Document {
	const doc = new Document(800, 600);
	doc.addRootShape(new RectShape("r1", 0, 0, 10, 10));
	return doc;
}

function decorate(line: TreeLine, text: string): TreeDecorator {
	return {
		name: text,
		labelFor(current) {
			if (text === "(box)" && current.kind === "canvas") {
				return "";
			}
			return text;
		},
	};
}

describe("TreeDecorator", () => {
	it("keeps the phase 1 tree when no decorator is registered", () => {
		const doc = rectDocument();
		const plain = TreeFormatter.render(doc);

		assert.equal(TreeFormatter.render(doc, undefined, []), plain);
		assert.equal(
			plain,
			["svg (800x600)", "└── rect#r1    x=0 y=0 w=10 h=10"].join("\n"),
		);
	});

	it("appends labels in registration order and skips empty ones", () => {
		const doc = rectDocument();
		const plain = TreeFormatter.render(doc);
		const registry = new TreeDecoratorRegistry();
		registry.register(decorate(undefined as never, ""));
		registry.register({
			name: "mark",
			labelFor(line) {
				return line.kind === "canvas" ? "*" : "M";
			},
		});
		registry.register(decorate(undefined as never, "(box)"));

		const decorated = TreeFormatter.render(doc, undefined, registry.list());
		assert.equal(
			decorated,
			plain
				.split("\n")
				.map((line, index) =>
					index === 0 ? `${line} *` : `${line} M (box)`,
				)
				.join("\n"),
		);
	});

	it("shows a registered label through the session tree", () => {
		const registry = new TreeDecoratorRegistry();
		let persisted = 0;
		registry.register({
			name: "mark",
			labelFor(line) {
				return line.kind === "canvas" ? "*" : "";
			},
			onPersisted() {
				persisted += 1;
			},
		});
		const session = new EditorSession(
			new CliDocumentRenderer(registry),
			new AttributeHandlerRegistry(),
			registry,
		);
		session.runInit();

		assert.equal(session.runTree(), "svg (800x600) *");

		return (async () => {
			const dir = await mkdtemp(path.join(os.tmpdir(), "svg-tree-"));
			try {
				session.runSave(path.join(dir, "a.svg"));
				assert.equal(persisted, 1);
			} finally {
				await rm(dir, { recursive: true, force: true });
			}
		})();
	});
});

describe("structure guards", () => {
	it("refuses to ungroup or detach a child of a locked composite", () => {
		const store = new DocumentStore();
		const doc = new Document(800, 600);
		const locked = new LockedGroup("box");
		locked.addChild(new RectShape("a", 0, 0, 1, 1));
		doc.addRootShape(locked);
		doc.addRootShape(new GroupShape("dest"));
		store.setDocument(doc);

		assert.equal(
			new UngroupCommand(store, "box").execute(),
			"error: cannot ungroup composite shape: box",
		);
		assert.equal(
			new DeleteShapeCommand(store, "a").execute(),
			"error: cannot detach child: a",
		);
		assert.equal(
			new AddToCommand(store, "dest", "a").execute(),
			"error: cannot detach child: a",
		);
		assert.equal(
			new GroupCommand(store, "gnew", "a").execute(),
			"error: cannot detach child: a",
		);

		assert.equal(doc.findById("box")?.getChildShapes().length, 1);
		assert.equal(doc.findById("a")?.id, "a");
		assert.equal(doc.findById("gnew"), undefined);
		assert.equal(doc.findParentContainer(doc.findById("a")!)?.id, "box");
	});

	it("still ungroups and deletes children of a builtin group", () => {
		const store = new DocumentStore();
		const doc = new Document(800, 600);
		const outer = new GroupShape("outer");
		const inner = new GroupShape("inner");
		inner.addChild(new RectShape("r", 0, 0, 1, 1));
		outer.addChild(inner);
		doc.addRootShape(outer);
		store.setDocument(doc);

		assert.equal(inner.canUngroup(), true);
		assert.equal(inner.canDetachChild(inner.getChildShapes()[0]!), true);
		assert.equal(
			new UngroupCommand(store, "inner").execute(),
			"g#inner ungrouped (1 shape promoted)",
		);
		assert.equal(doc.findById("inner"), undefined);
		assert.equal(doc.findParentContainer(doc.findById("r")!)?.id, "outer");
		assert.equal(new DeleteShapeCommand(store, "r").execute(), "rect#r deleted");
		assert.equal(doc.findById("r"), undefined);
	});
});
