import type { TreeDecorator } from "./TreeDecorator.js";

/** 按注册顺序保存树标签。渲染时跳过空标签，其余用空格拼接。 */
export class TreeDecoratorRegistry {
	private readonly decorators: TreeDecorator[] = [];
	private readonly byName = new Map<string, TreeDecorator>();

	register(decorator: TreeDecorator): void {
		if (this.byName.has(decorator.name)) {
			throw new Error(
				`error: duplicate registration: decorators/${decorator.name}`,
			);
		}
		this.byName.set(decorator.name, decorator);
		this.decorators.push(decorator);
	}

	has(name: string): boolean {
		return this.byName.has(name);
	}

	list(): readonly TreeDecorator[] {
		return this.decorators;
	}
}
