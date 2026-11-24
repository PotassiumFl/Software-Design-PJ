import { execFileSync, spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extensionPath = path.join(root, "vscode", "svg-ext");
const tsc = path.join(root, "node_modules", "typescript", "lib", "tsc.js");

execFileSync(process.execPath, [tsc, "-p", extensionPath], {
	cwd: root,
	stdio: "inherit",
});

const child = spawn(
	`cursor --extensionDevelopmentPath "${extensionPath}" "${root}"`,
	{
		cwd: root,
		detached: true,
		stdio: "ignore",
		shell: true,
	},
);
child.unref();

console.log(extensionPath);
