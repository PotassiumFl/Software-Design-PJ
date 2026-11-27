# SVG 编辑器（CLI）

## 架构方案

### 模块划分


| 目录            | 职责                                                    |
| ------------- | ----------------------------------------------------- |
| `src/cli`     | 进程入口、REPL、命令行分词，以及 `tree` / `show` 的文本格式。命令按注册表分发 |
| `src/app`     | 编辑会话：当前文档、撤销栈、文档类命令之后的撤销锁。`tree` / `show` 通过注入的渲染端口输出 |
| `src/command` | 一条用户命令一个类。编辑命令实现 `UndoableCommand`                    |
| `src/model`   | 画布、图形层次、按 id 索引。图形自己负责平移、缩放、属性、树文案和 SVG 片段       |
| `src/io`      | 把 SVG 文本读成 `Document`，以及把 `Document` 写成 SVG 文件        |
| `src/plugin`  | 四个扩展点的接口和注册表                                           |
| `src/builtin` | 六种内置图形和第一阶段命令，由装配代码注册                                  |
| `src/host`    | 组合根和插件加载器。`assemble.ts` 只注册内置能力。可选插件由 `plugins.config.json` 加载，代码装配调用同一个 `activateChecked` |


```plantuml
@startuml
title 重构前
package cli {
  [Repl]
  [CommandDispatcher]
  [TreeFormatter]
  [ShowFormatter]
}
package app {
  [EditorSession]
  [CommandHistory]
}
package command {
  [UndoableCommand]
}
package model {
  [Document]
  [Shape]
  [ShapeRegistry]
}
package io {
  [SvgReader]
  [SvgWriter]
}
package plugin {
  [ShapeProvider]
}

Repl --> CommandDispatcher
CommandDispatcher --> EditorSession
EditorSession --> CommandHistory
EditorSession --> UndoableCommand
EditorSession --> Document
EditorSession --> ShapeRegistry
EditorSession --> SvgReader
EditorSession --> SvgWriter
CommandHistory --> UndoableCommand
UndoableCommand --> Document
SvgReader --> ShapeRegistry
SvgReader --> Document
SvgWriter --> Document
ShapeRegistry --> Shape
ShapeProvider --> Shape
EditorSession ..> TreeFormatter : 待处理
EditorSession ..> ShowFormatter : 待处理
TreeFormatter --> Document
ShowFormatter --> Document
@enduml
```

这张图是第一阶段的依赖。当时 `EditorSession` 直接引用 `TreeFormatter` 和 `ShowFormatter`，图中用虚线标出。

```plantuml
@startuml
title 重构后
package host {
  [assemble]
  [loadPlugins]
}
package cli {
  [Repl]
  [CommandDispatcher]
  [CliDocumentRenderer]
}
package app {
  [EditorSession]
  [DocumentRenderer]
}
package plugin {
  [ShapeProvider]
  [Command]
  [AttributeHandler]
  [TreeDecorator]
  [DirectoryListing]
}
package plugins {
  [stats]
  [dir]
  [box]
  [modified-star]
  [box-label]
}
package model {
  [Document]
  [Shape]
}
package io {
  [SvgWriter]
}

loadPlugins --> stats
loadPlugins --> dir
loadPlugins --> box
loadPlugins --> "modified-star"
loadPlugins --> "box-label"
Repl --> CommandDispatcher
CommandDispatcher --> EditorSession
EditorSession --> DocumentRenderer
CliDocumentRenderer ..|> DocumentRenderer
CliDocumentRenderer --> TreeDecorator
dir --> DirectoryListing
box --> Shape
stats --> Shape
"box-label" --> TreeDecorator
"modified-star" --> SvgWriter
@enduml
```

