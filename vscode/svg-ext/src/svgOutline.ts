export interface SvgOutlinePosition {
	line: number;
	character: number;
}

export interface SvgOutlineNode {
	name: string;
	start: SvgOutlinePosition;
	end: SvgOutlinePosition;
	children: SvgOutlineNode[];
}

interface OpenNode {
	tag: string;
	name: string;
	start: SvgOutlinePosition;
	end: SvgOutlinePosition;
	children: SvgOutlineNode[];
}

export function parseSvgOutline(text: string): SvgOutlineNode[] {
	try {
		return parseOutline(text);
	} catch {
		return [];
	}
}

function parseOutline(text: string): SvgOutlineNode[] {
	let index = 0;
	let line = 0;
	let character = 0;
	const stack: OpenNode[] = [];
	const roots: SvgOutlineNode[] = [];

	const position = (): SvgOutlinePosition => ({ line, character });

	const advance = (count: number) => {
		for (let offset = 0; offset < count; offset++) {
			if (text[index + offset] === "\n") {
				line++;
				character = 0;
			} else {
				character++;
			}
		}
		index += count;
	};

	while (index < text.length) {
		if (text[index] !== "<") {
			advance(1);
			continue;
		}

		if (text.startsWith("<!--", index)) {
			const close = text.indexOf("-->", index + 4);
			if (close < 0) {
				return [];
			}
			advance(close + 3 - index);
			continue;
		}

		if (text.startsWith("<![CDATA[", index)) {
			const close = text.indexOf("]]>", index + 9);
			if (close < 0) {
				return [];
			}
			advance(close + 3 - index);
			continue;
		}

		if (text.startsWith("<?", index) || text.startsWith("<!", index)) {
			const close = text.indexOf(">", index + 2);
			if (close < 0) {
				return [];
			}
			advance(close + 1 - index);
			continue;
		}

		if (text.startsWith("</", index)) {
			const close = findTagEnd(text, index);
			if (close < 0 || stack.length === 0) {
				return [];
			}
			const tag = text.slice(index + 2, close).trim().split(/\s+/)[0] ?? "";
			const open = stack[stack.length - 1]!;
			if (open.tag !== tag) {
				return [];
			}
			stack.pop();
			advance(close + 1 - index);
			const node = finish(open, position());
			const parent = stack[stack.length - 1];
			if (parent) {
				parent.children.push(node);
			} else {
				roots.push(node);
			}
			continue;
		}

		const start = position();
		const close = findTagEnd(text, index);
		if (close < 0) {
			return [];
		}
		const raw = text.slice(index + 1, close);
		const selfClosing = /\/\s*$/.test(raw);
		const body = selfClosing ? raw.replace(/\/\s*$/, "") : raw;
		const tag = body.trim().split(/\s+/)[0] ?? "";
		if (!tag) {
			return [];
		}
		const id = readId(body);
		const open: OpenNode = {
			tag,
			name: id ? `${tag}#${id}` : tag,
			start,
			end: start,
			children: [],
		};
		advance(close + 1 - index);
		if (selfClosing) {
			const node = finish(open, position());
			const parent = stack[stack.length - 1];
			if (parent) {
				parent.children.push(node);
			} else {
				roots.push(node);
			}
		} else {
			stack.push(open);
		}
	}

	if (stack.length > 0) {
		return [];
	}
	return roots;
}

function finish(open: OpenNode, end: SvgOutlinePosition): SvgOutlineNode {
	return {
		name: open.name,
		start: open.start,
		end,
		children: open.children,
	};
}

function findTagEnd(text: string, start: number): number {
	let quote: '"' | "'" | null = null;
	for (let cursor = start + 1; cursor < text.length; cursor++) {
		const char = text[cursor];
		if (quote) {
			if (char === quote) {
				quote = null;
			}
			continue;
		}
		if (char === '"' || char === "'") {
			quote = char;
			continue;
		}
		if (char === ">") {
			return cursor;
		}
	}
	return -1;
}

function readId(body: string): string | undefined {
	const match = body.match(/(?:^|\s)id\s*=\s*(?:"([^"]*)"|'([^']*)')/);
	const id = match?.[1] ?? match?.[2];
	if (!id) {
		return undefined;
	}
	return id;
}
