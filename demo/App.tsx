import { useMemo, useState } from "react";
import {
  Conversation,
  applyTranscriptEvent,
  createTranscript,
  type BlockedInfo,
  type SessionStatus,
  type TranscriptModel,
  type TurnEvent,
} from "../src/index.ts";

const DEMO_EVENTS: TurnEvent[] = [
  {
    seq: 1,
    type: "message.accepted",
    ts: "2026-12-19T12:00:00.000Z",
    turn_id: null,
    data: {
      message_id: "m1",
      text: "[当前工作目录：D:\\work\\demo]\n帮我看看当前目录都有什么",
      attachments: [],
    },
  },
  {
    seq: 2,
    type: "turn.started",
    ts: "2026-12-19T12:00:00.100Z",
    turn_id: "t1",
    data: { trigger_message_id: "m1" },
  },
  {
    seq: 3,
    type: "model.committed",
    ts: "2026-12-19T12:00:01.000Z",
    turn_id: "t1",
    data: { step: 0, finish: "tool_calls", text: "", tool_calls: [] },
  },
  {
    seq: 4,
    type: "tool.call",
    ts: "2026-12-19T12:00:01.050Z",
    turn_id: "t1",
    data: { step: 0, call_id: "c1", name: "shell", args: { command: "dir /a" } },
  },
  {
    seq: 5,
    type: "tool.result",
    ts: "2026-12-19T12:00:01.200Z",
    turn_id: "t1",
    data: {
      step: 0,
      call_id: "c1",
      ok: true,
      code: "ok",
      preview: "0 个文件，0 字节",
    },
  },
  {
    seq: 6,
    type: "model.committed",
    ts: "2026-12-19T12:00:02.000Z",
    turn_id: "t1",
    data: {
      step: 1,
      finish: "normal",
      text: "当前工作目录是空的。\n\n我用 `dir /a` 确认过了；加上 `/a` 后，隐藏项和系统项也会列出来。",
      tool_calls: [],
    },
  },
  {
    seq: 7,
    type: "turn.ended",
    ts: "2026-12-19T12:00:02.100Z",
    turn_id: "t1",
    data: { status: "completed", reason: "complete", text: "当前工作目录是空的。" },
  },
];

function buildTranscript(): TranscriptModel {
  const transcript = createTranscript();
  for (const event of DEMO_EVENTS) applyTranscriptEvent(transcript, event);
  return transcript;
}

export function App() {
  const transcript = useMemo(buildTranscript, []);
  const [status, setStatus] = useState<SessionStatus>("idle");
  const blockedInfo: BlockedInfo | null =
    status === "blocked"
      ? { code: "rate_limited", message: "模型服务限流，稍后重试", retryable: true }
      : null;

  return (
    <div className="demo-page">
      <div className="demo-shell">
        <div className="demo-toolbar">
          <span>状态预览</span>
          {(["idle", "running", "blocked"] as const).map((item) => (
            <button
              aria-pressed={status === item}
              key={item}
              onClick={() => setStatus(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
        <Conversation
          blockedInfo={blockedInfo}
          contextKey="demo"
          hasMoreHistory={false}
          historyError={false}
          loadAttachment={async () => new Blob()}
          loading={false}
          loadingOlder={false}
          onCancel={() => setStatus("idle")}
          onLoadOlder={() => undefined}
          onOpenAttachment={() => undefined}
          onResume={() => undefined}
          status={status}
          title="对话时间轴 Demo"
          transcript={transcript}
          transcriptVersion={1}
        />
      </div>
    </div>
  );
}