重构之后，会话只依赖 `DocumentRenderer`，格式化实现留在 `src/cli/CliDocumentRenderer.ts`。`stats`、`dir`、`box`、`modified-star`、`box-type-label` 都由加载器按配置导入。代码装配调用 `activateChecked`，和配置装配做同样的暂存、清单核对和失败回滚。`dir` 只依赖 `DirectoryListing`。`modified-star` 用 `SvgWriter` 比较当前文档和上次保存的文本。

### 设计模式的选择

**Command。** 每次可撤销的编辑是一个对象：`execute` 改文档并留下恢复所需的状态，`undo` / `redo` 使用这份状态。`CommandHistory` 把成功的编辑压栈；返回值以 `error:` 开头的命令不入栈。`tree`、`show`、`help` 不入栈。`init`、`read`、`save` 和修改画布尺寸不入栈，并锁住撤销，直到下一次成功的编辑。

**Composite。** `Shape` 同时是叶子和容器的操作面：`translate`、`scale`、`trySetAttribute`，以及 `addChild` / `removeChild` / `insertChildAt`。`GroupShape.isComposite()` 为真，平移和缩放转给每个子节点；叶子的容器方法直接拒绝。`move`、`scale`、`delete`、`set` 因此只按 id 找到 `Shape`，不再按矩形、圆、组各写一套命令。

命令名和图形类型不再在内核里按名字写分支。调用位置、缺省行为和违约报错见「扩展点清单」。

### 依赖方向规则

依赖只能从上往下。上面的模块了解用户怎么说，下面的模块只了解图形是什么。


| 允许                                      | 理由                             |
| --------------------------------------- | ------------------------------ |
| `cli` → `app`                           | 界面把一行命令交给会话，不自己改文档             |
| `app` → `command`、`model`、`io`、`plugin` | 会话选择命令、持有文档，并调用读写              |
| `command` → `model`、`plugin`            | 命令只通过文档和图形接口改状态                |
| `io` → `model`                          | 读写器把文件和 `Document` 互转，不了解 REPL |
| `plugin` → `model`                      | 插件要交出一棵 `Shape`                |


禁止 `model` 依赖 `cli`、`app`、`command`、`io`；禁止 `command` 和 `io` 依赖 `cli`。这样换掉命令行之后，文档和撤销语义还能留下。

违反上表的 import 是待处理项，不在这里改口放行。

### 变化点假设

1. **再增加一种图形，尤其是带标题的** `box`**。** 六种内置图形已经是 `ShapeProvider`，由 `registerBuiltinShapes` 装入。`box` 在 `plugins/shape-box`，由 `plugins.config.json` 装入。不加载这个插件时，`create box` 报 `error: unknown shape type: box (is the plugin loaded?)`。
2. **再增加命令。** `CommandDispatcher.dispatch` 只查注册表。第一阶段命令由 `registerBuiltinCommands` 装入。`stats` 和 `dir` 都在 `plugins.config.json` 里，也可以用 `activateChecked` 做代码装配。把某一条写成 `enabled: false` 就只关掉那一条。未装入时执行它们报 `error: unknown command: <name>`。
3. **图形界面。** 模型不打印提示符，也不读标准输入。会话通过 `DocumentRenderer` 取 `tree` / `show` 的文本，格式化实现留在 `src/cli`。
4. **SVG 里更多属性或未知标签。** `fill` / `stroke` / `stroke-width` 收在 `PresentationStyle`，六种图形共用。几何属性仍在各个子类里，因为矩形的 `width` 和圆的 `r` 不是同一组字段。读入时不认识的标签直接跳过，不建立通用 XML 树。领域属性走 `AttributeHandler`。默认没有处理器，因此未定义属性仍报 `error: unknown attribute: <attr>`。装上 `box` 之后，`fill` 和 `label` 由该插件的处理器修改内部矩形和文字。

## 扩展点清单

四个接口都在 `src/plugin`。注册表只保存接口。可选插件未加载时，下面的缺省行为与第一阶段一致。当前默认配置按顺序装入 `stats`、`dir`、`box`、`modified-star` 和 `box-type-label`。

