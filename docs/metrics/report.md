# 度量

标签 p2 尚未打上，本次对比 final 与当前 HEAD。打上 p2 后重新运行脚本即可。

- from: `final` (`aa2405c8271a3de88e5093d70b2fc98c91d5517a`)
- to: `HEAD` (`3c7df85462f07f29c617f1902bbe4365d6787467`)

行数是去掉注释和空行之后的代码行。圈复杂度按文件计算：该文件有代码时为 1 加决策点数，决策点为 `if`、`else if`、`for`、`while`、`case`、`catch`、`&&`、`||`、`??` 和三元 `?`。注释、字符串和可选链 `?.` 不计入。依赖包、构建产物、测试和文档不计入。

## CLI

| 类别 | 职责 | 文件数 | final 行数 | 当前行数 | 行数增量 | final 复杂度 | 当前复杂度 | 复杂度增量 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 内核 | 编辑器行为与扩展点。src/app、src/command、src/model、src/io、src/plugin、src/builtin、src/cli。 | 59 | 2894 | 3526 | +632 | 453 | 477 | +24 |
| 装配 | 组合根与插件加载。src/host 与 plugins.config.json。 | 4 | 0 | 441 | +441 | 0 | 86 | +86 |
| 插件 | 可选插件。plugins/ 下的源文件。没有插件包时这一类为 0。 | 10 | 0 | 371 | +371 | 0 | 62 | +62 |

## VSCode 扩展

这一节不计入上面的 CLI 增量。

| 类别 | 职责 | 文件数 | final 行数 | 当前行数 | 行数增量 | final 复杂度 | 当前复杂度 | 复杂度增量 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| VSCode | VSCode 扩展 vscode/svg-ext。单独列出，不计入 CLI 增量。 | 5 | 0 | 279 | +279 | 0 | 47 | +47 |

## 文件

