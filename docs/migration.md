# 从旧版迁移

## 旧版路径（2.0 起从 hibo 子路径引入）

```tsx
import {
  Conversation,
  applyTranscriptEvent,
  createTranscript,
  createTranscriptBatcher,
} from "hibo-dialogue-ui/hibo";
import "hibo-dialogue-ui/style.css";

const transcript = createTranscript();
const batcher = createTranscriptBatcher(transcript, () => {
  setTranscriptVersion((v) => v + 1);
});

for await (const event of stream) batcher.push(event);

<Conversation
  contextKey="session-1"
  title="对话"
  status={status}
  transcript={transcript}
  transcriptVersion={transcriptVersion}
  loading={false}
  loadingOlder={false}
  historyError={false}
  hasMoreHistory={false}
  blockedInfo={null}
  onCancel={cancel}
  onResume={resume}
  onLoadOlder={loadOlder}
  onOpenAttachment={openAttachment}
  loadAttachment={loadAttachment}
/>;
```

旧版组件与 `applyTranscriptEvent` 系列仍保留，但 2.0 起全部位于 `hibo-dialogue-ui/hibo`，根入口 `hibo-dialogue-ui` 只导出通用时间轴框架。建议新项目使用中立模型。

## 新路径：Store + hibo 适配器

```tsx
import {
  TimelineProvider,
  TimelineChat,
  createTimelineStore,
} from "hibo-dialogue-ui";
import { createHiboAdapter } from "hibo-dialogue-ui/hibo";
import "hibo-dialogue-ui/style.css";

const store = createTimelineStore();
const adapter = createHiboAdapter({ store });

// 事件流
for await (const event of stream) {
  adapter.push(event);
  // 非 delta 事件可 flush 保证顺序
}

<TimelineProvider locale="zh-CN">
  <TimelineChat
    store={store}
    title="对话"
    status={status}
    blockedInfo={blockedInfo}
    onCancel={cancel}
    onResume={resume}
    onLoadOlder={loadOlder}
    composer={<Composer ... />}
  />
</TimelineProvider>;
```

切换会话时调用 `adapter.reset()`；组件卸载时 `adapter.dispose()`。

## 手动构造数据（不依赖 hibo）

```tsx
const store = createTimelineStore([
  { kind: "user", id: "u1", text: "你好" },
  {
    kind: "assistant",
    id: "a1",
    status: "completed",
    blocks: [
      { kind: "thinking", id: "th1", text: "..." },
      { kind: "text", id: "t1", text: "你好！" },
    ],
  },
]);
```

## 旧组件对照

| 旧版 | 新版 |
| --- | --- |
| `createTranscript` + `applyTranscriptEvent` | `createTimelineStore` + `createHiboAdapter` |
| `Conversation` | `TimelineChat`（或 `Timeline` + 自定义布局） |
| `Transcript` | `Timeline` |
| `AssistantTurn / UserMessage` | `components.AssistantEntry / UserEntry` 或默认渲染 |
| `ToolPanel` 按名称分流 | `toolRenderers` / `renderTool` |
| 固定中文文案 | `locale` + `labels` |
| 固定样式 | `classNames` + CSS tokens + `theme` |
| `Composer` 静态菜单 | `mentionSource / commandSource` 异步搜索 + `onSendPayload` |

## 兼容性说明

- 2.0.0 起根入口只导出通用框架 API
  - 通用：`Timeline`, `TimelineChat`, `TimelineProvider`, `DeliverablesBlock`, `DeliverableBrowser`, `Composer`, `createTimelineStore`, `useTimelineStore`, `TimelineModel` 等
  - hibo：`createHiboAdapter`, `hiboTranscriptToTimeline`, 旧版 `Conversation / Transcript / applyTranscriptEvent` 等全部通过 `hibo-dialogue-ui/hibo` 引入
- 旧 `Transcript` 结构与 `TurnEvent` 类型不变，仅迁移了导入路径
- 子路径 `hibo-dialogue-ui/hibo`、`hibo-dialogue-ui/composer` 可按需引入；样式仍统一导入 `hibo-dialogue-ui/style.css`
- 从 1.x 升级时，把 hibo 专用的导入从 `"hibo-dialogue-ui"` 改为 `"hibo-dialogue-ui/hibo"` 即可