重复注册由对应注册表的 `register` 拒绝，加载器在提交前也会做同样的检查，并丢掉该插件已经暂存的注册。契约说明见 `doc/adr/0001-attribute-handler.md`、`doc/adr/0002-box-read.md`、`doc/adr/0003-dirty-star.md`。

### ShapeProvider

| 项 | 内容 |
| --- | --- |
| 接口 | `ShapeProvider`，`src/plugin/ShapeProvider.ts` |
| 职责 | 按类型名从 CLI 参数创建图形，并按 SVG 标签或 `data-kind` 读回 |
| 内核调用 | `ShapeRegistry.createFromCliTokens`、`ShapeRegistry.createFromSvgTag`（`src/model/ShapeRegistry.ts`）。`CreateShapeCommand.execute` 走前一个，`SvgReader.parseSvg` 走后一个 |
| 已有实现 | `RectShapeProvider`、`CircleShapeProvider`、`EllipseShapeProvider`、`LineShapeProvider`、`TextShapeProvider`、`GroupShapeProvider`。`registerBuiltinShapes` 按这个顺序注册。可选实现是 `BoxShapeProvider`，`typeName` 为 `box` |
| 禁用可选扩展 | 六种内置图形可以创建和读回。`create box` 返回 `error: unknown shape type: box (is the plugin loaded?)`。未注册的 `data-kind` 按普通 `g` 读入 |
| 违约 | 同一 `typeName` 再注册：`error: duplicate registration: shapes/<typeName>` |

### Command

| 项 | 内容 |
| --- | --- |
| 接口 | `Command`，`src/plugin/Command.ts`。字段是 `name`、`helpLine`、`recordsUndo`、`execute(session, tokens)` |
| 职责 | 执行一条命令，并提供 help 中的一行。`recordsUndo` 为 false 时，`CommandDispatcher.dispatch` 丢掉这次执行压入的撤销记录，文档修改留下 |
| 内核调用 | `CommandDispatcher.dispatch`（`src/cli/CommandDispatcher.ts`）按 `tokens[0]` 查找。`CommandRegistry.helpText` 按注册顺序拼接非空 `helpLine` |
| 已有实现 | `registerBuiltinCommands`（`src/builtin/registerCommands.ts`）里的第一阶段命令，包括 `help` 和 `quit`。`StatsCommand` 和 `DirCommand` 由各自的插件包提供，配置和 `activateChecked` 都能装入 |
| 禁用可选扩展 | 只用第一阶段命令表时，help 与第一阶段逐字节相同，`stats` 和 `dir` 返回 `error: unknown command: <name>`。默认配置会装入这两条命令，help 在 `quit` 之后先是 `stats` 再是 `dir` |
| 违约 | 同一命令名再注册：`error: duplicate registration: commands/<name>` |

### AttributeHandler

| 项 | 内容 |
| --- | --- |
| 接口 | `AttributeHandler`，`src/plugin/AttributeHandler.ts`。`handles(shape, attr)` 不修改文档。`apply` 通过 `AttributeContext.findShape` 取得其他图形 |
| 职责 | 定义某个属性在某类图形上的修改。一次 `set` 是一个撤销单元 |
| 内核调用 | `SetAttributeCommand.execute`（`src/command/SetAttributeCommand.ts`）先调用 `AttributeHandlerRegistry.matching` |
| 已有实现 | 默认装配不注册处理器。配置装入 `box` 之后有 `box-attributes`，处理 `fill` 和 `label` |
| 禁用可选扩展 | 没有处理器命中时走 `Shape.trySetAttribute`。矩形 `fill` 仍按第一阶段修改。未定义属性返回 `error: unknown attribute: <attr>` |
| 违约 | 两个及以上 `handles` 为真：`error: ambiguous attribute handler: <attr>`，文档不变，不入撤销栈。`apply` 抛错：用执行前的文档快照还原，返回 `error: attribute handler failed: <reason>`，不入撤销栈，也不再落入白名单。重复的处理器名：`error: duplicate registration: attributes/<name>` |

