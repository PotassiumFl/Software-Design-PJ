import { EditorSession } from "../app/EditorSession.js";
import {
	createDefaultAttributeRegistry,
	createDefaultTreeDecoratorRegistry,
} from "../host/assemble.js";

import { CliDocumentRenderer } from "./CliDocumentRenderer.js";

export function createEditorSession(): EditorSession {
	const treeDecorators = createDefaultTreeDecoratorRegistry();
	return new EditorSession(
		new CliDocumentRenderer(treeDecorators),
		createDefaultAttributeRegistry(),
		treeDecorators,
	);
}
