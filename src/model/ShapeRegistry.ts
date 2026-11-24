import type { Shape } from "./Shape.js";
import type {
	ShapeProvider,
	SvgAttributeReader,
} from "../plugin/ShapeProvider.js";

export type { SvgAttributeReader };

/** 已注册图形类型的查找表。创建逻辑在各个 ShapeProvider 里。 */
export class ShapeRegistry {
	private readonly providers = new Map<string, ShapeProvider>();

	register(provider: ShapeProvider): void {
		if (this.providers.has(provider.typeName)) {
			throw new Error(
				`error: duplicate registration: shapes/${provider.typeName}`,
			);
		}
		this.providers.set(provider.typeName, provider);
	}

	isKnownType(type: string): boolean {
		return this.providers.has(type);
	}

	unknownTypeMessage(type: string): string {
		return `error: unknown shape type: ${type} (is the plugin loaded?)`;
	}

	createFromCliTokens(
		type: string,
		shapeTokens: string[],
	): { shape?: Shape; error?: "invalid_arguments" } {
		const provider = this.providers.get(type);
		if (!provider) {
			return { error: "invalid_arguments" };
		}
		const created = provider.create(shapeTokens);
		if (!created.ok) {
			return { error: "invalid_arguments" };
		}
		return { shape: created.shape };
	}

	createFromSvgTag(
		tag: string,
		id: string,
		attrs: SvgAttributeReader,
	): Shape | null {
		if (tag === "g") {
			const kind = attrs.optionalString("data-kind");
			if (kind) {
				const claimed = this.providers.get(kind);
				if (claimed) {
					return claimed.createFromSvg(id, attrs);
				}
			}
		}
		const provider = this.providers.get(tag);
		if (!provider) {
			return null;
		}
		return provider.createFromSvg(id, attrs);
	}
}
