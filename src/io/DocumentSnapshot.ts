import type { Document } from "../model/Document.js";
import type { DocumentStore } from "../model/DocumentStore.js";
import type { ShapeRegistry } from "../model/ShapeRegistry.js";
import { createDefaultShapeRegistry } from "../builtin/defaultRegistries.js";

import { SvgReader } from "./SvgReader.js";
import { SvgWriter } from "./SvgWriter.js";

/** 整份文档的结构快照。恢复时替换 DocumentStore 里的文档。 */
export class DocumentSnapshot {
	private constructor(private readonly svg: string) {}

	static capture(document: Document): DocumentSnapshot {
		return new DocumentSnapshot(SvgWriter.serialize(document));
	}

	restore(
		store: DocumentStore,
		registry: ShapeRegistry = createDefaultShapeRegistry(),
	): void {
		const result = SvgReader.parseSvg(this.svg, registry);
		if (!result.document) {
			throw new Error(result.error ?? "error: snapshot restore failed");
		}
		store.setDocument(result.document);
	}
}
