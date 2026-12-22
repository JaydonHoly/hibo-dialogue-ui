# 框架与扩展指南

## 1. 分层结构

```text
core/timeline.ts          中立模型
core/timeline-store.ts    headless store + 合批
core/timeline-adapter.ts  通用 TimelineAdapter 协议接口
core/labels.ts            中英文文案字典
adapters/hibo.ts          hibo 事件适配器（仅从 hibo 子路径导出）
components/Timeline/*     通用 Timeline / TimelineChat / Provider / 文件查看区
components/Composer/*     通用输入框
components/Conversation/* 通用 Markdown / EmptyState + hibo 旧版组件（旧版仅从 hibo 子路径导出）
```

根入口 `hibo-dialogue-ui` 只导出通用框架；所有 hibo 协议与旧版组件通过 `hibo-dialogue-ui/hibo` 引入。

## 2. 中立模型

```ts
interface TimelineModel {
  entries: TimelineEntry[];
  revision: number;
}

type TimelineEntry = TimelineUserEntry | TimelineAssistantEntry | TimelineSystemEntry;

type TimelineBlock =
  | { kind: "text"; id: string; text: string; streaming?: boolean }
  | { kind: "thinking"; id: string; text: string; streaming?: boolean }
  | { kind: "tools"; id: string; tools: TimelineTool[] }
  | { kind: "deliverables"; id: string; items: TimelineDeliverable[] }
  | { kind: "custom"; id: string; type: string; data?: unknown };
```

- `TimelineTool`：`id / name / status(running|ok|error) / args / code / preview / output / artifacts`
- `TimelineDeliverable`：`id / name / artifact? / path? / change?("created"|"modified") / preview? / mediaType? / size?`
- 用 `createTimelineModel(entries)` 构造初始模型

## 3. Headless Store

```ts
const store = createTimelineStore(initialEntries, {
  batching: { frame: true, maxDelayMs: 50 },
});

store.getSnapshot(); // { model, version }
store.subscribe(listener);
store.setEntries(entries);
store.updateEntry(id, (entry) => nextEntry);
store.removeEntry(id);
store.clear();
store.flush(); // 立即通知
store.dispose();
```

- `updateEntry` 只增加该 entry 的 `revision` 并替换单个 entry，未变化 entry 引用保持不变
- `batching: false` 可用于测试或同步更新场景

Hooks：

```ts
const snapshot = useTimelineStore(store);
const model = useTimelineModel(store);
const entry = useTimelineEntry(store, entryId);
```

## 4. hibo 适配器

```ts
const adapter = createHiboAdapter({
  store, // 可选，不传则内部创建
  batching: { frame: true, maxDelayMs: 50 },
  onFlush: () => {},
});

adapter.push(event);
adapter.pushMany(events);
adapter.flush();
adapter.reset();
adapter.clearStreaming();
adapter.dispose();
```

映射关系：

- `message.accepted` → `user` entry + 规范化附件
- `turn.started` → `assistant` entry（running）
- `model.delta`：`reasoning` → thinking block，`text` → text block
- `model.committed` → 提交块并清除 streaming
- `tool.call` / `tool.output.delta` / `tool.result` → `TimelineTool`
- `turn.blocked` → blocked 状态
- `turn.ended` → 终态、end 信息与兜底正文

## 5. TimelineProvider

```tsx
<TimelineProvider
  locale="zh-CN" // "zh-CN" | "en"
  labels={{ processTitle: "执行步骤" }}
  theme="light" // "light" | "dark" | "auto"
  components={{ AssistantEntry, UserEntry, Thinking, Text, Tools, Process, Deliverables, Tool }}
  toolRenderers={{ shell: ShellRenderer, web_search: SearchRenderer }}
  renderTool={(tool, context) => ReactNode | undefined}
  renderBlock={(block, context) => ReactNode | undefined}
  renderEntry={(entry, context) => ReactNode | undefined}
  classNames={{ process, processHeader, processContent, thinking, text, tool, deliverables, ... }}
  slots={{ header, footer, composer, empty, loading, loadingOlder, banner, assistantActions, userActions }}
  loadAttachment={loadAttachment}
  onOpenAttachment={openAttachment}
  onRemoveAttachment={removeAttachment}
  onOpenDeliverable={openDeliverable}
>
  {children}
</TimelineProvider>
```

优先级：

