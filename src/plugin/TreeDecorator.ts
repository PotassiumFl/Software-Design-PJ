import type { Document } from "../model/Document.js";
import type { Shape } from "../model/Shape.js";

/** tree 的一行。画布首行没有对应图形。 */
export type TreeLine =
	| { readonly kind: "canvas"; readonly document: Document }
	| { readonly kind: "shape"; readonly document: Document; readonly shape: Shape };

/**
 * 结构树行尾标签。labelFor 返回不含前导空格的文字，空字符串表示这一行不加。
 * 状态放在实例字段里。成功 read / save 后会话调用 onPersisted。
 */
export interface TreeDecorator {
	readonly name: string;
	labelFor(line: TreeLine): string;
	onPersisted?(document: Document): void;
}