| 路径 | 类别 | final 行数 | 当前行数 | 行数增量 | final 复杂度 | 当前复杂度 | 复杂度增量 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `plugins.config.json` | 装配 | 0 | 19 | +19 | 0 | 1 | +1 |
| `plugins/command-dir/package.json` | 插件 | 0 | 9 | +9 | 0 | 1 | +1 |
| `plugins/command-dir/src/DirPlugin.ts` | 插件 | 0 | 66 | +66 | 0 | 9 | +9 |
| `plugins/command-stats/package.json` | 插件 | 0 | 9 | +9 | 0 | 1 | +1 |
| `plugins/command-stats/src/StatsPlugin.ts` | 插件 | 0 | 51 | +51 | 0 | 8 | +8 |
| `plugins/shape-box/package.json` | 插件 | 0 | 10 | +10 | 0 | 1 | +1 |
| `plugins/shape-box/src/BoxPlugin.ts` | 插件 | 0 | 139 | +139 | 0 | 28 | +28 |
| `plugins/tree-box-label/package.json` | 插件 | 0 | 9 | +9 | 0 | 1 | +1 |
| `plugins/tree-box-label/src/BoxTypeLabelPlugin.ts` | 插件 | 0 | 18 | +18 | 0 | 3 | +3 |
| `plugins/tree-modified-star/package.json` | 插件 | 0 | 9 | +9 | 0 | 1 | +1 |
| `plugins/tree-modified-star/src/ModifiedStarPlugin.ts` | 插件 | 0 | 51 | +51 | 0 | 9 | +9 |
| `src/app/CommandHistory.ts` | 内核 | 34 | 47 | +13 | 4 | 5 | +1 |
| `src/app/DocumentRenderer.ts` | 内核 | 0 | 5 | +5 | 0 | 2 | +2 |
| `src/app/EditorSession.ts` | 内核 | 226 | 260 | +34 | 29 | 30 | +1 |
| `src/builtin/defaultRegistries.ts` | 内核 | 0 | 15 | +15 | 0 | 1 | +1 |
| `src/builtin/registerCommands.ts` | 内核 | 0 | 255 | +255 | 0 | 22 | +22 |
| `src/builtin/registerShapes.ts` | 内核 | 0 | 15 | +15 | 0 | 1 | +1 |
| `src/builtin/shapes/CircleShapeProvider.ts` | 内核 | 0 | 42 | +42 | 0 | 5 | +5 |
| `src/builtin/shapes/EllipseShapeProvider.ts` | 内核 | 0 | 45 | +45 | 0 | 6 | +6 |
| `src/builtin/shapes/GroupShapeProvider.ts` | 内核 | 0 | 20 | +20 | 0 | 2 | +2 |
| `src/builtin/shapes/LineShapeProvider.ts` | 内核 | 0 | 45 | +45 | 0 | 6 | +6 |
| `src/builtin/shapes/RectShapeProvider.ts` | 内核 | 0 | 45 | +45 | 0 | 6 | +6 |
| `src/builtin/shapes/TextShapeProvider.ts` | 内核 | 0 | 36 | +36 | 0 | 5 | +5 |
| `src/cli/Cli.ts` | 内核 | 5 | 10 | +5 | 3 | 4 | +1 |
| `src/cli/CliDocumentRenderer.ts` | 内核 | 0 | 20 | +20 | 0 | 2 | +2 |
| `src/cli/CommandDispatcher.ts` | 内核 | 125 | 29 | -96 | 42 | 6 | -36 |
| `src/cli/CommandLineTokenizer.ts` | 内核 | 41 | 41 | 0 | 14 | 14 | 0 |
| `src/cli/HelpText.ts` | 内核 | 24 | 6 | -18 | 1 | 1 | 0 |
| `src/cli/Repl.ts` | 内核 | 44 | 49 | +5 | 8 | 8 | 0 |
| `src/cli/ShowFormatter.ts` | 内核 | 17 | 17 | 0 | 3 | 3 | 0 |
| `src/cli/TreeFormatter.ts` | 内核 | 59 | 96 | +37 | 11 | 14 | +3 |
| `src/cli/createSession.ts` | 内核 | 0 | 16 | +16 | 0 | 1 | +1 |
| `src/command/AddToCommand.ts` | 内核 | 52 | 63 | +11 | 5 | 8 | +3 |
| `src/command/CommandMessages.ts` | 内核 | 5 | 5 | 0 | 1 | 1 | 0 |
| `src/command/CreateShapeCommand.ts` | 内核 | 109 | 109 | 0 | 21 | 21 | 0 |
| `src/command/DeleteShapeCommand.ts` | 内核 | 44 | 57 | +13 | 4 | 7 | +3 |
| `src/command/EditorCommand.ts` | 内核 | 3 | 3 | 0 | 1 | 1 | 0 |
| `src/command/GroupCommand.ts` | 内核 | 90 | 96 | +6 | 15 | 18 | +3 |
| `src/command/InitDocumentCommand.ts` | 内核 | 14 | 14 | 0 | 1 | 1 | 0 |
| `src/command/MoveShapeCommand.ts` | 内核 | 42 | 42 | 0 | 7 | 7 | 0 |
| `src/command/ResizeCanvasCommand.ts` | 内核 | 31 | 31 | 0 | 3 | 3 | 0 |
| `src/command/ScaleShapeCommand.ts` | 内核 | 48 | 48 | 0 | 7 | 7 | 0 |
| `src/command/SetAttributeCommand.ts` | 内核 | 48 | 85 | +37 | 6 | 12 | +6 |
| `src/command/UndoableCommand.ts` | 内核 | 5 | 5 | 0 | 1 | 1 | 0 |
| `src/command/UngroupCommand.ts` | 内核 | 61 | 61 | 0 | 7 | 7 | 0 |
| `src/command/ZOrderCommand.ts` | 内核 | 39 | 39 | 0 | 4 | 4 | 0 |
| `src/host/assemble.ts` | 装配 | 0 | 29 | +29 | 0 | 1 | +1 |
| `src/host/bootstrap.ts` | 装配 | 0 | 51 | +51 | 0 | 7 | +7 |
| `src/host/loadPlugins.ts` | 装配 | 0 | 342 | +342 | 0 | 77 | +77 |
| `src/io/DocumentSnapshot.ts` | 内核 | 0 | 22 | +22 | 0 | 3 | +3 |
| `src/io/SvgReader.ts` | 内核 | 181 | 203 | +22 | 25 | 25 | 0 |
| `src/io/SvgWriter.ts` | 内核 | 18 | 18 | 0 | 2 | 2 | 0 |
| `src/io/svgSnippetParser.ts` | 内核 | 139 | 139 | 0 | 29 | 29 | 0 |
| `src/model/CircleShape.ts` | 内核 | 120 | 120 | 0 | 12 | 12 | 0 |
| `src/model/Document.ts` | 内核 | 266 | 294 | +28 | 46 | 52 | +6 |
| `src/model/DocumentStore.ts` | 内核 | 16 | 16 | 0 | 2 | 2 | 0 |
| `src/model/EllipseShape.ts` | 内核 | 135 | 135 | 0 | 14 | 14 | 0 |
| `src/model/GroupShape.ts` | 内核 | 68 | 68 | 0 | 5 | 5 | 0 |
| `src/model/LineShape.ts` | 内核 | 137 | 137 | 0 | 14 | 14 | 0 |
| `src/model/PresentationStyle.ts` | 内核 | 108 | 108 | 0 | 28 | 28 | 0 |
| `src/model/RectShape.ts` | 内核 | 135 | 135 | 0 | 14 | 14 | 0 |
| `src/model/Shape.ts` | 内核 | 37 | 44 | +7 | 1 | 1 | 0 |
| `src/model/ShapeRegistry.ts` | 内核 | 234 | 57 | -177 | 51 | 10 | -41 |
| `src/model/TextShape.ts` | 内核 | 126 | 126 | 0 | 11 | 11 | 0 |
| `src/plugin/AttributeHandler.ts` | 内核 | 0 | 18 | +18 | 0 | 1 | +1 |
| `src/plugin/AttributeHandlerRegistry.ts` | 内核 | 0 | 21 | +21 | 0 | 2 | +2 |
| `src/plugin/Command.ts` | 内核 | 0 | 7 | +7 | 0 | 1 | +1 |
| `src/plugin/CommandRegistry.ts` | 内核 | 0 | 23 | +23 | 0 | 2 | +2 |
| `src/plugin/DirectoryListing.ts` | 内核 | 0 | 8 | +8 | 0 | 1 | +1 |
| `src/plugin/PluginContext.ts` | 内核 | 0 | 10 | +10 | 0 | 1 | +1 |
| `src/plugin/ShapeProvider.ts` | 内核 | 8 | 15 | +7 | 1 | 1 | 0 |
| `src/plugin/TreeDecorator.ts` | 内核 | 0 | 10 | +10 | 0 | 2 | +2 |
| `src/plugin/TreeDecoratorRegistry.ts` | 内核 | 0 | 20 | +20 | 0 | 2 | +2 |
| `vscode/svg-ext/package.json` | VSCode | 0 | 18 | +18 | 0 | 1 | +1 |
| `vscode/svg-ext/src/extension.ts` | VSCode | 0 | 65 | +65 | 0 | 5 | +5 |
| `vscode/svg-ext/src/svgFileBadge.ts` | VSCode | 0 | 14 | +14 | 0 | 5 | +5 |
| `vscode/svg-ext/src/svgOutline.ts` | VSCode | 0 | 166 | +166 | 0 | 35 | +35 |
| `vscode/svg-ext/tsconfig.json` | VSCode | 0 | 16 | +16 | 0 | 1 | +1 |
