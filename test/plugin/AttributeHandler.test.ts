import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CommandHistory } from "../../src/app/CommandHistory.js";
import { EditorSession } from "../../src/app/EditorSession.js";
import { SetAttributeCommand } from "../../src/command/SetAttributeCommand.js";
import { Document } from "../../src/model/Document.js";
import { DocumentStore } from "../../src/model/DocumentStore.js";
import { GroupShape } from "../../src/model/GroupShape.js";
import { RectShape } from "../../src/model/RectShape.js";
import type { AttributeHandler } from "../../src/plugin/AttributeHandler.js";
import { AttributeHandlerRegistry } from "../../src/plugin/AttributeHandlerRegistry.js";

function rectStore(): DocumentStore {
	const store = new DocumentStore();
	const doc = new Document(800, 600);
	doc.addRootShape(new RectShape("r1", 0, 0, 10, 10));
	store.setDocument(doc);
	return store;
}

function groupedRects(): DocumentStore {
	const store = new DocumentStore();
	const doc = new Document(800, 600);
	const group = new GroupShape("g1");
	group.addChild(new RectShape("a", 0, 0, 10, 10));
	group.addChild(new RectShape("b", 20, 0, 10, 10));
	doc.addRootShape(group);
	store.setDocument(doc);
	return store;
}

function fillOf(store: DocumentStore, id: string): string | undefined {
	return (store.getDocument().findById(id) as RectShape).fill;
}

const alwaysFill: AttributeHandler = {
	name: "always-fill",
	handles(_shape, attr) {
		return attr === "fill";
	},
	apply() {
		return { message: "should-not-run", undoMessage: "should-not-undo" };
	},
};

describe("AttributeHandler", () => {
	it("updates a rect fill when no handler claims it", () => {
		const store = rectStore();
		const command = new SetAttributeCommand(
			store,
			"r1",
			"fill",
			"red",
			new AttributeHandlerRegistry(),
		);

		assert.equal(command.execute(), "rect#r1 updated: fill=red");
		assert.equal(fillOf(store, "r1"), "red");
		assert.equal(command.undo(), "rect#r1 updated: fill=");
		assert.equal(fillOf(store, "r1"), undefined);
	});

	it("rejects two handlers for the same attribute without changing the document", () => {
		const store = rectStore();
		const registry = new AttributeHandlerRegistry();
		registry.register(alwaysFill);
		registry.register({ ...alwaysFill, name: "also-fill" });
		const command = new SetAttributeCommand(
			store,
			"r1",
			"fill",
			"blue",
			registry,
		);

		assert.equal(
			command.execute(),
			"error: ambiguous attribute handler: fill",
		);
		assert.equal(fillOf(store, "r1"), undefined);
	});

	it("rolls back a handler that throws and leaves the undo stack unchanged", () => {
		const store = groupedRects();
		const history = new CommandHistory();
		assert.equal(
			history.execute(new SetAttributeCommand(store, "b", "x", "5")),
			"rect#b updated: x=5",
		);

		const registry = new AttributeHandlerRegistry();
		const partial: AttributeHandler = {
			name: "partial-fill",
			handles(shape, attr) {
				return shape.id === "g1" && attr === "fill";
			},
			apply(_shape, _attr, _value, ctx) {
				const child = ctx.findShape("a");
				if (!child) {
					throw new Error("missing child");
				}
				child.trySetAttribute("a", "fill", "red");
				throw new Error("partial");
			},
		};
		registry.register(partial);

		assert.equal(
			history.execute(
				new SetAttributeCommand(store, "g1", "fill", "red", registry),
			),
			"error: attribute handler failed: partial",
		);
		assert.equal(fillOf(store, "a"), undefined);
		assert.equal((store.getDocument().findById("b") as RectShape).x, 5);

		assert.equal(history.undo(), "rect#b updated: x=20");
		assert.equal((store.getDocument().findById("b") as RectShape).x, 20);
		assert.equal(history.undo(), "error: nothing to undo");
	});

	it("restores every child changed by one handler with a single undo", () => {
		const store = groupedRects();
		const registry = new AttributeHandlerRegistry();
		const both: AttributeHandler = {
			name: "both-fills",
			handles(shape, attr) {
				return shape.id === "g1" && attr === "fill";
			},
			apply(_shape, _attr, value, ctx) {
				for (const id of ["a", "b"]) {
					const child = ctx.findShape(id);
					if (!child) {
						throw new Error(`missing ${id}`);
					}
					const result = child.trySetAttribute(id, "fill", value);
					if (!result.ok) {
						throw new Error(result.error);
					}
				}
				return {
					message: "g#g1 fill propagated",
					undoMessage: "g#g1 fill restored",
				};
			},
		};
		registry.register(both);
		const history = new CommandHistory();
		const command = new SetAttributeCommand(
			store,
			"g1",
			"fill",
			"red",
			registry,
		);

		assert.equal(history.execute(command), "g#g1 fill propagated");
		assert.equal(fillOf(store, "a"), "red");
		assert.equal(fillOf(store, "b"), "red");

		assert.equal(history.undo(), "g#g1 fill restored");
		assert.equal(fillOf(store, "a"), undefined);
		assert.equal(fillOf(store, "b"), undefined);

		assert.equal(history.redo(), "g#g1 fill propagated");
		assert.equal(fillOf(store, "a"), "red");
		assert.equal(fillOf(store, "b"), "red");
	});

	it("uses the session registry for set", () => {
		const registry = new AttributeHandlerRegistry();
		registry.register({
			name: "rect-label",
			handles(shape, attr) {
				return shape.typeLabel() === "rect" && attr === "label";
			},
			apply(shape, _attr, value) {
				return {
					message: `rect#${shape.id} label updated: "${value}"`,
					undoMessage: `rect#${shape.id} label restored`,
				};
			},
		});
		const session = new EditorSession(
			{ renderTree: () => "", renderShow: () => "" },
			registry,
		);
		session.runInit();
		session.runCreate(["rect", "r1", "0", "0", "10", "10"]);

		assert.equal(
			session.runSet("r1", "label", "start"),
			'rect#r1 label updated: "start"',
		);
		assert.equal(
			session.runSet("r1", "label", "nope"),
			'rect#r1 label updated: "nope"',
		);
	});
});
