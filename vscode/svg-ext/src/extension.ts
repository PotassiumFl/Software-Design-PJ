import * as vscode from "vscode";

import { badgeForSvgFile } from "./svgFileBadge.js";
import { parseSvgOutline, type SvgOutlineNode } from "./svgOutline.js";

export function activate(context: vscode.ExtensionContext): void {
	const changes = new vscode.EventEmitter<
		vscode.Uri | vscode.Uri[] | undefined
	>();
	const provider: vscode.FileDecorationProvider = {
		onDidChangeFileDecorations: changes.event,
		async provideFileDecoration(uri) {
			let isDirectory = false;
			try {
				const stat = await vscode.workspace.fs.stat(uri);
				isDirectory =
					(stat.type & vscode.FileType.Directory) !== 0;
			} catch {
				isDirectory = false;
			}

			const badge = badgeForSvgFile({
				path: uri.fsPath,
				isDirectory,
			});
			if (!badge) {
				return undefined;
			}
			return new vscode.FileDecoration(badge, "SVG");
		},
	};

	context.subscriptions.push(
		changes,
		vscode.window.registerFileDecorationProvider(provider),
		vscode.languages.registerDocumentSymbolProvider(
			[{ pattern: "**/*.svg" }, { pattern: "**/*.SVG" }],
			{
				provideDocumentSymbols(document) {
					try {
						return parseSvgOutline(document.getText()).map(
							toDocumentSymbol,
						);
					} catch {
						return [];
					}
				},
			},
		),
	);
	changes.fire(undefined);
}

function toDocumentSymbol(node: SvgOutlineNode): vscode.DocumentSymbol {
	const start = new vscode.Position(node.start.line, node.start.character);
	const end = new vscode.Position(node.end.line, node.end.character);
	const range = new vscode.Range(start, end);
	const symbol = new vscode.DocumentSymbol(
		node.name,
		"",
		node.children.length > 0
			? vscode.SymbolKind.Namespace
			: vscode.SymbolKind.Field,
		range,
		new vscode.Range(start, start),
	);
	symbol.children = node.children.map(toDocumentSymbol);
	return symbol;
}

export function deactivate(): void {}
