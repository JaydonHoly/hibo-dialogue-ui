import { useState, type ReactNode } from "react";
import { DisclosureRow } from "@/components/base/disclosure-row.tsx";
import {
  useTimelineConfig,
  useTimelineLabels,
} from "@/components/Timeline/context";
import { ProcessIcon } from "@/components/Timeline/ProcessIcon.tsx";
import {
  processCategoryOfTool,
  toolRowSummary,
  toolRowTitle,
} from "@/components/Timeline/process-summary.ts";
import { formatToolActivity } from "@/components/Timeline/activity.ts";
import { cn } from "@/lib/utils";
import type { TimelineLabels } from "../../core/labels.ts";
import type { ToolEntry } from "../../core/transcript.ts";
import {
  formatBytes,
  parseToolPreview,
  type ParsedToolPreview,
} from "./tool-preview.ts";

const TOOL_TITLES: Record<string, string> = {
  read_file: "读取文件",
  read_many_files: "读取多个文件",
  write_file: "写入文件",
  create_file: "创建文件",
  edit_file: "编辑文件",
  delete_file: "删除文件",
  list_dir: "查看目录",
  list_files: "查看目录",
  http_request: "网络请求",
  fetch: "获取内容",
  web_search: "联网搜索",
  search: "搜索",
  grep: "搜索内容",
  python: "运行代码",
  run_code: "运行代码",
  ask_user: "向你提问",
};

const ARG_LABELS: Record<string, string> = {
  path: "文件",
  file_path: "文件",
  filename: "文件",
  file: "文件",
  dir: "目录",
  directory: "目录",
  cwd: "目录",
  url: "地址",
  uri: "地址",
  href: "地址",
  query: "关键词",
  keyword: "关键词",
  q: "关键词",
  pattern: "匹配模式",
  command: "命令",
  cmd: "命令",
  content: "内容",
  text: "内容",
  body: "内容",
  method: "请求方法",
  headers: "请求头",
  timeout: "超时时间",
  prompt: "提示词",
  model: "模型",
  limit: "数量上限",
  max_results: "数量上限",
  message: "消息",
  code: "代码",
  language: "语言",
  lang: "语言",
  name: "名称",
  id: "标识",
  target: "目标",
  source: "来源",
};

function argLabel(key: string): string {
  return ARG_LABELS[key.toLowerCase()] ?? key;
}

function toolTitle(name: string): { title: string; translated: boolean } {
  const label = TOOL_TITLES[name.toLowerCase()];
  return label ? { title: label, translated: true } : { title: name, translated: false };
}