### TreeDecorator

| 项 | 内容 |
| --- | --- |
| 接口 | `TreeDecorator`，`src/plugin/TreeDecorator.ts`。`labelFor` 返回不含前导空格的标签，空字符串表示这一行不加。状态放在装饰器实例字段里 |
| 职责 | 在 `tree` 每一行行尾追加标签，包括画布首行 |
| 内核调用 | `TreeFormatter.render`（`src/cli/TreeFormatter.ts`）在拼好原行后追加标签。成功的 `EditorSession.runRead` 和 `EditorSession.runSave` 调用 `onPersisted` |
| 已有实现 | 默认装配不注册装饰器。配置按顺序装入 `modified-star`、`box-type-label`。同一行先 `*` 再 `(box)` |
| 禁用可选扩展 | 注册表为空时，`tree` 与第一阶段逐字节相同 |
| 违约 | 多个装饰器的非空标签按注册顺序用一个空格连接后接到行尾。重复的装饰器名：`error: duplicate registration: decorators/<name>` |

## 两种装配

方式 A 调用 `activateChecked`：暂存这次 `register`，核对插件 `package.json` 里的 `contributes`，一致才写入正式注册表。方式 B 在动态 `import` 之后调用同一个函数。主线上的默认启动用方式 B，配置文件依次列出 `stats`、`dir`、`box`、`modified-star`、`box-type-label`。`box` 的旧代码装配留在未合并的分支 `demo/box-code-assembly`。

方式 B 只改根目录 `plugins.config.json`。`src/host/loadPlugins.ts` 按数组顺序做动态 `import()`，没有插件名分支。当前配置依次是 `dir`、`box`、`modified-star`、`box-type-label`。

配置是一个对象，字段如下。

| 字段 | 含义 |
| --- | --- |
| `plugins` | 插件条目数组。缺这个字段，或 JSON 不合法，输出 `error: invalid plugin config`，然后只保留内置能力 |
| `module` | 相对配置文件所在目录的模块路径。文件必须存在。启用的条目缺路径时报 `error: plugin not found` |
| `enabled` | 缺省为 true。`false` 时跳过该条目，即使 `module` 缺失也不访问文件 |
| `options` | 对象。加载器把它作为 `activate(ctx, options)` 的第二个参数 |

不带 `--config` 时，读取进程当前目录下的 `plugins.config.json`。`--config <path>` 改用指定文件。

同一份会话分别走两种装配时，插件集合、顺序和初始文件一致，输出逐字节相同。输入在 `doc/transcript/`，只有命令和 `#` 注释。预期输出是同名的 `.out.txt`。

| 输入 | 比较 |
| --- | --- |
| `cli-basic.txt` | 关掉可选插件（包括两种树标签）后，输出与 `cli-basic.out.txt` 一致。树的空格公式与 tag `final` 的 `TreeFormatter` 相同。只额外装入 `stats`、或把配置项全部写成 `enabled: false`，这段会话的输出不变 |
| `cli-box.txt` | 代码装配与配置装配的输出都等于 `cli-box.out.txt`。创建结果是 `box#n1 created`。移动结果是 `g#n2 moved by (0,100)`。`tree` 在第一次 `save` 之前，每一行都带 `*`，`box` 行再接 `(box)` |
| `cli-stats-dir.txt` | 两种装配的输出都等于 `cli-stats-dir.out.txt`。`dir` 对着内容固定的临时目录，日志写在该目录之外 |

`dir` 的列表格式以样例为准：`[DIR]` 后面两个空格，`[FILE]` 后面一个空格，名称对齐。符号链接和目录联接不跟随目标，显示为 `[FILE]`。

## 目录访问适配器

`dir` 通过适配器访问文件系统。命令逻辑和真实目录读取可以分开测试。

