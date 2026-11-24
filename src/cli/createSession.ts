import { EditorSession } from "../app/EditorSession.js";
import {
	createBuiltinRegistries,
	type HostRegistries,
} from "../host/assemble.js";

import { CliDocumentRenderer } from "./CliDocumentRenderer.js";

export function createEditorSession(
	registries: HostRegistries = createBuiltinRegistries(),
): EditorSession {
	return new EditorSession(
		new CliDocumentRenderer(registries.decorators),
		registries.attributes,
		registries.decorators,
		registries.shapes,
	);
}
