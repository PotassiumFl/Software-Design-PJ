export function badgeForSvgFile(entry: {
	path: string;
	isDirectory: boolean;
}): "[]" | undefined {
	if (entry.isDirectory) {
		return undefined;
	}
	const name = entry.path.replaceAll("\\", "/").split("/").pop() ?? "";
	const dot = name.lastIndexOf(".");
	if (dot <= 0 || name.slice(dot).toLowerCase() !== ".svg") {
		return undefined;
	}
	return "[]";
}
