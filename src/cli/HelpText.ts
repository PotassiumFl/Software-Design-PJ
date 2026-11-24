import { createDefaultCommandRegistry } from "../builtin/registerCommands.js";

/** 第一阶段帮助文本。内容来自已注册命令的 helpLine。 */
export class HelpText {
	static render(): string {
		return createDefaultCommandRegistry().helpText();
	}
}