| 角色 | 类型 | 职责 |
| --- | --- | --- |
| Target | `DirectoryListing`，`src/plugin/DirectoryListing.ts` | 客户端需要的端口。`list(dir)` 返回名称，以及 `dir` 或 `file` |
| Adapter | `NodeFsDirectoryListing`，`plugins/command-dir/src/DirPlugin.ts` | 调用 `readdirSync(dir, { withFileTypes: true })`。`isDirectory()` 为目录，其余为文件。不 `stat` 链接目标 |
| Client | `DirCommand` | 只调用 `DirectoryListing`。过滤 `.` 和 `..`，目录在前、文件在后，各组用 `localeCompare(..., "en")` 排序 |

代码装配和配置装配都经过 `activateChecked`，使用同一个 `DirCommand` 和同一个 `DirectoryListing`。替身测试注入假的 `DirectoryListing`。临时目录测试使用 `NodeFsDirectoryListing`。

## 过程记录

实现按阶段推进，命令先有测试再补行为。对照作业做了两次审查，下面是改过方向的几处。

**图形一度是公共数据袋。** 坐标是 `public` 字段，平移、缩放、类型名写在 `ShapeTransform` 的自由函数里，用一串 `instanceof` 区分矩形、圆和组。树、明细和 SVG 写出各有一份同样的分支。这和 2.1 禁止的写法一致。纠正方式是把这些操作做成 `Shape` 的方法，组只负责转给子节点；按名字创建图形只留在 `ShapeRegistry`。

**撤销锁被测试写成了和规格相反的行为。** `read` 之后再执行一次 `create`，测试仍断言 `undo` 被禁止。规格是：文档类命令之后先禁止撤销，下一次编辑重新允许。实现里 `ioLockedAfterRead` 一旦为真就不再清除，和这条测试互相咬住。测试改成「刚读入时禁止，下一次编辑之后允许」，会话按这个语义解锁。

**读入顺序错了两次。** 第一次按标签名收集子节点，`other.svg` 的根顺序变成 rect、circle、ellipse、text、g，而第 6 节要求 rect、text、circle、g、ellipse。改成按原文切片段之后，结束标签用的是第一个 `</g>`。用第 6.1 节的两层组试读，`node1` 消失，`arrow1` 被提到画布根上。`SvgSnippetParser` 改为按同名开始/结束标签配对，嵌套组的测试锁住 `flowchart` → `node1` → `start` 这条链。

`set` **的白名单和保存不一致。** 命令能改 rect 的 `stroke`、line 的 `stroke-width`，但 `show` 和写出的 SVG 都丢掉它们；text 不能设 `fill`，rect 不能设 `stroke-width`。测试原先只检查 line 的回显字符串。补上公共外观属性之后，同一条测试同时检查 `show` 和 `SvgWriter` 的文本。

**编组撤销和删除容器曾经是空的。** `group` / `ungroup` / `addto` 的 `undo` 固定返回 `nothing to undo`。删除组再撤销时，组回来了，子孙不在 id 索引里。这三项都补了快照，并用测试检查撤销后的父子关系和 `findById`。

**可选插件走同一条注册路径。** 配置装配和 `activateChecked` 都先暂存、核对 `contributes`，失败则丢掉该插件的注册。`stats` 和 `dir` 可以分别写成 `enabled: false`。`box` 的旧代码装配留在 `demo/box-code-assembly`，没有并回主线。`doc/transcript/` 用同一份输入比较两条路径的输出。

## 一致性自查

**模块划分。** 与本节方案一致。和早期计划 `doc/plans/lab1_00_总览与架构.md` 有两处修订，都已经反映在上表里：读写目录由计划中的 `src/svg` 定为 `src/io`；`CommandHistory` 放在 `app`，因为它是会话的栈，不是一条命令。

