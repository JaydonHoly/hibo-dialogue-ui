import { useMemo, useState } from "react";
import {
  AppWindowIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  FolderIcon,
  FolderOpenIcon,
  MessageSquareIcon,
  PlugIcon,
  SparklesIcon,
} from "lucide-react";
import {
  AttachmentDraftList,
  CodeBlock,
  Composer,
  EmptyState,
  Markdown,
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
  Shimmer,
  TimelineChat,
  TimelineProvider,
  createTimelineStore,
  type AttachmentDraftItem,
  type ComposerAttachment,
  type ComposerMenuGroup,
  type ComposerModelOption,
  type ComposerThinkingOption,
  type TimelineEntry,
  type TimelineStore,
} from "../src/index.ts";
import {
  AssistantTurn,
  Banners,
  ChatHeader,
  Conversation,
  ShellTool,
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
} from "../src/entries/hibo.ts";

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
    data: { step: 0, finish: "tool_calls", text: "", tool_calls: [] },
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
    type: "tool.output.delta",
    ts: liveTs(1_700),
    turn_id: "t2",
    data: {
      turn_id: "t2",
      step: 0,
      call_id: "c2",
      stream: "stdout",
      text: "> hibo-dialogue-ui@0.1.0 test\n",
    },
  },
  {
    seq: 14,
    type: "tool.output.delta",
    ts: liveTs(1_400),
    turn_id: "t2",
    data: {
      turn_id: "t2",
      step: 0,
      call_id: "c2",
      stream: "stdout",
      text: '> node --test "test/**/*.test.mjs"\n',
    },
  },
  {
    seq: 15,
    type: "model.delta",
    ts: liveTs(800),
    turn_id: "t2",
    data: { turn_id: "t2", step: 1, attempt: 1, text: "正在整理文件内容" },
  },
  {
    seq: 16,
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
  output: "",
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
  output: "",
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
  output: "",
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
  output: "",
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
  output: "added 128 packages, and audited 129 packages in 3.2s\n",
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
  output: "",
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
  output: "",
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
  { id: "attachment-drafts", label: "添加附件" },
  { id: "composer", label: "Composer" },
  { id: "framework", label: "Framework" },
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

const INITIAL_DRAFTS: AttachmentDraftItem[] = [
  {
    id: "draft-img",
    attachment: { name: "截图.png", artifact: "demo/draft-shot.png" },
    uploading: true,
  },
  { id: "draft-docx", attachment: { name: "方案.docx", artifact: "demo/draft-plan.docx" } },
  { id: "draft-mp4", attachment: { name: "演示.mp4", artifact: "demo/draft-demo.mp4" } },
  { id: "draft-zip", attachment: { name: "资料.zip", artifact: "demo/draft-archive.zip" } },
];

function DraftAttachmentsDemo() {
  const [items, setItems] = useState<AttachmentDraftItem[]>(INITIAL_DRAFTS);

  function remove(id: string) {
    setItems((previous) => {
      const target = previous.find((item) => item.id === id);
      const attachment = target?.attachment as { preview?: unknown } | undefined;
      if (
        attachment &&
        typeof attachment.preview === "string" &&
        attachment.preview.startsWith("blob:")
      ) {
        URL.revokeObjectURL(attachment.preview);
      }
      return previous.filter((item) => item.id !== id);
    });
  }

  async function addFiles(files: File[]) {
    let counter = 0;
    const added: AttachmentDraftItem[] = files.map((file) => {
      counter += 1;
      const id = `draft-${Date.now()}-${counter}`;
      const preview = file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null;
      return {
        id,
        attachment: preview ? { name: file.name, preview } : { name: file.name },
        uploading: true,
      };
    });
    setItems((previous) => [...previous, ...added]);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setItems((previous) =>
      previous.map((item) =>
        added.some((entry) => entry.id === item.id) ? { ...item, uploading: false } : item,
      ),
    );
  }

  return (
    <div className="showcase-frame">
      <AttachmentDraftList
        items={items}
        loadAttachment={loadDemoAttachment}
        onAddFiles={addFiles}
        onRemove={remove}
      />
      <p className="showcase-note">
        点击“添加附件”选择文件：新附件先显示加载动画，完成后显示缩略图/图标；右上角 × 删除的是添加的附件。
      </p>
    </div>
  );
}

const COMPOSER_MODELS: ComposerModelOption[] = [
  { id: "deepseek-flash" },
  { id: "deepseek-reasoner" },
  { id: "claude-sonnet-4" },
  { id: "gpt-5-mini" },
];

const COMPOSER_THINKING: ComposerThinkingOption[] = [
  { value: "off", label: "关闭" },
  { value: "minimal", label: "极低" },
  { value: "low", label: "低" },
  { value: "medium", label: "中" },
  { value: "high", label: "高" },
  { value: "xhigh", label: "超高" },
  { value: "max", label: "最高" },
];

const COMPOSER_MENTION_GROUPS: ComposerMenuGroup[] = [
  {
    id: "sessions",
    label: "会话",
    items: [
      {
        id: "session-plan",
        label: "整理方案讨论",
        description: "当前工作区 · 5 分钟前",
        icon: <MessageSquareIcon className="size-3.5" />,
      },
      {
        id: "session-quarter",
        label: "季度数据汇总",
        description: "默认目录 · 昨天",
        icon: <MessageSquareIcon className="size-3.5" />,
      },
    ],
  },
  {
    id: "workspaces",
    label: "工作区",
    items: [
      {
        id: "workspace-default",
        label: "默认目录",
        description: "D:\\work\\default",
        icon: <FolderIcon className="size-3.5" />,
      },
      {
        id: "workspace-sdk",
        label: "hibo-dialogue-ui",
        description: "D:\\Personal\\01-Codes\\hibo-dialogue-ui",
        icon: <FolderIcon className="size-3.5" />,
      },
    ],
  },
];

const COMPOSER_COMMAND_GROUPS: ComposerMenuGroup[] = [
  {
    id: "skills",
    label: "技能",
    items: [
      {
        id: "skill-report",
        label: "report",
        description: "生成结构化汇总报告",
        icon: <SparklesIcon className="size-3.5" />,
      },
      {
        id: "skill-review",
        label: "review",
        description: "审查代码改动与风险",
        icon: <SparklesIcon className="size-3.5" />,
      },
    ],
  },
  {
    id: "mcp",
    label: "MCP",
    items: [
      {
        id: "mcp-search",
        label: "web_search",
        description: "联网搜索",
        icon: <PlugIcon className="size-3.5" />,
      },
      {
        id: "mcp-browser",
        label: "browser",
        description: "浏览器自动化",
        icon: <PlugIcon className="size-3.5" />,
      },
    ],
  },
];

function ComposerShowcase() {
  const [value, setValue] = useState("");
  const [model, setModel] = useState("deepseek-flash");
  const [thinking, setThinking] = useState("medium");
  const [running, setRunning] = useState(false);
  const [lastContext, setLastContext] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([
    {
      id: "demo-image",
      name: "时间轴预览.svg",
      size: 1654,
      preview: "/demo-timeline.svg",
    },
    { id: "demo-doc", name: "方案说明.docx", size: 34816 },
    { id: "demo-sheet", name: "季度数据.xlsx", size: 182620 },
  ]);

  function attachFiles(files: File[]) {
    const added: ComposerAttachment[] = files.map((file, index) => ({
      id: `composer-${Date.now()}-${index}`,
      name: file.name,
      size: file.size,
      preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      uploading: true,
    }));
    setAttachments((previous) => [...previous, ...added]);
    window.setTimeout(() => {
      setAttachments((previous) =>
        previous.map((item) =>
          added.some((entry) => entry.id === item.id)
            ? { ...item, uploading: false }
            : item,
        ),
      );
    }, 900);
  }

  async function switchModel(next: string) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    setModel(next);
    return { ok: true };
  }

  async function switchThinking(next: string) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    setThinking(next);
    return { ok: true };
  }

  return (
    <div className="showcase-frame">
      <Composer
        value={value}
        onChange={setValue}
        onSend={() => {
          setValue("");
          setAttachments([]);
          setRunning(true);
          window.setTimeout(() => setRunning(false), 3000);
        }}
        onStop={() => setRunning(false)}
        running={running}
        attachments={attachments}
        loadAttachment={loadDemoAttachment}
        onOpenAttachment={() => undefined}
        onAttachFiles={attachFiles}
        onRemoveAttachment={(id) =>
          setAttachments((previous) => previous.filter((item) => item.id !== id))
        }
        model={model}
        modelConfigured
        onDiscoverModels={async () => ({ ok: true, models: COMPOSER_MODELS })}
        onSwitchModel={switchModel}
        thinking={thinking}
        thinkingOptions={COMPOSER_THINKING}
        onSwitchThinking={switchThinking}
        onOpenSettings={() => undefined}
        mentionGroups={COMPOSER_MENTION_GROUPS}
        commandGroups={COMPOSER_COMMAND_GROUPS}
        onContextSelect={(selection) =>
          setLastContext(`${selection.trigger}${selection.item.label}`)
        }
      />
      <p className="showcase-note">
        轻量输入框：输入 @ 选择会话/工作区，输入 / 选择技能/MCP；支持键盘上下选择、Enter/Tab 确认、Esc 关闭
        {lastContext ? `；最近选择：${lastContext}` : ""}。
      </p>
    </div>
  );
}

