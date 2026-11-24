# ADR 0001：属性处理器的冲突拒绝与快照事务

## 状态

已接受。2026-11-24。

## 背景

`set <id> <attr> <value>` 在第一阶段只调用目标图形的 `trySetAttribute`。白名单之外的属性报 `error: unknown attribute: <attr>`。`box` 这类复合图形需要自己的属性含义，例如 `fill` 改内部矩形、`label` 改内部文字，而且一次修改可能涉及多个子部件。这些规则不能写进内核的属性分支，也不能靠把 `label` 加入全局白名单。

处理器需要能找到目标图形和它的子部件，又不能拿到文档的私有索引。多个处理器可能同时认为自己负责同一属性。修改做到一半失败时，文档和撤销栈都必须停在命令执行前。

## 决定

内核提供 `AttributeHandler`。`handles(shape, attr)` 只判断、不修改文档。`apply(shape, attr, value, ctx)` 执行修改。`AttributeContext.findShape(id)` 是处理器访问其他图形的唯一入口，返回公开的 `Shape`。

`apply` 返回 `{ message, undoMessage }`。`message` 是本次 `set` 的输出。`undoMessage` 是一次 `undo` 的输出，由处理器在修改时写好，这样 `box` 可以给出 `label restored` 这类文案，内核不必识别具体属性。

调用规则：

1. 找不到图形时，仍是 `error: no such shape: <id>`。
2. 恰好一个处理器的 `handles` 为真：先对整份文档做结构快照，再调用 `apply`。成功后，这次 `set` 只占一条撤销记录。`undo` 用快照换回整份文档，并返回 `undoMessage`。`redo` 再执行同一次 `apply`。
3. 没有处理器命中：仍走 `Shape.trySetAttribute`。成功和撤销的文案与第一阶段相同。
4. 两个或更多处理器同时命中：返回 `error: ambiguous attribute handler: <attr>`，不修改文档，不进入撤销栈。不按注册顺序挑选，也不把多次修改合成一次。
5. `apply` 抛错：用快照还原文档，返回 `error: attribute handler failed: <原因>`，不再落入白名单。该结果以 `error:` 开头，撤销栈不入栈。

结构快照是当时文档的 SVG 文本。恢复时按默认图形装配重新读入，并替换 `DocumentStore` 中的文档。因此处理器路径上的 `undo` 会换掉图形对象；之后的查找都按 id 进行。默认白名单路径仍在原对象上写回旧值，不替换文档。

默认装配不注册任何属性处理器。

## 后果

一次 `set` 即使改了多个子部件，也只对应一次 `undo` 和一次 `redo`。处理器失败不会留下半成品，也不会被白名单再改一遍。

冲突被直接拒绝。后来的插件如果要和已有处理器处理同一个属性，必须改自己的 `handles`，而不是指望后注册者覆盖先注册者。

快照往返依赖现有 SVG 读写。处理器路径撤销之后，旧的图形对象不再属于当前文档。白名单路径的撤销文案保持不变，已有测试继续直接比较这些字符串。