export function toolDisplayName(name: string): string {
  return toolTitle(name || "tool").title;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scalarText(value: unknown): string {
  if (value === null || value === undefined) return "无";
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "—";
  if (typeof value === "string") return value;
  return String(value);
}

function looksLikePath(value: string): boolean {
  return /^[\w./\\:@-]+$/.test(value) && /[./\\]/.test(value);
}

function ValueView({ value, depth = 0 }: { value: unknown; depth?: number }): ReactNode {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground">无</span>;
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return <span className="text-foreground">{scalarText(value)}</span>;
  }
  if (typeof value === "string") {
    if (!value) return <span className="text-muted-foreground">（空）</span>;
    if (looksLikePath(value)) {
      return (
        <span className="break-all font-mono text-[11.5px] text-foreground">{value}</span>
      );
    }
    if (value.includes("\n") || value.length > 180) {
      return (
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 px-2.5 py-2 font-mono text-[11.5px] leading-relaxed text-muted-foreground">
          {value}
        </pre>
      );
    }
    return <span className="break-words text-foreground">{value}</span>;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-muted-foreground">（空）</span>;
    if (
      value.every(
        (item) =>
          item === null ||
          typeof item === "string" ||
          typeof item === "number" ||
          typeof item === "boolean",
      )
    ) {
      return (
        <span className="break-words text-foreground">
          {value.map((item) => scalarText(item)).join("、")}
        </span>
      );
    }
    return (
      <div className="space-y-1">
        {value.map((item, index) => (
          <div className="flex gap-1.5" key={index}>
            <span className="shrink-0 text-muted-foreground">{index + 1}.</span>
            <div className="min-w-0 flex-1">
              <ValueView value={item} depth={depth + 1} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return <span className="text-muted-foreground">（空）</span>;
    if (depth >= 2) {
      return (
        <span className="break-all font-mono text-[11.5px] text-muted-foreground">
          {JSON.stringify(value)}
        </span>
      );
    }
    return (
      <div className="space-y-1">
        {entries.map(([key, child]) => (
          <div className="flex gap-2" key={key}>
            <span className="w-[4.5rem] shrink-0 text-muted-foreground">{argLabel(key)}</span>
            <div className="min-w-0 flex-1">
              <ValueView value={child} depth={depth + 1} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  return <span className="text-foreground">{String(value)}</span>;
}

function ParsedPreviewView({
  preview,
  labels,
  failed = false,
}: {
  preview: ParsedToolPreview;
  labels: TimelineLabels;
  failed?: boolean;
}) {
  if (preview.kind === "empty") {
    return <span className="text-muted-foreground/70">{labels.noOutput}</span>;
  }
  if (preview.kind === "shell" || preview.kind === "text") {
    const { exitCode, durationMs, truncated } = preview.meta;
    return (
      <div className="space-y-1.5">
        {preview.text ? (
          <pre
            className={cn(
              "max-h-72 overflow-auto whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed",
              failed ? "text-destructive/90" : "text-muted-foreground",
            )}
          >
            {preview.text}
          </pre>
        ) : (
          <span className="text-muted-foreground/70">{labels.noOutput}</span>
        )}
        {exitCode !== undefined || durationMs !== undefined || truncated ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] leading-4 text-muted-foreground/60">
            {exitCode !== undefined ? (
              <span className={cn(exitCode !== 0 && "font-medium text-destructive/80")}>
                {labels.toolExitCode(exitCode)}
              </span>
            ) : null}
            {durationMs !== undefined ? (
              <span>{labels.toolDuration(durationMs)}</span>
            ) : null}
            {truncated ? <span>{labels.toolTruncated}</span> : null}
          </div>
        ) : null}
      </div>
    );
  }
  const value = preview.value;
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (
      keys.length > 0 &&
      keys.every((key) => key === "bytes" || key === "path") &&
      typeof value.path === "string"
    ) {
      return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted-foreground">
          {typeof value.bytes === "number" ? (
            <span className="rounded bg-background/70 px-1.5 py-0.5 font-medium text-foreground/75">
              {formatBytes(value.bytes)}
            </span>
          ) : null}
          <span className="break-all font-mono text-[11px]">{value.path}</span>
        </div>
      );
    }
  }
  return <ValueView value={value} />;
}

function firstLine(text: string): string {
  const trimmed = text.trim();
  const newline = trimmed.indexOf("\n");
  return newline === -1 ? trimmed : trimmed.slice(0, newline);
}

export function ToolCall({
  tool,
  defaultOpen = false,
  plain = false,
  className,
}: {
  tool: ToolEntry;
  defaultOpen?: boolean;
  plain?: boolean;
  className?: string;
}) {
  const labels = useTimelineLabels();
  const config = useTimelineConfig();
  const [open, setOpen] = useState(defaultOpen);
  const {
    title: legacyTitle,
    translated,
  } = toolTitle(tool.name || "tool");
  void legacyTitle;
  const args = tool.args;
  const argEntries = isPlainObject(args) ? Object.entries(args) : [];
  const hasArgs =
    argEntries.length > 0 || (args !== null && args !== undefined && !isPlainObject(args));
  const result = parseToolPreview(tool.preview);
  const progressStatus =
    tool.state === "running" ? "running" : tool.state === "ok" ? "ok" : "error";
  const formatter = config.toolActivityFormatter ?? formatToolActivity;
  const summary = toolRowSummary(
    {
      id: tool.callId,
      name: tool.name,
      args: tool.args,
      status: progressStatus,
      code: tool.code,
      preview: tool.preview,
      output: tool.output,
    },
    formatter,
  );
  const category = processCategoryOfTool(tool.name);
  const running = tool.state === "running";
  const failed = tool.state === "fail";
  const errorSummary =
    failed && result.kind !== "empty" && result.text
      ? firstLine(result.text)
      : null;
  const expandable =
    hasArgs || Boolean(tool.output) || result.kind !== "empty" || Boolean(tool.code);
  const collapsedContent = (
    <>
      <span
        className="mx-2 h-0.5 w-0.5 shrink-0 rounded-full bg-muted-foreground/45"
        aria-hidden="true"
      />
      <span
        className={cn(
          "min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[13px] leading-6",
          failed && "text-destructive",
        )}
        title={summary}
      >
        {errorSummary ?? summary}
      </span>
    </>
  );

  return (
    <div
      className={cn(
        "not-prose w-full",
        !plain && "rounded-md border border-border/80 bg-background px-2 py-1",
        className,
      )}
    >
      <DisclosureRow
        icon={<ProcessIcon category={category} running={running} failed={failed} />}
        title={toolRowTitle(tool, labels)}
        running={running}
        open={open}
        expandable={expandable}
        expandOnRowClick
        keepContentWhenOpen
        onToggle={() => setOpen((value) => !value)}
        collapsedContent={collapsedContent}
      >
        <div className="mb-1 ml-1 mt-1 space-y-2 rounded-lg border border-border/45 bg-muted/25 px-3 py-2 text-xs leading-relaxed">
          {hasArgs ? (
            argEntries.length > 0 ? (
              <div className="space-y-1">
                {argEntries.map(([key, value]) => (
                  <div className="flex gap-2" key={key}>
                    <span className="w-[4.5rem] shrink-0 text-muted-foreground">
                      {argLabel(key)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <ValueView value={value} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex gap-2">
                <span className="w-[4.5rem] shrink-0 text-muted-foreground">参数</span>
                <div className="min-w-0 flex-1">
                  <ValueView value={args} />
                </div>
              </div>
            )
          ) : null}
          {tool.output ? (
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md bg-background/70 px-2.5 py-2 font-mono text-[11.5px] leading-relaxed text-muted-foreground">
              {tool.output}
              {tool.state === "running" ? (
                <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-muted-foreground/60 align-middle" />
              ) : null}
            </pre>
          ) : null}
          {tool.state === "running" && !tool.output ? (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <span>{labels.toolRunning}</span>
              <span className="inline-block h-3 w-1.5 animate-pulse bg-muted-foreground/60" />
            </div>
          ) : null}
          {tool.state === "ok" && (!tool.output || (tool.preview && tool.preview !== tool.output)) ? (
            <div className="rounded-md bg-background/70 px-2.5 py-2">
              <ParsedPreviewView preview={result} labels={labels} />
            </div>
          ) : null}
          {tool.state === "fail" ? (
            <div className="space-y-1 rounded-md bg-destructive/10 px-2.5 py-2 text-destructive">
              {result.kind === "empty" ? (
                <div>{labels.toolFailed}</div>
              ) : (
                <ParsedPreviewView preview={result} labels={labels} failed />
              )}
              {tool.code ? (
                <code className="inline-block rounded bg-destructive/10 px-1 py-0.5 font-mono text-[10px]">
                  {tool.code}
                </code>
              ) : null}
            </div>
          ) : null}
          {translated && tool.name ? (
            <div className="font-mono text-[10.5px] text-muted-foreground/60">
              {tool.name}
            </div>
          ) : null}
        </div>
      </DisclosureRow>
    </div>
  );
}
