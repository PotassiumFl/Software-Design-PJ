import type { Command } from "./Command.js";

/** 按注册顺序保存命令。help 只拼接非空的 helpLine。 */
export class CommandRegistry {
	private readonly commands: Command[] = [];
	private readonly byName = new Map<string, Command>();

	register(command: Command): void {
		if (this.byName.has(command.name)) {
			throw new Error(
				`error: duplicate registration: commands/${command.name}`,
			);
		}
		this.byName.set(command.name, command);
		this.commands.push(command);
	}

	find(name: string): Command | undefined {
		return this.byName.get(name);
	}

	helpText(): string {
		return this.commands
			.map((command) => command.helpLine)
			.filter((line) => line.length > 0)
			.join("\n");
	}
}
