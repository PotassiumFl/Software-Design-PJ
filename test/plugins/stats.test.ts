import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CommandDispatcher } from "../../src/cli/CommandDispatcher.js";
import { createEditorSession } from "../../src/cli/createSession.js";
import { createDefaultCommandRegistry } from "../../src/builtin/registerCommands.js";
import { createBuiltinRegistries } from "../../src/host/assemble.js";
import { CircleShape } from "../../src/model/CircleShape.js";
import { GroupShape } from "../../src/model/GroupShape.js";
import { RectShape } from "../../src/model/RectShape.js";
import { Shape } from "../../src/model/Shape.js";
import { TextShape } from "../../src/model/TextShape.js";
import {
	StatsPlugin,
	renderStats,
} from "../../plugins/command-stats/src/StatsPlugin.js";

class CompositeStub extends Shape {
	constructor(
		id: string,
		private readonly children: Shape[],
	) {
		super(id);
	}

	typeLabel(): string {
		return "box";
	}

	translate(): void {}

	scale(): void {}

	treeLabel(): string {
		return `box#${this.id}`;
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
		return {
			ok: false as const,
			error: `error: unknown attribute: ${attribute}`,
		};
	}

	override isComposite(): boolean {
		return true;
	}

	override getChildShapes(): readonly Shape[] {
		return this.children;
	}
}

describe("stats", () => {
	it("counts leaves in first-seen order and treats composites as containers", () => {
		const inner = new GroupShape("inner");
		inner.addChild(new TextShape("t", 0, 0, "hi"));
		const outer = new GroupShape("outer");
		outer.addChild(new RectShape("r1", 0, 0, 1, 1));
		outer.addChild(inner);
		outer.addChild(new RectShape("r2", 1, 1, 1, 1));

		assert.equal(
			renderStats([
				new CircleShape("c", 0, 0, 1),
				outer,
				new CompositeStub("n1", [new RectShape("r3", 2, 2, 1, 1)]),
			]),
			"circle: 1  rect: 3  text: 1  (total 5, containers 3)",
		);
	});

	it("reports an empty document without listing types", () => {
		assert.equal(renderStats([]), "(total 0, containers 0)");
		const empty = new GroupShape("g");
		assert.equal(renderStats([empty]), "(total 0, containers 1)");
	});

	it("stays unknown until the plugin is activated", () => {
		const session = createEditorSession();
		assert.equal(
			new CommandDispatcher(session, createDefaultCommandRegistry()).dispatch([
				"stats",
			]),
			"error: unknown command: stats",
		);
	});

	it("is registered by code assembly, ignores undo, and does not change the document", () => {
		const registries = createBuiltinRegistries();
		const stats = registries.commands.find("stats");
		assert.equal(stats?.recordsUndo, false);
		assert.equal(stats?.helpLine, "stats            — count shapes");
		assert.match(
			registries.commands.helpText(),
			/quit\s+— exit\nstats\s+— count shapes$/,
		);

		const session = createEditorSession(registries);
		const dispatcher = new CommandDispatcher(session, registries.commands);
		assert.equal(
			dispatcher.dispatch(["stats"]),
			"error: no document. use 'init' or 'read' first",
		);

		dispatcher.dispatch(["init"]);
		assert.equal(dispatcher.dispatch(["stats"]), "(total 0, containers 0)");
		dispatcher.dispatch(["create", "rect", "a", "0", "0", "10", "10"]);
		dispatcher.dispatch(["create", "circle", "c", "1", "1", "2"]);
		const before = dispatcher.dispatch(["tree"]);
		assert.equal(
			dispatcher.dispatch(["stats"]),
			"rect: 1  circle: 1  (total 2, containers 0)",
		);
		assert.equal(dispatcher.dispatch(["tree"]), before);
		assert.equal(dispatcher.dispatch(["undo"]), "circle#c removed");
		assert.equal(dispatcher.dispatch(["stats"]), "rect: 1  (total 1, containers 0)");
	});

	it("registers one stats command through the plugin class", () => {
		const registries = createBuiltinRegistries();
		const before = registries.commands.helpText();
		assert.throws(
			() => new StatsPlugin().activate(contextThatRegisters(registries)),
			/duplicate registration: commands\/stats/,
		);
		assert.equal(registries.commands.helpText(), before);
	});
});

function contextThatRegisters(
	registries: ReturnType<typeof createBuiltinRegistries>,
) {
	return {
		registerShape(provider: { typeName: string }): void {
			registries.shapes.register(provider as never);
		},
		registerCommand(command: { name: string }): void {
			registries.commands.register(command as never);
		},
		registerAttribute(handler: { name: string }): void {
			registries.attributes.register(handler as never);
		},
		registerDecorator(decorator: { name: string }): void {
			registries.decorators.register(decorator as never);
		},
	};
}