**依赖方向。** `model` 没有依赖 `cli`。`EditorSession` 也不再引用 `TreeFormatter` 或 `ShowFormatter`。抽样如下。

- `src/model/Document.ts` 只引用 `Shape`。
- `src/command/MoveShapeCommand.ts` 只引用 `DocumentStore` 和命令接口。
- `src/io/SvgWriter.ts` 只引用 `Document`，写出时调用 `Shape.serializeSvg`。
- `src/cli/CommandDispatcher.ts` 只引用会话、内置命令装配和 `CommandRegistry`。
- `src/app/EditorSession.ts` 通过构造函数收到 `DocumentRenderer`。`src/cli/CliDocumentRenderer.ts` 再调用两个格式化器。

格式化器仍直接读取 `Document` 和 `Shape`，用来生成 CLI 文本。这是展示层的读取，会话不把 `cli` 引进来。

## 质量保证手段

功能是否完整，以规格里的命令、错误句和第 6 节会话为准，而不是只看类能否构造。

- 自动化测试：`npm test`。覆盖六种 `create`、`in`、编组与撤销、删除容器后子孙仍能按 id 找到、`tree <id>`、`other.svg` 的根顺序、嵌套 `<g>`、`set` 白名单在 `show` 和 SVG 中的结果、`read` 之后下一次编辑重新允许撤销，四个扩展点的缺省行为，插件加载失败，以及 `doc/transcript/` 里基础会话、box 会话、`stats`/`dir` 会话的双装配输出。
- 类型检查：`npm run typecheck` 通过。
- 度量：`npm run metrics` 对比 tag `final` 与 tag `p2`。`p2` 还没打时，脚本对比当前 `HEAD`，结果写在 `docs/metrics/report.md`。
- `Repl` 的标准输入循环没有自动化测试。会话回放按同一套分词和分发规则生成 `doc/transcript/*.out.txt`。

## VSCode 扩展

扩展在 `vscode/svg-ext`。它给资源管理器里的 `.svg` 文件加上 `[]`，并在原生大纲里显示元素层级。标记和大纲都不改文件名，也不改文件内容。

### 安装与启动

在仓库根目录执行 `npm install`。启动开发宿主：

```text
npm run ext
```

这条命令先编译 `vscode/svg-ext`，再用 `--extensionDevelopmentPath` 打开一个标题带 Extension Development Host 的窗口，并载入本仓库。`[]` 和大纲只出现在这个窗口里。普通窗口没有加载该扩展。

资源管理器里，只有非目录、扩展名为 `.svg` 的条目显示 `[]`。目录和其他文件没有这个标记。

![资源管理器中的 SVG 标记](images/vscode-badge.png)

大纲挂在文本编辑器上。若 SVG 以图片预览打开，大纲是空的。在标签上选择“重新打开编辑器方式”，再选“文本编辑器”。然后用“视图: 打开视图”打开“大纲”。点 `rect#start` 会跳到 `doc/examples/example.svg` 的第 3 行。没有 `id` 的 `<text>` 只显示 `text`。

