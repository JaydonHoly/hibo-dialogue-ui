import { useMemo, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import {
  AssistantTurn,
  Banners,
  ChatHeader,
  CodeBlock,
  Conversation,
  EmptyState,
  Markdown,
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
  ShellTool,
  Shimmer,
  ToolCall,
  ToolPanel,
  Transcript,
  UserMessage,
  applyTranscriptEvent,
  createTranscript,
  type BlockedInfo,
  type SessionStatus,
  type ToolEntry,
  type TranscriptModel,
  type TurnEntry,
  type TurnEvent,
  type UserEntry,
} from "../src/index.ts";

const TS = "2026-12-19T12:00:00.000Z";

function liveTs(millisecondsAgo: number): string {
  return new Date(Date.now() - millisecondsAgo).toISOString();
}

const MARKDOWN_IMAGE_URL = "/demo-timeline.svg";

const ASSISTANT_REPLY_TEXT = `当前工作目录是空的。\n\n我用 \`dir /a\` 确认过了；加上 \`/a\` 后，隐藏项和系统项也会列出来。\n\n![对话时间轴示意图](${MARKDOWN_IMAGE_URL})`;

const DEMO_EVENTS: TurnEvent[] = [
  {
    seq: 1,
    type: "message.accepted",
    ts: "2026-12-19T12:00:00.000Z",
    turn_id: null,
    data: {
      message_id: "m1",
      text: "[当前工作目录：D:\\work\\demo]\n帮我看看当前目录，以及这两张图片。",
      attachments: [
        { name: "截图.png", artifact: "demo/screenshot.png" },
        { name: "动图.gif", artifact: "demo/anim.gif" },
      ],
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
      text: ASSISTANT_REPLY_TEXT,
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
  {
    seq: 8,
    type: "message.accepted",
    ts: liveTs(4_000),
    turn_id: null,
    data: {
      message_id: "m2",
      text: "再帮我看看 src/main.tsx 里有什么。",
      attachments: [],
    },
  },
  {
    seq: 9,
    type: "turn.started",
    ts: liveTs(3_000),
    turn_id: "t2",
    data: { trigger_message_id: "m2" },
  },
  {
    seq: 10,
    type: "model.delta",
    ts: liveTs(2_800),
    turn_id: "t2",
    data: {
      turn_id: "t2",
      step: 0,
      attempt: 1,
      reasoning: "先查看 src/main.tsx 的入口内容，再决定是否运行测试。",
    },
  },
  {
    seq: 11,
    type: "model.committed",
    ts: liveTs(2_500),
    turn_id: "t2",
    data: { step: 0, finish: "tool_calls", text: "我先读取文件。", tool_calls: [] },
  },
  {
    seq: 12,
    type: "tool.call",
    ts: liveTs(2_000),
    turn_id: "t2",
    data: { step: 0, call_id: "c2", name: "shell", args: { command: "npm test" } },
  },
  {
    seq: 13,
    type: "model.delta",
    ts: liveTs(800),
    turn_id: "t2",
    data: { turn_id: "t2", step: 1, attempt: 1, text: "正在整理文件内容" },
  },
  {
    seq: 14,
    type: "model.delta",
    ts: liveTs(300),
    turn_id: "t2",
    data: { turn_id: "t2", step: 1, attempt: 1, text: "，马上就好…" },
  },
];

function buildTranscript(): TranscriptModel {
  const transcript = createTranscript();
  for (const event of DEMO_EVENTS) applyTranscriptEvent(transcript, event);
  return transcript;
}

async function loadDemoAttachment(artifact: string): Promise<Blob> {
  const palettes = [
    ["#8ec5ff", "#e6f0ff", "#4d7c9e", "#2f5d7c"],
    ["#c9bcff", "#f0ecff", "#7b6bd6", "#5a4fae"],
    ["#a7e8c8", "#e9fbf2", "#3f9b72", "#2e7a59"],
  ];
  const hash = [...artifact].reduce((total, char) => total + char.charCodeAt(0), 0);
  const palette = palettes[hash % palettes.length] ?? palettes[0]!;
  const [skyTop, skyBottom, hill1, hill2] = palette;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset="1" stop-color="${skyBottom}"/></linearGradient></defs><rect width="320" height="200" fill="url(#sky)"/><circle cx="248" cy="54" r="24" fill="#ffd166"/><path d="M0 156 L76 92 L140 148 L198 106 L320 178 L320 200 L0 200 Z" fill="${hill1}"/><path d="M0 178 L96 128 L176 176 L260 140 L320 168 L320 200 L0 200 Z" fill="${hill2}"/><text x="300" y="190" font-size="9" text-anchor="end" fill="rgba(255,255,255,0.65)" font-family="sans-serif">${artifact}</text></svg>`;
  return new Blob([svg], { type: "image/svg+xml" });
}

const USER_SHORT: UserEntry = {
  kind: "user",
  messageId: "u-short",
  text: "帮我检查一下这个项目。",
  attachments: [],
  ts: TS,
};

const USER_LONG: UserEntry = {
  kind: "user",
  messageId: "u-long",
  text: [
    "第一段：这是一条超过三行的用户消息，用来演示自动折叠与“展开全部”。",
    "第二段：消息内容支持 **Markdown**，比如行内代码 `npm test` 和列表。",
    "- 要点一：折叠遮罩会渐隐底部内容。",
    "- 要点二：点击“展开全部”后显示完整高度。",
    "- 要点三：展开后还可以再次折叠。",
    "第三段：这一段保证内容高度确实超过三行。",
    "第四段：继续补充一些文字，让折叠效果更明显。",
  ].join("\n\n"),
  attachments: [],
  ts: TS,
};

const USER_ATTACHMENTS: UserEntry = {
  kind: "user",
  messageId: "u-attachments",
  text: "参考这些附件，帮我整理一份汇总。",
  attachments: [
    { name: "截图.png", artifact: "demo/screenshot.png" },
    { name: "方案.docx", artifact: "demo/plan.docx" },
    { name: "数据.xlsx", artifact: "demo/data.xlsx" },
    { name: "汇报.pptx", artifact: "demo/deck.pptx" },
    { name: "报告.pdf", artifact: "demo/report.pdf" },
    { name: "脚本.py", artifact: "demo/script.py" },
    { name: "main.ts", artifact: "demo/main.ts" },
    { name: "动图.gif", artifact: "demo/anim.gif" },
    { name: "录屏.mp4", artifact: "demo/demo.mp4" },
    { name: "归档.zip", artifact: "demo/archive.zip" },
    { name: "未知文件.bin", artifact: "demo/unknown.bin" },
  ],
  ts: TS,
};

const RUNNING_TOOL: ToolEntry = {
  callId: "tp-running",
  name: "read_file",
  args: { path: "src/index.ts" },
  step: 0,
  state: "running",
  ok: null,
  code: null,
  preview: null,
};

const READ_OK_TOOL: ToolEntry = {
  callId: "tp-read-ok",
  name: "read_file",
  args: { path: "src/index.ts" },
  step: 0,
  state: "ok",
  ok: true,
  code: "ok",
  preview:
    'import "streamdown/styles.css";\nimport "./styles/index.css";\n\nexport {\n  AssistantTurn,\n  Conversation,\n} from "./components/Conversation";',
};

const OK_TOOL: ToolEntry = {
  callId: "tp-ok",
  name: "shell",
  args: { command: "npm test" },
  step: 0,
  state: "ok",
  ok: true,
  code: "ok",
  preview: "3 tests passed",
};

const FAIL_TOOL: ToolEntry = {
  callId: "tp-fail",
  name: "http_request",
  args: { url: "https://example.invalid" },
  step: 0,
  state: "fail",
  ok: false,
  code: "E_NETWORK",
  preview: "连接超时",
};

const SHELL_RUNNING_TOOL: ToolEntry = {
  callId: "shell-running",
  name: "shell",
  args: { command: "npm install" },
  step: 0,
  state: "running",
  ok: null,
  code: null,
  preview: null,
};

const SHELL_OK_TOOL: ToolEntry = {
  callId: "shell-ok",
  name: "shell",
  args: { command: "npm test" },
  step: 0,
  state: "ok",
  ok: true,
  code: "ok",
  preview:
    '> hibo-dialogue-ui@0.1.0 test\n> node --test "test/**/*.test.mjs"\n\n# tests 3\n# pass 3\n# fail 0',
};

const SHELL_FAIL_TOOL: ToolEntry = {
  callId: "shell-fail",
  name: "shell",
  args: { command: "npm run build" },
  step: 0,
  state: "fail",
  ok: false,
  code: "E_EXIT_1",
  preview:
    "src/core/transcript.ts(12,5): error TS2322: Type 'string' is not assignable to type 'number'.",
};

const BLOCKED_INFO: BlockedInfo = {
  code: "rate_limited",
  message: "模型服务限流，请稍后重试",
  retryable: true,
};

const CODE_SAMPLE = `export interface TurnEvent {
  seq: number | null;
  type: string;
  ts?: string;
  turn_id?: string | null;
  data?: Record<string, unknown>;
}

export function applyTranscriptEvent(
  transcript: Transcript,
  event: TurnEvent,
): void {
  // 投影逻辑
}`;

const SECTION_NAV = [
  { id: "conversation", label: "Conversation" },
  { id: "transcript", label: "Transcript" },
  { id: "user-message", label: "UserMessage" },
  { id: "assistant-turn", label: "AssistantTurn" },
  { id: "tool-panel", label: "ToolPanel" },
  { id: "banners", label: "Banners" },
  { id: "header-empty", label: "ChatHeader / EmptyState" },
  { id: "markdown", label: "Markdown" },
  { id: "message-primitives", label: "Message" },
  { id: "tool-call", label: "ToolCall" },
  { id: "code-shimmer", label: "CodeBlock / Shimmer" },
];

function Section({
  id,
  title,
  description,
  tag,
  children,
}: {
  id: string;
  title: string;
  description: string;
  tag: string;
  children: React.ReactNode;
}) {
  return (
    <section className="showcase-section" id={id}>
      <div className="showcase-section-head">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <code className="showcase-tag">{tag}</code>
      </div>
      {children}
    </section>
  );
}

export function App() {
  const transcript = useMemo(buildTranscript, []);
  const emptyTranscript = useMemo(() => createTranscript(), []);
  const [status, setStatus] = useState<SessionStatus>("running");
  const [dark, setDark] = useState(false);
  const [notice, setNotice] = useState("");
  const [bannerNote, setBannerNote] = useState("—");
  const [copied, setCopied] = useState(false);

  const blockedInfo: BlockedInfo | null = status === "blocked" ? BLOCKED_INFO : null;

  const turns = useMemo(() => {
    const running: TurnEntry = {
      kind: "turn",
      turnId: "show-running",
      triggerMessageId: null,
      startedAt: new Date(Date.now() - 42_000).toISOString(),
      status: "running",
      tools: [
        {
          callId: "run-c1",
          name: "shell",
          args: { command: "npm test" },
          step: 0,
          state: "ok",
          ok: true,
          code: "ok",
          preview: "3 tests passed",
        },
      ],
      texts: { "0": "先跑一下测试。" },
      reasonings: { "0": "先运行测试确认当前状态。" },
      streaming: { step: 1, attempt: 1, text: "测试已通过，正在整理结论…" },
      streamingReasoning: null,
      blocked: null,
      end: null,
    };

    const thinking: TurnEntry = {
      kind: "turn",
      turnId: "show-thinking",
      triggerMessageId: null,
      startedAt: new Date(Date.now() - 9_000).toISOString(),
      status: "running",
      tools: [],
      texts: {},
      reasonings: {},
      streaming: null,
      streamingReasoning: {
        step: 0,
        attempt: 1,
        text: "用户想了解这个项目的功能。\n我先梳理事件投影、消息组件和工具面板的关系，再组织成清晰的回答…",
      },
      blocked: null,
      end: null,
    };

    const blocked: TurnEntry = {
      kind: "turn",
      turnId: "show-blocked",
      triggerMessageId: null,
      startedAt: TS,
      status: "blocked",
      tools: [],
      texts: { "0": "准备调用模型…" },
      reasonings: {},
      streaming: null,
      streamingReasoning: null,
      blocked: { code: "rate_limited", message: "模型服务限流，请稍后重试", retryable: true },
      end: null,
    };

    const canceled: TurnEntry = {
      kind: "turn",
      turnId: "show-canceled",
      triggerMessageId: null,
      startedAt: TS,
      status: "canceled",
      tools: [],
      texts: { "0": "已开始生成回答。" },
      reasonings: {},
      streaming: null,
      streamingReasoning: null,
      blocked: null,
      end: {
        status: "canceled",
        reason: "user_canceled",
        code: null,
        message: null,
        text: "",
      },
    };

    const failed: TurnEntry = {
      kind: "turn",
      turnId: "show-failed",
      triggerMessageId: null,
      startedAt: TS,
      status: "failed",
      tools: [],
      texts: {},
      reasonings: {},
      streaming: null,
      streamingReasoning: null,
      blocked: null,
      end: {
        status: "failed",
        reason: "tool_error",
        code: "E_TOOL_TIMEOUT",
        message: "工具执行超时",
        text: "",
      },
    };

    const completed: TurnEntry = {
      kind: "turn",
      turnId: "show-completed",
      triggerMessageId: null,
      startedAt: TS,
      status: "completed",
      tools: [
        {
          callId: "done-c1",
          name: "shell",
          args: { command: "dir /a" },
          step: 0,
          state: "ok",
          ok: true,
          code: "ok",
          preview: "0 个文件，0 字节",
        },
        {
          callId: "done-c2",
          name: "http_request",
          args: { url: "https://example.invalid" },
          step: 0,
          state: "fail",
          ok: false,
          code: "E_NETWORK",
          preview: "连接超时",
        },
      ],
      texts: {
        "1": "目录已经检查完了。",
        "2": "当前工作目录是空的。\n\n```ts\nconst answer = 42;\n```\n\n| 项目 | 结果 |\n| --- | --- |\n| 文件数 | 0 |\n| 大小 | 0 B |",
      },
      reasonings: {
        "1": "目录检查已经完成，先给出简要结论。",
        "2": "再用表格和代码块把结果整理得更清楚。",
      },
      streaming: null,
      streamingReasoning: null,
      blocked: null,
      end: {
        status: "completed",
        reason: "complete",
        code: null,
        message: null,
        text: "当前工作目录是空的。",
      },
    };

    return { thinking, running, blocked, canceled, failed, completed };
  }, []);

  async function copySample() {
    try {
      await navigator.clipboard.writeText("MessageResponse：复制成功");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      setNotice("已复制示例文本");
    } catch {
      setNotice("当前环境不支持剪贴板");
    }
  }

  return (
    <div className={dark ? "dark showcase-page" : "showcase-page"}>
      <header className="showcase-topbar">
        <div className="showcase-brand">
          <span className="showcase-logo">H</span>
          <div className="showcase-brand-text">
            <strong>hibo-dialogue-ui</strong>
            <span>组件总览 · 所有导出组件与状态预览</span>
          </div>
        </div>
        <button
          className="showcase-mode-toggle"
          type="button"
          onClick={() => setDark((value) => !value)}
        >
          {dark ? "切到浅色" : "深色预览"}
        </button>
      </header>

      <nav className="showcase-nav" aria-label="组件导航">
        {SECTION_NAV.map((item) => (
          <a href={`#${item.id}`} key={item.id}>
            {item.label}
          </a>
        ))}
      </nav>

      <main className="showcase-main">
        <Section
          id="conversation"
          title="Conversation"
          description="完整对话时间轴：标题、滚动容器、历史加载、空状态、阻塞横幅。下面用事件流实时投影出两条用户消息，第二条 turn 仍在运行。"
          tag="主容器"
        >
          <div className="showcase-toolbar">
            <span className="showcase-toolbar-label">会话状态 status</span>
            {(["idle", "running", "blocked", "unknown"] as const).map((item) => (
              <button
                aria-pressed={status === item}
                className="showcase-pill"
                key={item}
                onClick={() => setStatus(item)}
                type="button"
              >
                {item}
              </button>
            ))}
            <span className="showcase-toolbar-hint">切换到 blocked 可查看底部 Banners</span>
          </div>
          <div className="showcase-frame showcase-frame--conversation">
            <Conversation
              blockedInfo={blockedInfo}
              contextKey="showcase"
              hasMoreHistory={false}
              historyError={false}
              loadAttachment={loadDemoAttachment}
              loading={false}
              loadingOlder={false}
              onCancel={() => setStatus("idle")}
              onLoadOlder={() => undefined}
              onOpenAttachment={(artifact) => setNotice(`onOpenAttachment(${artifact})`)}
              onResume={() => setStatus("running")}
              status={status}
              title="对话时间轴 Demo"
              transcript={transcript}
              transcriptVersion={1}
            />
          </div>
        </Section>

        <Section
          id="transcript"
          title="Transcript"
          description="三种状态：loading 骨架屏、空状态（内嵌 EmptyState）、以及 loadingOlder 时顶部显示历史加载占位。"
          tag="时间轴列表"
        >
          <div className="showcase-grid showcase-grid--three">
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>loading</code>
                <span>骨架屏</span>
              </div>
              <div className="showcase-frame showcase-scroll">
                <Transcript
                  transcript={emptyTranscript}
                  loading
                  loadingOlder={false}
                  onOpenAttachment={(artifact) => setNotice(`onOpenAttachment(${artifact})`)}
                  loadAttachment={loadDemoAttachment}
                />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>entries.length === 0</code>
                <span>空状态</span>
              </div>
              <div className="showcase-frame showcase-scroll">
                <Transcript
                  transcript={emptyTranscript}
                  loading={false}
                  loadingOlder={false}
                  onOpenAttachment={(artifact) => setNotice(`onOpenAttachment(${artifact})`)}
                  loadAttachment={loadDemoAttachment}
                />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>loadingOlder</code>
                <span>历史加载中</span>
              </div>
              <div className="showcase-frame showcase-scroll">
                <Transcript
                  transcript={transcript}
                  loading={false}
                  loadingOlder
                  onOpenAttachment={(artifact) => setNotice(`onOpenAttachment(${artifact})`)}
                  loadAttachment={loadDemoAttachment}
                />
              </div>
            </div>
          </div>
        </Section>

        <Section
          id="user-message"
          title="UserMessage"
          description="普通消息、超过三行的自动折叠、以及统一的附件卡片。图片附件直接显示缩略图并支持灯箱（优先使用 preview/url，否则通过 loadAttachment 加载）；文件附件按扩展名显示图标与扩展名标签。鼠标悬停附件会显示“用默认工具打开”（按文件类型展示对应应用图标）和下载按钮。"
          tag="用户消息"
        >
          <div className="showcase-stack">
            <div className="showcase-item">
              <div className="showcase-item-head">
                <code>短消息</code>
              </div>
              <UserMessage
                entry={USER_SHORT}
                loadAttachment={loadDemoAttachment}
                onOpenAttachment={(artifact) => setNotice(`onOpenAttachment(${artifact})`)}
              />
            </div>
            <div className="showcase-item">
              <div className="showcase-item-head">
                <code>长消息 · 自动折叠</code>
              </div>
              <UserMessage
                entry={USER_LONG}
                loadAttachment={loadDemoAttachment}
                onOpenAttachment={(artifact) => setNotice(`onOpenAttachment(${artifact})`)}
              />
            </div>
            <div className="showcase-item">
              <div className="showcase-item-head">
                <code>附件 · image / gif / mp4 / word / excel / ppt / pdf / py / ts / zip / file</code>
              </div>
              <UserMessage
                entry={USER_ATTACHMENTS}
                loadAttachment={loadDemoAttachment}
                onOpenAttachment={(artifact) => setNotice(`onOpenAttachment(${artifact})`)}
              />
            </div>
          </div>
        </Section>

        <Section
          id="assistant-turn"
          title="AssistantTurn"
          description="覆盖思考中（流式 reasoning）、思考过程、running 计时与流式文本、blocked、canceled、failed、completed（含工具调用、Markdown 与复制按钮）等状态。"
          tag="助手回合"
        >
          <div className="showcase-stack">
            {(
              [
                ["thinking", turns.thinking],
                ["running", turns.running],
                ["blocked", turns.blocked],
                ["canceled", turns.canceled],
                ["failed", turns.failed],
                ["completed", turns.completed],
              ] as const
            ).map(([label, turn]) => (
              <div className="showcase-item" key={label}>
                <div className="showcase-item-head">
                  <code>{label}</code>
                  <span>turn.status = {turn.status}</span>
                </div>
                <AssistantTurn turn={turn} />
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="tool-panel"
          title="ToolPanel"
          description="ToolPanel 按工具名分流：shell 等命令行工具走 ShellTool（直接显示命令，输出按终端文本呈现），其他工具走 ToolCall（中文工具名 + 可读字段和结果，不展示原始 JSON）。点击标题可展开。"
          tag="工具面板"
        >
          <div className="showcase-stack">
            <div className="showcase-item">
              <div className="showcase-item-head">
                <code>ToolPanel · 折叠态</code>
                <span>点击展开查看 running / 已完成 / 失败</span>
              </div>
              <ToolPanel tools={[RUNNING_TOOL, READ_OK_TOOL, OK_TOOL, FAIL_TOOL]} />
            </div>
            <div className="showcase-item">
              <div className="showcase-item-head">
                <code>ShellTool · 运行效果</code>
                <span>running / ok / fail</span>
              </div>
              <div className="showcase-stack">
                <ShellTool defaultOpen tool={SHELL_RUNNING_TOOL} />
                <ShellTool defaultOpen tool={SHELL_OK_TOOL} />
                <ShellTool defaultOpen tool={SHELL_FAIL_TOOL} />
              </div>
            </div>
          </div>
        </Section>

        <Section
          id="banners"
          title="Banners"
          description="仅在 status === blocked 时渲染；点击取消/重试会触发对应回调（下方显示触发记录）。"
          tag="阻塞横幅"
        >
          <div className="showcase-frame showcase-frame--banners">
            <Banners
              blockedInfo={BLOCKED_INFO}
              onCancel={() => setBannerNote("onCancel 已触发")}
              onResume={() => setBannerNote("onResume 已触发")}
              status="blocked"
            />
          </div>
          <p className="showcase-note">最近触发：{bannerNote}</p>
        </Section>

        <Section
          id="header-empty"
          title="ChatHeader / EmptyState"
          description="标题栏在 title 为空时返回 null；EmptyState 支持默认标题、描述与自定义图标。"
          tag="标题与空状态"
        >
          <div className="showcase-grid showcase-grid--two">
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>ChatHeader</code>
              </div>
              <div className="showcase-frame showcase-frame--plain">
                <ChatHeader title="对话时间轴 Demo" />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>EmptyState · 默认</code>
              </div>
              <div className="showcase-frame showcase-frame--empty">
                <EmptyState />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>EmptyState · 自定义</code>
              </div>
              <div className="showcase-frame showcase-frame--empty">
                <EmptyState
                  description="发送一条消息开始新的对话"
                  icon={<span className="showcase-empty-icon">✦</span>}
                  title="有什么可以帮你？"
                />
              </div>
            </div>
          </div>
        </Section>

        <Section
          id="markdown"
          title="Markdown"
          description="基于 Streamdown，支持 GFM 表格、代码块、列表、CJK、Mermaid 图表与经净化的原始 HTML；```html 代码块在沙箱 iframe 中按浏览器方式渲染；streaming=true 用于流式态。"
          tag="Markdown 渲染"
        >
          <div className="showcase-grid showcase-grid--two">
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>streaming = false</code>
              </div>
              <div className="showcase-frame showcase-md">
                <Markdown text={"### 标题\n\n- 支持 **粗体**、`行内代码`\n- 支持 GFM 表格\n\n| 名称 | 值 |\n| --- | --- |\n| status | completed |\n| tools | 2 |\n\n```ts\nconst ok = true;\n```"} />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>streaming = true</code>
              </div>
              <div className="showcase-frame showcase-md">
                <Markdown streaming text={"正在流式输出：这是一段**未完成**的回答，后面还会有更多内容…"} />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>mermaid</code>
                <span>流程图</span>
              </div>
              <div className="showcase-frame showcase-md">
                <Markdown text={"```mermaid\nflowchart LR\n  A[用户消息] --> B[读取文件] --> C[生成回答]\n```"} />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>```html</code>
                <span>沙箱 iframe 浏览器式渲染</span>
              </div>
              <div className="showcase-frame showcase-md">
                <Markdown text={'```html\n<div style="font-family: sans-serif; padding: 16px; border-radius: 12px; background: linear-gradient(135deg, #eef4ff, #f6f0ff); color: #1d3b7a;">\n  <h3 style="margin: 0 0 8px; font-size: 16px;">浏览器式预览</h3>\n  <p style="margin: 0 0 10px; color: #475569; font-size: 13px;">这段 HTML 在沙箱 iframe 中渲染，内联样式与脚本都能生效。</p>\n  <button onclick="this.textContent = \'已点击\'" style="padding: 6px 12px; border: 0; border-radius: 8px; background: #4176e6; color: #fff; font-size: 12px; cursor: pointer;">点我试试</button>\n</div>\n```'} />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>markdown image</code>
                <span>![]() 直接加载地址</span>
              </div>
              <div className="showcase-frame showcase-md">
                <Markdown text={`![对话时间轴示意图](${MARKDOWN_IMAGE_URL})`} />
              </div>
            </div>
            <div className="showcase-cell">
              <div className="showcase-item-head">
                <code>raw HTML（净化）</code>
                <span>rehype-raw 渲染，脚本/iframe/style 等会被过滤</span>
              </div>
              <div className="showcase-frame showcase-md">
                <Markdown text={'<p>原始 HTML：支持 <strong>加粗</strong>、<a href="https://example.com">链接</a>、<kbd>Ctrl</kbd> 等安全标签。</p><details><summary>展开更多</summary><p><code>script</code>、<code>iframe</code>、<code>style</code> 会被过滤。</p></details>'} />
              </div>
            </div>
          </div>
        </Section>

        <Section
          id="message-primitives"
          title="Message 基础组件"
          description="Message / MessageContent / MessageResponse / MessageActions / MessageAction 的组合用法；操作按钮与助手回复一致，悬停或聚焦时显示。"
          tag="基础组件"
        >
          <div className="showcase-frame showcase-stack">
            <Message from="user">
              <MessageContent>这是 user 角色的 MessageContent 气泡。</MessageContent>
            </Message>
            <Message from="assistant">
              <MessageContent>
                <MessageResponse>
                  {"**MessageResponse** 渲染的 Markdown，支持 `行内代码` 与列表：\n\n1. 第一项\n2. 第二项"}
                </MessageResponse>
              </MessageContent>
              <MessageActions className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
                <MessageAction
                  label={copied ? "已复制" : "复制"}
                  onClick={copySample}
                  tooltip={copied ? "已复制" : "复制内容"}
                >
                  {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
                </MessageAction>
              </MessageActions>
            </Message>
          </div>
        </Section>

        <Section
          id="tool-call"
          title="ToolCall"
          description="ToolCall：非 shell 工具的易读展示（中文工具名、字段化参数、文本化结果与错误），支持运行中 / 已完成 / 失败三种状态。"
          tag="基础组件"
        >
          <div className="showcase-stack">
            <ToolCall defaultOpen tool={RUNNING_TOOL} />
            <ToolCall defaultOpen tool={READ_OK_TOOL} />
            <ToolCall defaultOpen tool={FAIL_TOOL} />
          </div>
        </Section>

        <Section
          id="code-shimmer"
          title="CodeBlock / Shimmer"
          description="Shiki 代码高亮（带行号）与流光文本。"
          tag="基础组件"
        >
          <div className="showcase-stack">
            <CodeBlock code={CODE_SAMPLE} language="ts" showLineNumbers />
            <div className="showcase-frame showcase-shimmer">
              <Shimmer duration={1.8}>正在思考…</Shimmer>
            </div>
          </div>
        </Section>
      </main>

      {notice ? (
        <div className="showcase-toast" role="status">
          <span>{notice}</span>
          <button aria-label="关闭提示" onClick={() => setNotice("")} type="button">
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