- 工具：`toolRenderers[tool.name]` > `renderTool` > `components.Tool` > 内置 `ShellTool` / `ToolCall`
- Block：`renderBlock` > `components.Text / Thinking / Tools / Process / Deliverables` > 默认渲染
- Entry：`renderEntry` > `components.UserEntry / AssistantEntry / SystemEntry` > 默认渲染

## 6. Timeline 与 TimelineChat

```tsx
<Timeline model={model} loading={false} loadingOlder={false} slots={...} />
```

```tsx
<TimelineChat
  store={store} // 或 model={model}
  title="对话"
  status="idle" // idle | running | blocked | unknown
  blockedInfo={blockedInfo}
  loading={loading}
  loadingOlder={loadingOlder}
  hasMoreHistory={hasMore}
  onLoadOlder={loadOlder}
  onCancel={cancel}
  onResume={resume}
  composer={<Composer ... />}
/>
```

### 6.1 执行过程折叠行

每个助手回合只渲染一个过程折叠行，默认折叠；折叠行永远单行展示**最新执行内容**，并用“状态前缀 + 冒号 + 执行详情”的结构：

```text
正在分析需求：先扫描 tests 目录，再运行覆盖率统计…
分析完成：先扫描 tests 目录，再运行覆盖率统计。
正在读取：src/App.tsx
已读取：src/App.tsx
正在加载技能：hips-workspace-tools
技能已加载：hips-workspace-tools
正在运行：npm test -- --coverage
已运行：npm test -- --coverage
```

内置状态映射：

| 类别 | 运行中 | 完成 |
|---|---|---|
| 思考 | 正在分析需求 | 分析完成 |
| 读取文件 | 正在读取 | 已读取 |
| 写入文件 | 正在写入 | 已写入 |
| 修改文件 | 正在修改 | 已修改 |
| 删除文件 | 正在删除 | 已删除 |
| shell | 正在运行 | 已运行 |
| 搜索 | 正在搜索 | 搜索完成 |
| 联网/抓取 | 正在联网搜索 | 联网搜索完成 |
| 技能 | 正在加载技能 | 技能已加载 |
| 其他工具 | 正在调用工具 | 工具调用完成 |
| 过程内中间文本 | 正在生成回复 | 回复生成完成 |
| 失败 | 执行失败 | — |

展开后的完整历史也带开头说明，避免把过程内模型文本误认为思考：

- 过程折叠内只包含思考块和工具块
- 模型正文是正常回复：遇到 `text` 块会结束当前折叠并直接按普通回复展示；之后如果又出现思考/工具，再开始一个新的过程折叠
- 一个助手回合因此可能呈现为：折叠 → 正常回复 → 折叠 → 正常回复……
- 思考块：`已思考：完整思考正文`（流式中为 `正在思考：…`）
- 工具：使用内置 `ShellTool / ToolCall` 组件渲染，头部为自然语言 `状态前缀：执行详情`，例如 `已运行：ls -la`、`已读取：src/App.tsx`；点击使用组件自身的参数/输出/结果折叠视图
- 自定义工具渲染器、`components.Tools`、`components.Thinking`、`components.Text` 仍然可接管对应展示
- 工具输出不再由时间轴自行实现一套平行 UI，而是复用并增强 `src/components/tools/*` 组件

状态前缀固定不动，冒号后的执行详情才是单行自动跟随区域：

- 最新为思考块：提取思考文本最后一行，流式输出时实时更新
- 最新为工具：显示工具执行详情，如 `$ npm test -- --coverage`、`src/app.ts`
- 最新为过程内中间文本：显示其最后一行
- 完成后不显示“执行完成”或数量摘要，只保留“状态前缀：最新内容”
- 内容超出宽度时**不截断末尾**：单行视口自动横向滚动到最新结尾，保持旧内容向左移出
- 悬停 tooltip 显示完整最新文本；点击折叠行展开完整历史（思考、工具、中间文本）
- 最后一个正文块作为最终回答展示在折叠行之外，交付物/自定义块跟随其后
- 工具语句可通过 `toolActivityFormatter(tool)` 自定义

```tsx
<TimelineProvider
  toolActivityFormatter={(tool) =>
    tool.name === "shell"
      ? `$ ${String((tool.args as { command?: string })?.command ?? "")}`
      : `${tool.name} · ${tool.id}`
  }
>
  ...
</TimelineProvider>
```

`TimelineChat` 处理头部、滚动跟随、加载更多触发、阻塞 Banner 与 Composer 布局；内部渲染使用 `Timeline`。

