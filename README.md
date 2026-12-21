# hibo-dialogue-ui

独立的对话时间轴 React UI SDK。只接收对话事件与转录数据，不依赖 hibo Agent 运行时、服务端 API 或宿主应用状态。

## 包含内容

- `Conversation`：对话时间轴容器，负责滚动、历史分页触发与状态横幅。
- `Transcript` / `AssistantTurn` / `UserMessage` / `Markdown`：消息与工具时间轴渲染。已发送的附件不显示操作按钮：点击图片打开灯箱、点击其他附件触发 `onOpenAttachment`。连续的思考（`model.delta.reasoning`）与工具调用合并为“执行过程”折叠区；工具输出增量（`tool.output.delta`）实时渲染。
- `AttachmentDraftList`：待发送附件列表，右上角删除按钮只删除已添加的附件；添加附件时显示加载动画。
- `Composer`：轻量对话输入框，模型与思考深度常驻可见并可切换；支持附件上传/移除、停止/插话、Enter 发送与 Shift+Enter 换行。宿主通过回调提供模型发现、模型/思考切换、附件上传与设置入口。
- `ToolPanel` / `ShellTool` / `ToolCall` / `ToolStatus`：自有工具展示基础组件。`ShellTool` 展示 shell 等命令行工具（直接显示 `$ 命令`，输出按终端文本呈现并支持流式增量）；`ToolCall` 展示其他工具（中文工具名、参数拆成字段、结果与错误文本化，不展示 JSON）；`ToolPanel` 按工具名自动分流；`ToolStatus` 展示运行状态。
- `EmptyState` / `Banners` / `ChatHeader`：空状态、阻塞横幅与标题。
- `createTranscript` / `applyTranscriptEvent`：把事件流投影为时间轴条目；组件只消费投影结果。
- `createTranscriptBatcher`：把高频 `model.delta` / `tool.output.delta` 按动画帧合并应用，减少宿主更新时间轴的次数。
- `Message` / `MessageResponse` / `CodeBlock` / `Shimmer` 等可复用基础组件。
- 内嵌 HarmonyOS Sans SC（Light / Regular）与主题样式。

## 开发

```sh
npm install
npm run dev      # 打开 demo，查看时间轴和状态效果
npm run typecheck
npm test
npm run build    # 输出 dist/index.js、dist/index.d.ts、dist/hibo-dialogue-ui.css
```

`demo/` 使用模拟事件数据展示完整时间轴，不依赖任何后端服务。

## 作为 SDK 使用

```tsx
import { Conversation, applyTranscriptEvent, createTranscript } from "hibo-dialogue-ui";
import "hibo-dialogue-ui/style.css";

const transcript = createTranscript();
for (const event of events) applyTranscriptEvent(transcript, event);
```

组件 props 见 `src/components/Conversation/Conversation.tsx`。事件输入类型见 `src/types.ts`。附件预览通过 `loadAttachment` 回调由宿主提供，查看附件通过 `onOpenAttachment(artifact)` 回调由宿主实现；删除已添加的附件通过可选的 `onRemoveAttachment(messageId, index, view)` 回调由宿主处理。SDK 不发起网络请求。

### 性能建议

- 高频事件使用 `createTranscriptBatcher` 合批后再更新 `transcriptVersion`：

```ts
const batcher = createTranscriptBatcher(transcript, () => {
  setTranscriptVersion((version) => version + 1);
});
for await (const event of stream) batcher.push(event);
// 卸载时 batcher.dispose()
```

- SDK 内部已做：`TurnEntry.revision` 增量 memo（仅变化的 turn 重渲染）、`getTurnBlocks` 缓存、流式 Markdown 50ms 节流、滚动跟随 rAF 合并、Mermaid 动态 import、HTML iframe 与图片懒加载。
- 宿主传入的回调（`onOpenAttachment`、`loadAttachment` 等）尽量用 `useCallback` 保持引用稳定，便于 `UserMessage` memo 生效。

## 字体与许可

HarmonyOS Sans SC 字体文件位于 `public/fonts/`，许可说明见 `public/fonts/NOTICE.txt`。
