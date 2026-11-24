import * as vscode from "vscode";

import { badgeForSvgFile } from "./svgFileBadge.js";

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
	);
	changes.fire(undefined);
}

export function deactivate(): void {}