const COVERAGE_PREVIEW_URL = `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Coverage Report</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px; background: #f7f8fb; color: #111827; font-family: ui-sans-serif, system-ui, "Segoe UI", sans-serif; }
  .sheet { max-width: 720px; margin: 0 auto; }
  .badge { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; background: #dcfce7; color: #166534; font-size: 12px; font-weight: 600; padding: 4px 10px; }
  h1 { margin: 14px 0 6px; font-size: 24px; letter-spacing: -0.02em; }
  p { margin: 0; color: #6b7280; font-size: 13px; line-height: 1.6; }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 22px; }
  .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04); }
  .label { color: #6b7280; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; }
  .value { margin-top: 8px; font-size: 26px; font-weight: 700; letter-spacing: -0.03em; }
  .panel { margin-top: 14px; padding: 18px; background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; }
  .row { display: flex; align-items: center; gap: 12px; margin-top: 14px; font-size: 12px; }
  .row:first-of-type { margin-top: 0; }
  .row .name { width: 120px; flex-shrink: 0; color: #4b5563; }
  .track { height: 8px; flex: 1; border-radius: 999px; background: #eef2f7; overflow: hidden; }
  .fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #60a5fa, #2563eb); }
  .pct { width: 40px; text-align: right; color: #6b7280; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
  <div class="sheet">
    <span class="badge">● 全部通过</span>
    <h1>测试覆盖率报告</h1>
    <p>由 hibo-dialogue-ui 浏览器查看区渲染 · reports/coverage-report.md</p>
    <div class="grid">
      <div class="card"><div class="label">Tests</div><div class="value">54</div></div>
      <div class="card"><div class="label">Coverage</div><div class="value">78%</div></div>
      <div class="card"><div class="label">Files</div><div class="value">42</div></div>
    </div>
    <div class="panel">
      <div class="row"><span class="name">src/core</span><span class="track"><span class="fill" style="width: 92%"></span></span><span class="pct">92%</span></div>
      <div class="row"><span class="name">src/components</span><span class="track"><span class="fill" style="width: 81%"></span></span><span class="pct">81%</span></div>
      <div class="row"><span class="name">src/adapters</span><span class="track"><span class="fill" style="width: 68%"></span></span><span class="pct">68%</span></div>
    </div>
  </div>
</body>
</html>`)}`;

const FRAMEWORK_ENTRIES: TimelineEntry[] = [
  {
    kind: "user",
    id: "fw-u1",
    text: "帮我分析一下测试覆盖情况，并生成一份报告。",
    createdAt: "2026-12-21T10:00:00.000Z",
  },
  {
    kind: "assistant",
    id: "fw-a1",
    status: "completed",
    createdAt: "2026-12-21T10:00:01.000Z",
    blocks: [
      {
        kind: "thinking",
        id: "fw-th1",
        text: "先扫描 tests 目录，再运行覆盖率统计。",
      },
      {
        kind: "tools",
        id: "fw-tools1",
        tools: [
          {
            id: "fw-tool1",
            name: "coverage_scan",
            status: "ok",
            args: { path: "tests" },
            preview: "覆盖 42 个文件",
          },
          {
            id: "fw-tool2",
            name: "shell",
            status: "ok",
            args: { command: "npm test -- --coverage" },
            output: "Tests: 54 passed\nCoverage: 78%",
          },
        ],
      },
      {
        kind: "text",
        id: "fw-text1",
        text: "测试覆盖情况已经整理完成：**54 个测试全部通过**，整体覆盖率 **78%**。\n\n已生成以下文件：\n\n- [查看覆盖率报告](preview://reports/coverage-report.md)\n- [查看时间轴预览](preview://reports/timeline-preview.svg)",
      },
      {
        kind: "custom",
        id: "fw-metric",
        type: "metric",
        data: { label: "测试覆盖率", value: "78%" },
      },
      {
        kind: "deliverables",
        id: "fw-deliverables",
        items: [
          {
            id: "fw-d1",
            name: "coverage-report.md",
            path: "reports/coverage-report.md",
            change: "created",
            mediaType: "text/markdown",
            previewUrl: COVERAGE_PREVIEW_URL,
          },
          {
            id: "fw-d2",
            name: "timeline-preview.svg",
            path: "reports/timeline-preview.svg",
            change: "modified",
            preview: "/demo-timeline.svg",
            previewUrl: "/demo-timeline.svg",
            mediaType: "image/svg+xml",
          },
        ],
      },
    ],
  },
  {
    kind: "system",
    id: "fw-sys1",
    text: "这是手写的中立 TimelineModel，不依赖 hibo 事件；工具、block、交付物与文案均可扩展。",
    level: "info",
  },
];

function FrameworkComposer({ store }: { store: TimelineStore }) {
  const [value, setValue] = useState("");
  const mentionSource = async (query: string): Promise<ComposerMenuGroup[]> => {
    await new Promise((resolve) => setTimeout(resolve, 120));
    const q = query.trim().toLowerCase();
    const groups: ComposerMenuGroup[] = [
      {
        id: "sessions",
        label: "会话",
        items: [
          { id: "fw-s1", label: "整理方案讨论", description: "当前工作区 · 5 分钟前" },
          { id: "fw-s2", label: "季度数据汇总", description: "默认目录 · 昨天" },
        ],
      },
      {
        id: "workspaces",
        label: "工作区",
        items: [
          { id: "fw-w1", label: "默认目录", description: "D:\\work\\default" },
          {
            id: "fw-w2",
            label: "hibo-dialogue-ui",
            description: "D:\\Personal\\01-Codes\\hibo-dialogue-ui",
          },
        ],
      },
    ];
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            !q ||
            [item.label, item.description ?? ""].some((value) =>
              value.toLowerCase().includes(q),
            ),
        ),
      }))
      .filter((group) => group.items.length > 0);
  };
  const commandSource = async (query: string): Promise<ComposerMenuGroup[]> => {
    await new Promise((resolve) => setTimeout(resolve, 120));
    const q = query.trim().toLowerCase();
    const groups: ComposerMenuGroup[] = [
      {
        id: "skills",
        label: "技能",
        items: [
          { id: "fw-skill-report", label: "report", description: "生成结构化汇总报告" },
          { id: "fw-skill-review", label: "review", description: "审查代码改动与风险" },
        ],
      },
      {
        id: "mcp",
        label: "MCP",
        items: [
          { id: "fw-mcp-search", label: "web_search", description: "联网搜索" },
          { id: "fw-mcp-browser", label: "browser", description: "浏览器自动化" },
        ],
      },
    ];
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            !q ||
            [item.label, item.description ?? ""].some((value) =>
              value.toLowerCase().includes(q),
            ),
        ),
      }))
      .filter((group) => group.items.length > 0);
  };
  return (
    <Composer
      value={value}
      onChange={setValue}
      onSend={() => undefined}
      mentionSource={mentionSource}
      commandSource={commandSource}
      onSendPayload={(payload) => {
        const text = payload.text.trim();
        if (!text) return;
        const entries = store.getSnapshot().model.entries;
        store.setEntries([
          ...entries,
          {
            kind: "user",
            id: `fw-u-${Date.now()}`,
            text,
            createdAt: new Date().toISOString(),
          },
        ]);
        setValue("");
      }}
    />
  );
}

function FrameworkShowcase() {
  const [store] = useState(() =>
    createTimelineStore(FRAMEWORK_ENTRIES, { batching: false }),
  );
  const [event, setEvent] = useState("—");

  return (
    <div className="space-y-2">
      <div className="h-[520px] overflow-hidden rounded-xl border border-border/60 bg-background">
        <TimelineProvider
          locale="zh-CN"
          theme="light"
          labels={{ deliverables: "生成文件", completed: "执行成功" }}
          toolRenderers={{
            coverage_scan: (tool) => (
              <div className="flex items-center gap-2 rounded-md border border-border/50 bg-background px-2 py-1.5 text-xs">
                <span className="grid size-5 place-items-center rounded bg-violet-500/10 text-[10px] font-semibold text-violet-600">
                  C
                </span>
                <span className="font-medium">覆盖率扫描</span>
                <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground/60">
                  {String((tool.args as { path?: string } | undefined)?.path ?? "")}
                </span>
                <span
                  className={
                    tool.status === "error" ? "text-destructive" : "text-emerald-600"
                  }
                >
                  {tool.status === "ok"
                    ? "已完成"
                    : tool.status === "running"
                      ? "执行中"
                      : "失败"}
                </span>
              </div>
            ),
          }}
          renderBlock={(block) => {
            if (block.kind === "custom" && block.type === "metric") {
              const data = block.data as { label?: string; value?: string } | undefined;
              return (
                <div className="flex items-center gap-3 rounded-lg border border-blue-500/15 bg-blue-500/5 px-3 py-2">
                  <span className="text-[11px] text-muted-foreground">{data?.label}</span>
                  <span className="text-lg font-semibold text-blue-600">{data?.value}</span>
                  <span className="text-[10px] text-muted-foreground/60">
                    由 renderBlock 自定义
                  </span>
                </div>
              );
            }
            return undefined;
          }}
          onOpenDeliverable={(item) =>
            setEvent(`onOpenDeliverable(${item.path ?? item.name})`)
          }
          onOpenDeliverableExternal={(item) =>
            setEvent(`用默认应用打开 ${item.name}`)
          }
          onDownloadDeliverable={(item) => setEvent(`下载 ${item.name}`)}
          deliverableActions={[
            {
              id: "browser",
              label: "在浏览器中打开",
              icon: <ExternalLinkIcon className="size-3.5" />,
              onSelect: (item) => setEvent(`在浏览器中打开 ${item.name}`),
            },
            {
              id: "reveal",
              label: "在文件资源管理器中显示",
              icon: <FolderOpenIcon className="size-3.5" />,
              onSelect: (item) => setEvent(`在文件资源管理器中显示 ${item.name}`),
            },
            {
              id: "openWith",
              label: "用其他应用打开…",
              icon: <AppWindowIcon className="size-3.5" />,
              onSelect: (item) => setEvent(`用其他应用打开 ${item.name}`),
            },
          ]}
          fileBrowser={{
            enabled: true,
            resolveUrl: (file) => file.previewUrl ?? "",
            resolveLink: (href) => {
              const path = href.replace(/^preview:\/\//, "").replace(/^\.\//, "");
              if (path.includes("coverage-report")) {
                return {
                  url: COVERAGE_PREVIEW_URL,
                  title: "coverage-report.md",
                  path: "reports/coverage-report.md",
                };
              }
              if (path.includes("timeline-preview")) {
                return {
                  url: "/demo-timeline.svg",
                  title: "timeline-preview.svg",
                  path: "reports/timeline-preview.svg",
                };
              }
              return null;
            },
            onOpenExternal: (url) =>
              setEvent(`onOpenExternal(${url.slice(0, 42)}…)`),
            onUnresolvedLink: (href) => setEvent(`onUnresolvedLink(${href})`),
          }}
          slots={{
            header: (
              <header className="flex h-12 shrink-0 items-center justify-between border-b border-border/40 px-5">
                <span className="text-sm font-medium text-foreground/90">
                  通用时间轴 · 手写 TimelineModel
                </span>
                <span className="text-[11px] text-muted-foreground/60">
                  自定义工具 / Block / 交付物 / Composer
                </span>
              </header>
            ),
            composer: <FrameworkComposer store={store} />,
          }}
        >
          <TimelineChat store={store} title="通用时间轴" status="idle" className="h-full" />
        </TimelineProvider>
      </div>
      <p className="showcase-note">
        中立 TimelineModel + TimelineStore + TimelineProvider + TimelineChat：支持自定义工具渲染器、
        自定义 block、交付物、标题槽位、Composer 异步 @ / 搜索与 onSendPayload。
        点击交付物卡片或正文中的交付物链接，会在内嵌浏览器查看区打开预览。{event}
      </p>
    </div>
  );
}

export function App() {
  const [transcript, setTranscript] = useState<TranscriptModel>(() => buildTranscript());
  const [transcriptVersion, setTranscriptVersion] = useState(1);
  const emptyTranscript = useMemo(() => createTranscript(), []);
  const [status, setStatus] = useState<SessionStatus>("running");
  const [dark, setDark] = useState(false);
  const [notice, setNotice] = useState("");
  const [bannerNote, setBannerNote] = useState("—");
  const [copied, setCopied] = useState(false);
  const [showcaseAttachments, setShowcaseAttachments] = useState<unknown[]>(
    USER_ATTACHMENTS.attachments,
  );

  function removeAttachment(messageId: string, index: number) {
    setTranscript((previous) => ({
      entries: previous.entries.map((entry) =>
        entry.kind === "user" && entry.messageId === messageId
          ? {
              ...entry,
              attachments: entry.attachments.filter(
                (_, itemIndex) => itemIndex !== index,
              ),
            }
          : entry,
      ),
    }));
    setTranscriptVersion((value) => value + 1);
  }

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
          output: "",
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
          output: "",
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
          output: "",
        },
      ],
      texts: {
        "1": "目录已经检查完了。\n\n当前工作目录是空的。\n\n```ts\nconst answer = 42;\n```\n\n| 项目 | 结果 |\n| --- | --- |\n| 文件数 | 0 |\n| 大小 | 0 B |",
      },
      reasonings: {
        "0": "先查看当前目录里有哪些文件。",
        "1": "目录为空，用代码块和表格把结果整理清楚。",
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
              onRemoveAttachment={removeAttachment}
              onResume={() => setStatus("running")}
              status={status}
              title="对话时间轴 Demo"
              transcript={transcript}
              transcriptVersion={transcriptVersion}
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
          description="普通消息、超过三行的自动折叠、以及统一的附件卡片。图片附件直接显示缩略图并支持灯箱（优先使用 preview/url，否则通过 loadAttachment 加载）；文件附件按扩展名显示图标与扩展名标签。已发送的附件不显示查看/下载按钮：点击图片打开灯箱、点击其他附件触发 onOpenAttachment；鼠标悬停附件右上角显示删除按钮（由 onRemoveAttachment 回调移除）。"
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
                entry={{ ...USER_ATTACHMENTS, attachments: showcaseAttachments }}
                loadAttachment={loadDemoAttachment}
                onOpenAttachment={(artifact) => setNotice(`onOpenAttachment(${artifact})`)}
                onRemoveAttachment={(_messageId, index) =>
                  setShowcaseAttachments((previous) =>
                    previous.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              />
            </div>
          </div>
        </Section>

        <Section
          id="attachment-drafts"
          title="AttachmentDraftList"
          description="待发送的附件列表：右上角删除按钮只删除已添加的附件；添加附件时显示加载动画（新附件遮罩 Spinner + 添加按钮“添加中…”）。"
          tag="基础组件"
        >
          <DraftAttachmentsDemo />
        </Section>

        <Section
          id="composer"
          title="Composer"
          description="对话输入框：轻量无重阴影，模型与思考深度常驻可见，支持附件、停止/插话与模型/思考深度切换。"
          tag="输入区"
        >
          <ComposerShowcase />
        </Section>

        <Section
          id="framework"
          title="通用 Timeline / Store"
          description="中立 TimelineModel + Store + Provider：自定义工具渲染器、block、交付物、标题槽位、Composer 异步 @ / 搜索与 onSendPayload。"
          tag="框架"
        >
          <FrameworkShowcase />
        </Section>

        <Section
          id="assistant-turn"
          title="AssistantTurn"
          description="覆盖思考中（流式 reasoning）、running 计时与流式文本、blocked、canceled、failed、completed 等状态；连续的思考与工具调用会合并为一个“执行过程”折叠区。"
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