![大纲定位到 rect#start](images/vscode-outline.png)

示例文件是 `doc/examples/example.svg`，旁边的 `doc/examples/notes.txt` 用来对照“非 SVG 不加标记”。仓库默认忽略 `*.svg`，这个示例被单独放行。

### VSCode 与扩展各自做什么

VSCode 提供扩展宿主、资源管理器、文本编辑器和大纲视图。它决定何时激活扩展，并在需要时调用扩展注册的回调。把 `[]` 画到文件名旁边、把符号画成大纲树、根据选区跳到源码、在文档变更后重新查询，都是 VSCode 的工作。

扩展在 `activate` 里做两件注册：

- `vscode.window.registerFileDecorationProvider`，回调是 `provideFileDecoration`。
- `vscode.languages.registerDocumentSymbolProvider`，选择器是 `**/*.svg` 与 `**/*.SVG`，回调是 `provideDocumentSymbols`。

注册之后，调用方向是 VSCode 调用扩展。资源管理器枚举条目时传入 `Uri`。扩展用 `vscode.workspace.fs.stat` 判断是不是目录，再用 `badgeForSvgFile` 看最后一个路径段的扩展名。是 SVG 文件就返回 `new vscode.FileDecoration("[]", "SVG")`，否则返回 `undefined`。注册完成后 `onDidChangeFileDecorations` 发出一次 `undefined`，让资源管理器立刻重查。

大纲打开或文档变更时，VSCode 把当前文本文档交给 `provideDocumentSymbols`。扩展读取 `document.getText()`，交给 `parseSvgOutline`。每个节点映射成 `DocumentSymbol`：`range` 从起始标签覆盖到结束标签，`selectionRange` 落在起始标签上，所以点击会跳到那一行。有子节点的符号用 `SymbolKind.Namespace`，叶子用 `SymbolKind.Field`。标签不完整或结束标签对不上时，解析结果是空数组；回调再套一层 `try/catch`，异常也变成空大纲，扩展不退出。

### 文件装饰与 Decorator、Adapter

这里的文件装饰不是经典 Decorator。经典 Decorator 用一个实现同一接口的包装对象包住原对象，客户端仍按原接口调用，附加行为发生在转发前后。扩展没有包装文件、`Uri` 或资源管理器节点，也没有把包装后的对象交回给 VSCode。它只注册一个提供者。VSCode 在画某一行时来问：这个 `Uri` 要不要额外的标记。标记是视图上的附加信息，文件对象保持原样。

它也不是 Adapter。Adapter 把一个已有接口转换成客户端需要的另一个接口，客户端只依赖目标接口。后面的 `dir` 才会这样用：内核依赖目录列表接口，插件用文件系统适配器去实现它。文件装饰没有把一种文件接口翻译成另一种。`Uri` 进、`FileDecoration` 出，是一次查询，不是接口转接。

扩展里的对象组合是另一件事：`extension.ts` 把纯函数 `badgeForSvgFile`、`parseSvgOutline` 和 VSCode 的注册 API 组合起来。这两个函数不引用 `vscode`，测试可以直接调用。大纲的 `DocumentSymbolProvider` 同样是 VSCode 规定的回调，不是去装饰某个符号对象，也不是把 XML 解析器适配成编辑器。

### 为何不复用 Phase 1 的解析和模型

CLI 的读入在 `src/io/SvgSnippetParser.ts` 和 `src/io/SvgReader.ts`。它只接受 `rect`、`circle`、`ellipse`、`line`、`text`、`g`，其他标签直接跳过。`extractSvgInnerContent` 只取出 `<svg>` 里面的片段，根元素本身不是树上的一个节点。没有 `id` 时，`SvgReader` 会分配 `rect1` 这类 id 并给出 warning。大纲要求没有 `id` 时只显示标签名，不能替它发明 id。

这条路径的产物是 `Document` 和 `Shape`：几何、属性、id 索引和撤销都在模型里。大纲要的是标签名、可选 id，以及 0 起始的行和列。`fast-xml-parser` 得到的是属性对象，不保留“点击后要跳到的原始位置”。编辑到一半、标签还没闭合时，CLI 读入停在配不上的位置或跳过片段；大纲则必须返回空数组，并且不能把编辑器会话弄失败。此时也还不存在一份可遍历的 `Shape` 树。

扩展宿主不应该为了大纲去构造编辑器文档，也不应该依赖 `src/io`。`io` 依赖 `model`，模型又和图形工厂绑在一起。把它们引进 `vscode/svg-ext`，大纲就会跟着六种内置图形和读入警告一起变。扩展因此自己做一次轻量扫描：跳过注释、声明和 CDATA，记录起始位置，按开始标签和结束标签配对。可共用的只有“嵌套要保留、名字可以带 id”这一点，类和遍历都不能直接拿来用。

