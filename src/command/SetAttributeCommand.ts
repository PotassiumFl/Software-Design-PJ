import { DocumentSnapshot } from "../io/DocumentSnapshot.js";
import { DocumentStore } from "../model/DocumentStore.js";
import type { ShapeRegistry } from "../model/ShapeRegistry.js";
import { createDefaultShapeRegistry } from "../builtin/defaultRegistries.js";
import type { Shape } from "../model/Shape.js";
import type { AttributeHandler } from "../plugin/AttributeHandler.js";
import { AttributeHandlerRegistry } from "../plugin/AttributeHandlerRegistry.js";

import type { UndoableCommand } from "./UndoableCommand.js";

export class SetAttributeCommand implements UndoableCommand {
	private previousValue: string | undefined;
	private snapshot: DocumentSnapshot | null = null;
	private handlerUndoMessage: string | null = null;

	constructor(
		private readonly store: DocumentStore,
		private readonly shapeId: string,
		private readonly attribute: string,
		private readonly value: string,
		private readonly handlers: AttributeHandlerRegistry = new AttributeHandlerRegistry(),
		private readonly shapeRegistry: ShapeRegistry = createDefaultShapeRegistry(),
	) {}

	execute(): string {
		const shape = this.store.getDocument().findById(this.shapeId);
		if (!shape) {
			return `error: no such shape: ${this.shapeId}`;
		}

		const matches = this.handlers.matching(shape, this.attribute);
		if (matches.length > 1) {
			return `error: ambiguous attribute handler: ${this.attribute}`;
		}
		const handler = matches[0];
		if (handler) {
			return this.applyHandler(shape, handler);
		}

		const result = shape.trySetAttribute(
			this.shapeId,
			this.attribute,
			this.value,
		);
		if (!result.ok) {
			return result.error;
		}
		this.previousValue = result.previousValue;
		return result.message;
	}

	undo(): string {
		if (this.snapshot && this.handlerUndoMessage !== null) {
			this.snapshot.restore(this.store, this.shapeRegistry);
			return this.handlerUndoMessage;
		}

		if (this.previousValue === undefined) {
			return "error: nothing to undo";
		}

		const shape = this.store.getDocument().findById(this.shapeId);
		if (!shape) {
			return `error: no such shape: ${this.shapeId}`;
		}

		const result = shape.trySetAttribute(
			this.shapeId,
			this.attribute,
			this.previousValue,
		);
		if (!result.ok) {
			return result.error;
		}
		return result.message;
	}

	redo(): string {
		return this.execute();
	}

	private applyHandler(shape: Shape, handler: AttributeHandler): string {
		const snapshot = DocumentSnapshot.capture(this.store.getDocument());
		try {
			const result = handler.apply(shape, this.attribute, this.value, {
				findShape: (id) => this.store.getDocument().findById(id),
			});
			this.snapshot = snapshot;
			this.handlerUndoMessage = result.undoMessage;
			return result.message;
		} catch (err) {
			snapshot.restore(this.store, this.shapeRegistry);
			const reason = err instanceof Error ? err.message : String(err);
			return `error: attribute handler failed: ${reason}`;
		}
	}
}
