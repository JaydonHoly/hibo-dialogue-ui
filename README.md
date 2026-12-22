# hibo-dialogue-ui

通用的 React 对话时间轴组件框架，同时内置 hibo 事件适配器与 Composer 输入框。只做展示、状态与扩展点，不依赖 hibo 运行时、服务端 API 或宿主应用状态。

## 核心能力

- **中立时间轴模型**：`TimelineModel / TimelineEntry / TimelineBlock / TimelineTool / TimelineDeliverable`，不依赖任何特定后端协议
- **hibo 适配器**：`createHiboAdapter` 把 hibo `TurnEvent` 投影为中立模型，保留旧版 `createTranscript / applyTranscriptEvent` 兼容层
- **Headless 状态**：`createTimelineStore` 提供订阅、版本、细粒度 entry 更新与按帧合批；`useTimelineStore / useTimelineModel / useTimelineEntry` hooks
- **可扩展渲染**：`TimelineProvider` 支持自定义工具渲染器、block/entry 渲染器、组件覆盖、槽位、classNames、标签与中英文 locale
- **通用容器**：`Timeline`（列表）与 `TimelineChat`（头部 + 滚动 + 空态/加载 + Banner + Composer 组合）
- **实时过程折叠行**：以“正在分析需求 / 已读取 / 正在加载技能 / 已运行 + 冒号 + 最新执行详情”的自然语言单行结构展示，详情自动跟随最新输出（不截断末尾）；折叠内只包含思考与工具；模型正文是正常回复，会结束当前折叠，后续思考/工具再开启新折叠；展开后历史项带 `已思考` 标签并收进紧凑分组面板，工具项复用内置 `ShellTool / ToolCall` 组件展示输出
- **交付物 Block**：`DeliverablesBlock` 两列卡片布局，支持新增/修改标记、缩略图、浏览器预览、默认本机应用打开、下拉工具切换与下载；`createHiboAdapter` 自动从 `write_file / edit_file / delete_file` 等工具事件提取交付物
- **内嵌浏览器查看区**：`DeliverableBrowser` 提供标签页、导航栏、只读地址栏、刷新/新窗口/关闭与 iframe 渲染；打开时与时间轴左右分屏（窄屏单栏），交付物卡片与 Markdown 交付物链接（`preview://` / 相对路径）都可点击打开，支持多标签、外链默认新窗口、sandbox 隔离
- **Composer**：模型与思考深度配置、缩略图附件（查看/删除/上传状态）、10 行自动高度、发送/停止/插话、`@` 上下文与 `/` 工具选择、异步搜索 source、结构化 mentions 与 `onSendPayload`
- **国际化**：`locale` 支持 `zh-CN` / `en`，`labels` 可覆盖全部文案，旧版组件已统一接入 labels
- **Markdown 能力**：Streamdown + CJK、代码高亮、紧凑代码块/表格、Mermaid 懒加载、HTML iframe 沙箱预览、图片灯箱

## 安装

```sh
npm install hibo-dialogue-ui --registry https://nexus.bjgongruan.com/repository/npm-hosted/
```

```tsx
import "hibo-dialogue-ui/style.css";
```

## 子路径导出

```ts
import { TimelineProvider, TimelineChat, createTimelineStore } from "hibo-dialogue-ui";
import { createHiboAdapter } from "hibo-dialogue-ui/hibo";
import { Composer } from "hibo-dialogue-ui/composer";
import "hibo-dialogue-ui/style.css";
```

## 快速开始：通用中立模型

```tsx
import {
  TimelineProvider,
  TimelineChat,
  createTimelineStore,
  type TimelineEntry,
} from "hibo-dialogue-ui";

const entries: TimelineEntry[] = [
  { kind: "user", id: "u1", text: "帮我总结一下项目状态" },
  {
    kind: "assistant",
    id: "a1",
    status: "completed",
    blocks: [
      { kind: "thinking", id: "th1", text: "先查看当前目录和测试情况。" },
      {
        kind: "text",
        id: "t1",
        text: "测试全部通过，覆盖率 78%。",
      },
      {
        kind: "deliverables",
        id: "d1",
        items: [
          {
            id: "file1",
            name: "coverage-report.md",
            path: "reports/coverage-report.md",
            change: "created",
          },
        ],
      },
    ],
  },
];

const store = createTimelineStore(entries);

export function App() {
  return (
    <TimelineProvider
      locale="zh-CN"
      toolRenderers={{
        my_tool: (tool) => <div>{tool.name} · {tool.status}</div>,
      }}
      onOpenDeliverable={(item) => console.log(item.path)}
    >
      <TimelineChat store={store} title="新对话" status="idle" />
    </TimelineProvider>
  );
}
```

