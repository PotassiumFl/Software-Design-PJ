import { EditorSession } from "../app/EditorSession.js";

import { CliDocumentRenderer } from "./CliDocumentRenderer.js";

export function createEditorSession(): EditorSession {
	return new EditorSession(new CliDocumentRenderer());
}