## 7. 文案与国际化

- 内置 `zh-CN` 与 `en`
- 通过 `TimelineProvider` 的 `locale` 和 `labels` 覆盖
- 完整 key 见 `src/core/labels.ts`（执行过程、思考、阻塞、取消、失败、复制、交付物、Composer 菜单、附件等）
- 自定义渲染器可通过 `context.labels` 或 `useTimelineLabels()` 获取文案

## 8. 主题

- 亮/暗色通过 `.dark` CSS 变量切换；`theme="dark"` 会给 Provider 内部容器添加 `.dark`
- token 定义在 `src/styles/tokens.css` 与 `src/styles/index.css`，包括：
  - 语义色：`--background / --foreground / --card / --popover / --primary / --secondary / --muted / --accent / --destructive / --border / --input / --ring`
  - 业务色：`--blue / --blue-strong / --blue-soft / --blue-line / --green / --amber / --red / --violet`
  - 字体：`--font-ui / --font-mono`
- 可通过 `classNames` 覆盖关键节点样式
- 自定义样式可基于 `lib-*` 或语义 token；示例见 `demo/App.tsx`

## 9. 交付物

```ts
{
  kind: "deliverables",
  id: "d1",
  items: [
    { id: "file1", name: "report.html", path: "reports/report.html", change: "created", previewUrl: "/preview/report.html" },
    { id: "img1", name: "chart.svg", preview: "blob:...", previewUrl: "/preview/chart.svg", change: "modified" },
  ],
}
```

交付物卡片默认两列网格排列。点击卡片主体在内嵌浏览器中预览；每张卡片尾部提供：

- 默认应用打开按钮：`onOpenDeliverableExternal(item)`
- 下拉菜单：`deliverableActions`（宿主可注入“在浏览器中打开 / 在文件资源管理器中显示 / 用其他应用打开”等工具）与 `onDownloadDeliverable(item)`

```tsx
<TimelineProvider
  onOpenDeliverableExternal={(file) => openWithLocalDefaultApp(file)}
  onDownloadDeliverable={(file) => downloadFile(file)}
  deliverableActions={[
    { id: "browser", label: "在浏览器中打开", onSelect: (file) => openInOsBrowser(file) },
    { id: "reveal", label: "在文件资源管理器中显示", onSelect: (file) => revealFile(file) },
    { id: "openWith", label: "用其他应用打开…", onSelect: (file) => openWithDialog(file) },
  ]}
>
  ...
</TimelineProvider>
```

通过 `onOpenDeliverable(item)` 回调处理打开/定位；支持 `components.Deliverables` 或 `renderBlock` 完全替换展示。

`createHiboAdapter` 会自动识别文件工具事件：

- `write_file / create_file` → 新增交付物
- `edit_file / update_file / apply_patch` → 修改交付物
- `delete_file / remove_file` → 移除交付物
- shell 命令中明显的删除操作（如 `del temp.js`）会清理对应临时文件
- 根据工具结果中的 `bytes/path` 补全大小与路径，并推断常见 MIME 类型
- 每个 turn 的交付物自动汇总为一个 `deliverables` block，追加到助手回复末尾

### 9.1 内嵌浏览器查看区

`TimelineProvider` 配置 `fileBrowser` 后，打开交付物时切换为左右分屏：左侧时间轴自适应剩余宽度，右侧渲染浏览器样式的 `DeliverableBrowser`；窄屏（`< 1024px`）只显示浏览器：

```tsx
<TimelineProvider
  fileBrowser={{
    enabled: true,
    resolveUrl: (file) => file.previewUrl ?? "",
    resolveLink: (href) => {
      const path = href.replace(/^preview:\/\//, "");
      return {
        url: `/preview/${path}`,
        title: path.split("/").pop(),
        path,
      };
    },
    onOpenExternal: (url) => window.open(url, "_blank"),
    onUnresolvedLink: (href) => console.warn("unresolved", href),
    linkSchemes: ["preview", "artifact"],
    renderPreview: ({ tab, defaultPreview }) =>
      tab.path?.endsWith(".md") ? <MarkdownFilePreview path={tab.path} /> : defaultPreview,
    sandbox: "allow-scripts allow-forms allow-modals allow-popups allow-downloads",
  }}
>
  <TimelineChat store={store} />
</TimelineProvider>
```

功能：