## 使用 hibo 适配器

```tsx
import { createTimelineStore, TimelineChat, TimelineProvider } from "hibo-dialogue-ui";
import { createHiboAdapter } from "hibo-dialogue-ui/hibo";

const store = createTimelineStore();
const adapter = createHiboAdapter({ store });

for await (const event of hiboEvents) adapter.push(event);

<TimelineProvider>
  <TimelineChat store={store} title="hibo 对话" status={status} />
</TimelineProvider>;
```

旧版 hibo API 与组件已迁移到适配器入口（根入口只保留通用 API）：

```tsx
import {
  Conversation,
  applyTranscriptEvent,
  createTranscript,
} from "hibo-dialogue-ui/hibo";
import "hibo-dialogue-ui/style.css";
```

## 扩展点

```tsx
<TimelineProvider
  locale="en"
  labels={{ processTitle: "Steps", completed: "Done" }}
  theme="auto"
  classNames={{ process: "my-process" }}
  toolRenderers={{
    shell: CustomShell,
    web_search: SearchToolView,
  }}
  fileBrowser={{
    enabled: true,
    resolveUrl: (file) => file.previewUrl ?? "",
    resolveLink: (href) => ({
      url: `/preview/${href.replace(/^preview:\/\//, "")}`,
      path: href.replace(/^preview:\/\//, ""),
    }),
  }}
  renderTool={(tool, context) => undefined}
  renderBlock={(block, context) => undefined}
  renderEntry={(entry, context) => undefined}
  components={{
    AssistantEntry: CustomAssistant,
    Thinking: CustomThinking,
    Deliverables: CustomDeliverables,
  }}
  slots={{
    header: <MyHeader />,
    composer: <MyComposer />,
    empty: <MyEmpty />,
    banner: <MyBanner />,
    assistantActions: (entry) => <MyActions entry={entry} />,
  }}
  onOpenDeliverable={(item) => openFile(item.path)}
>
  <TimelineChat store={store} />
</TimelineProvider>
```

## Composer

```tsx
<Composer
  value={text}
  onChange={setText}
  onSend={send}
  onSendPayload={(payload) => sendWithContext(payload)}
  mentionSource={async (query) => searchSessionsAndWorkspaces(query)}
  commandSource={async (query) => searchTools(query)}
  attachments={draftAttachments}
  onAttachFiles={addFiles}
  onRemoveAttachment={removeDraft}
  loadAttachment={loadAttachment}
  onOpenAttachment={openAttachment}
  model={model}
  modelConfigured
  onDiscoverModels={discoverModels}
  onSwitchModel={switchModel}
  thinking={thinking}
  thinkingOptions={thinkingOptions}
  onSwitchThinking={switchThinking}
  onOpenSettings={openSettings}
/>
```

- 未传入模型/思考等 props 时自动隐藏相关控件
- `mentionGroups / commandGroups` 可传静态分组；`mentionSource / commandSource` 支持异步搜索
- `@` / `/` 仅在有上下文/工具 source 时弹出，支持键盘导航
- `onSendPayload` 返回 `{ text, mentions, attachments }`

## 性能

- `createTimelineStore` 支持按帧合批
- `getTurnBlocks` 缓存、entry revision 增量更新
- 流式 Markdown 节流、滚动跟随合并
- Mermaid 动态 import、HTML iframe 与图片懒加载

## 文档

- [框架与扩展指南](docs/framework.md)
- [从旧版迁移](docs/migration.md)

## 开发

```sh
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## 字体与许可

HarmonyOS Sans SC 位于 `public/fonts/`，许可说明见 `public/fonts/NOTICE.txt`。
