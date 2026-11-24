import type { Document } from "../model/Document.js";

/** tree / show 的渲染端口。实现留在 CLI，会话不依赖具体格式化器。 */
export interface DocumentRenderer {
	renderTree(document: Document, rootId?: string): string;
	renderShow(document: Document, shapeId: string): string;
}