- 左右分屏：桌面端时间轴与浏览器并排，浏览器占 `min(760px, 48%)`，不再悬浮遮挡；关闭后恢复时间轴全宽
- 浏览器壳：标签页、后退/前进/刷新、只读地址栏、新窗口打开、关闭、加载进度、错误重试
- 交付物卡片点击：优先使用 `previewUrl`，否则调用 `resolveUrl(file)`；浏览器禁用或无法解析时回退 `onOpenDeliverable`
- Markdown 链接点击：
  - 锚点 / `mailto:` / `tel:` / `javascript:` 不拦截
  - `http(s)` 外链默认打开新窗口，不进入 iframe
  - `preview://...` 与相对路径/本地路径由 `resolveLink(href, { entry })` 解析后进入查看区
  - 匹配已有标签页时激活，不重复创建；`Ctrl/Cmd + 点击` 新开标签页，`Shift + 点击` 新窗口打开
  - 无法解析时调用 `onUnresolvedLink`，阻止默认跳转
- 默认拦截 `preview://` 链接，可通过 `fileBrowser.linkSchemes` 增加宿主自定义协议（如 `artifact://`）；`Markdown` 会将其临时转换为允许的 HTTPS 占位形式，点击时还原后再交给查看区处理
- iframe 默认 sandbox 不包含 `allow-same-origin`，隔离交付物脚本与宿主页面
- 自定义浏览器/预览：`components.FileBrowser` 可整体替换浏览器壳；`fileBrowser.renderPreview` 可只替换内容区渲染（拿到 `tab / loading / error / reload / defaultPreview`）
- 自定义协议适配器：实现 `TimelineAdapter<Event>`（`push / flush / reset / dispose`，可选 `store / snapshot`）即可接入任意事件源

也可单独使用受控组件：

```tsx
<DeliverableBrowser
  open={open}
  tabs={tabs}
  activeTabId={activeId}
  onTabChange={setActiveId}
  onCloseTab={closeTab}
  onClose={close}
  onOpenExternal={(tab) => window.open(tab.url, "_blank")}
/>
```

## 10. Composer

- 控件自动显隐：没有 model/thinking 相关 props 时隐藏配置区
- 静态候选：`mentionGroups` / `commandGroups`
- 异步候选：`mentionSource(query)` / `commandSource(query)`，内置 150ms debounce、竞态保护、loading/error 状态
- `onContextSelect(selection)` 获取选中项详情
- `onSendPayload({ text, mentions, attachments })` 获取结构化发送内容；未传时回退到 `onSend()`
- 附件使用 `AttachmentDraftList` compact 模式，支持缩略图、查看、悬停删除、上传中/失败状态
- 输入框最多自动展开 10 行（244px），超出内部滚动
- 发送/停止：红色? 无，统一主题蓝色按钮；停止态中心为实心白色方块

## 11. 性能建议

- 使用 `createTimelineStore` / `useTimelineStore` 代替宿主手写版本号与合批
- 高频 delta 交给 store 合批；需要严格顺序时在非 delta 事件前 `adapter.flush()`
- 长会话建议虚拟滚动（宿主按需分页加载）
- Mermaid 采用动态 import；HTML iframe 与图片在视口附近才加载
- 宿主回调（`loadAttachment` 等）尽量使用 `useCallback` 保持引用稳定

## 12. 测试

测试分为核心与组件两层：

- 核心（node:test）：
  - hibo 事件投影兼容层
  - 中立模型转换
  - store 订阅/版本/批处理
  - adapter flush/reset
  - labels locale 与覆盖、英文文案无硬编码中文校验
- 组件（node:test + jsdom + Vite SSR）：
  - `Timeline` 中立模型渲染、自定义工具/Block 渲染器、标签与交付物
  - `TimelineChat` 订阅 `TimelineStore` 更新
  - `DeliverableBrowser`：交付物卡片打开浏览器、多标签切换、Esc 关闭、iframe sandbox
  - `Markdown` 交付物链接：`preview://` 与相对路径打开查看区、外链不拦截
  - `Composer` 无模型控件时隐藏配置区、静态 mention 选择、`onSendPayload`
  - `Composer` 异步 source loading 与结果
  - 旧版 `ThinkingBlock / EmptyState / ToolStatus` 国际化
- 视觉与运行时冒烟通过 demo 页面（`/#framework`）与浏览器验证

测试命令：`npm test`（自动创建 jsdom、通过 Vite SSR 加载 TSX 源码）。
