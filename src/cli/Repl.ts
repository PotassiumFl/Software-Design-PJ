import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import { CommandDispatcher } from "./CommandDispatcher.js";
import { CommandLineTokenizer } from "./CommandLineTokenizer.js";
import { createEditorSession } from "./createSession.js";
import { createDefaultCommandRegistry } from "../builtin/registerCommands.js";
import type { CommandRegistry } from "../plugin/CommandRegistry.js";

const BANNER = "svg-editor 0.1 — type 'help' for commands";

export class Repl {
	private readonly dispatcher: CommandDispatcher;

	constructor(
		session = createEditorSession(),
		commands: CommandRegistry = createDefaultCommandRegistry(),
	) {
		this.dispatcher = new CommandDispatcher(session, commands);
	}

	async run(): Promise<void> {
		console.log(BANNER);
		const rl = readline.createInterface({ input, output, terminal: true });

		try {
			while (true) {
				let line: string;
				try {
					line = await rl.question("svg> ");
				} catch {
					break;
				}

				const tokens = CommandLineTokenizer.tokenize(line);
				if (tokens.length === 0) {
					continue;
				}

				if (tokens[0] === "quit") {
					break;
				}

				try {
					const message = this.dispatcher.dispatch(tokens);
					if (message !== null) {
						console.log(message);
					}
				} catch (err) {
					const msg = err instanceof Error ? err.message : String(err);
					console.log(`error: ${msg}`);
				}
			}
		} finally {
			rl.close();
		}
	}
}
