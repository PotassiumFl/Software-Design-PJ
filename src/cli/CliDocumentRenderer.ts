import type { DocumentRenderer } from "../app/DocumentRenderer.js";
import type { Document } from "../model/Document.js";

import { ShowFormatter } from "./ShowFormatter.js";
import { TreeFormatter } from "./TreeFormatter.js";

export class CliDocumentRenderer implements DocumentRenderer {
	renderTree(document: Document, rootId?: string): string {
		return TreeFormatter.render(document, rootId);
	}

	renderShow(document: Document, shapeId: string): string {
		return ShowFormatter.render(document, shapeId);
	}
}
