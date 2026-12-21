import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangleIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  FileTextIcon,
  GlobeIcon,
  MessageSquareIcon,
  PencilIcon,
  SearchIcon,
  SparklesIcon,
  SquareTerminalIcon,
  Trash2Icon,
  WrenchIcon,
} from "lucide-react";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
} from "@/components/base/message";
import { Shimmer } from "@/components/base/shimmer";
import { Markdown, type MarkdownProps } from "@/components/Conversation/Markdown";
import { UserMessage } from "@/components/Conversation/UserMessage";
import { ShellTool, isShellTool } from "@/components/tools/ShellTool";
import { ToolCall } from "@/components/tools/ToolCall";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { ToolEntry, UserEntry } from "../../core/transcript.ts";
import type {
  TimelineAssistantEntry,
  TimelineBlock,
  TimelineDeliverablesBlock,
  TimelineEntry,
  TimelineModel,
  TimelineSystemEntry,
  TimelineTool,
  TimelineUserEntry,
} from "../../core/timeline.ts";
import { DeliverablesBlock } from "./DeliverablesBlock";
import { ActivityTicker } from "./ActivityTicker.tsx";
import {
  formatToolActivity,
  getActivityStatusLabel,
  getLatestTimelineActivity,
  toolActivityCategory,
  type TimelineLatestActivity,
} from "./activity.ts";
import {
  TimelineConfigContext,
  useTimelineConfig,
  useTimelineFileBrowser,
  type TimelineProcessBlock,
  type TimelineRenderContext,
  type TimelineSlots,
} from "./context.tsx";

function toLegacyTool(tool: TimelineTool): ToolEntry {
  return {
    callId: tool.id,
    name: tool.name,
    args: tool.args,
    step: 0,
    state:
      tool.status === "running"
        ? "running"
        : tool.status === "ok"
          ? "ok"
          : "fail",
    ok: tool.status === "ok" ? true : tool.status === "error" ? false : null,
    code: tool.code ?? null,
    preview: tool.preview ?? null,
    output: tool.output ?? "",
  };
}

function ToolView({
  tool,
  context,
  plain = false,
}: {
  tool: TimelineTool;
  context: TimelineRenderContext;
  plain?: boolean;
}) {
  const { config } = context;
  const renderer = config.toolRenderers[tool.name] ?? config.renderTool;
  if (renderer) return <>{renderer(tool, context)}</>;
  if (config.components.Tool) {
    const CustomTool = config.components.Tool;
    return <CustomTool tool={tool} context={context} />;
  }
  const legacy = toLegacyTool(tool);
  return isShellTool(legacy) ? (
    <ShellTool tool={legacy} plain={plain} />
  ) : (
    <ToolCall tool={legacy} plain={plain} />
  );
}

function formatElapsed(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function TimelineRunningStatus({
  createdAt,
  context,
}: {
  createdAt?: string | null;
  context: TimelineRenderContext;
}) {
  const fallbackStart = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const parsed = createdAt ? Date.parse(createdAt) : Number.NaN;
  const start = Number.isFinite(parsed) ? parsed : fallbackStart.current;
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
      <Spinner className="size-3.5" />
      <Shimmer className="font-medium" duration={1.8}>
        {context.labels.runningElapsed}
      </Shimmer>
      <span className="tabular-nums">{formatElapsed(now - start)}</span>
    </div>
  );
}

function toolDetailsText(tool: TimelineTool): string {
  const parts: string[] = [];
  if (tool.output) {
    parts.push(tool.output);
  } else {
    if (tool.preview) parts.push(tool.preview);
    if (tool.args !== undefined) {
      try {
        const argsText = JSON.stringify(tool.args, null, 2);
        parts.push(argsText.length > 4000 ? `${argsText.slice(0, 4000)}…` : argsText);
      } catch {
        parts.push(String(tool.args));
      }
    }
  }
  if (tool.code) parts.push(`code: ${tool.code}`);
  const joined = parts.filter(Boolean).join("\n\n");
  return joined.length > 4000 ? `${joined.slice(0, 4000)}…` : joined;
}

function activityLabelWidth(locale: string): string {
  return locale === "en" ? "w-[7.75rem]" : "w-[5.25rem]";
}

function ActivityIcon({ activity }: { activity: TimelineLatestActivity }) {
  if (activity.status === "running" || activity.streaming) {
    return <Spinner className="size-3.5 text-[var(--blue)]" />;
  }
  if (activity.status === "error") {
    return <AlertTriangleIcon className="size-3.5 text-destructive/80" />;
  }
  if (activity.kind === "thinking") {
    return <SparklesIcon className="size-3.5 text-violet-500/70" />;
  }
  if (activity.kind === "text") {
    return <MessageSquareIcon className="size-3.5 text-muted-foreground/45" />;
  }
  switch (activity.category) {
    case "shell":
      return <SquareTerminalIcon className="size-3.5 text-sky-600/70" />;
    case "read":
      return <FileTextIcon className="size-3.5 text-emerald-600/70" />;
    case "write":
    case "edit":
      return <PencilIcon className="size-3.5 text-amber-600/75" />;
    case "delete":
      return <Trash2Icon className="size-3.5 text-rose-500/70" />;
    case "search":
      return <SearchIcon className="size-3.5 text-cyan-600/70" />;
    case "web":
      return <GlobeIcon className="size-3.5 text-sky-600/70" />;
    case "skill":
      return <SparklesIcon className="size-3.5 text-violet-500/70" />;
    default:
      return <WrenchIcon className="size-3.5 text-muted-foreground/50" />;
  }
}

function HistoryToolRow({
  tool,
  context,
}: {
  tool: TimelineTool;
  context: TimelineRenderContext;
}) {
  const { config, labels } = context;
  const [open, setOpen] = useState(false);
  const formatter = config.toolActivityFormatter ?? formatToolActivity;
  const detail = formatter(tool).replace(/\s+/g, " ").trim() || tool.name;
  const activity: TimelineLatestActivity = {
    kind: "tool",
    text: detail,
    fullText: detail,
    streaming: tool.status === "running",
    status: tool.status,
    toolName: tool.name,
    category: toolActivityCategory(tool.name),
  };
  const statusLabel = getActivityStatusLabel(activity, labels);
  const details = useMemo(() => toolDetailsText(tool), [tool]);
  const hasDetails = Boolean(details);
  const failed = tool.status === "error";
  const labelWidth = activityLabelWidth(config.locale);
  const isShell = activity.category === "shell";
  return (
    <div className={cn("-mx-2 rounded-lg", config.classNames.tool)}>
      <button
        className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        type="button"
        aria-expanded={hasDetails ? open : undefined}
        onClick={() => {
          if (hasDetails) setOpen((value) => !value);
        }}
      >
        <span className="grid h-5 w-3.5 shrink-0 place-items-center">
          <ActivityIcon activity={activity} />
        </span>
        <span
          className={cn(
            "shrink-0 whitespace-nowrap text-right text-[12px] font-medium leading-5",
            labelWidth,
            failed ? "text-destructive/90" : "text-muted-foreground/75",
          )}
        >
          {statusLabel}
        </span>
        <span className="shrink-0 text-[12px] leading-5 text-muted-foreground/30">
          {labels.activitySeparator}
        </span>
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-[13px] leading-5",
            isShell && "font-mono text-[12px]",
            failed ? "text-destructive/90" : "text-foreground/80",
          )}
        >
          {detail}
        </span>
        {hasDetails ? (
          <ChevronRightIcon
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground/40 transition-transform",
              open && "rotate-90",
            )}
          />
        ) : (
          <span className="size-3.5 shrink-0" aria-hidden="true" />
        )}
      </button>
      {hasDetails && open ? (
        <div className="mr-2 mb-2 ml-9 rounded-lg bg-muted/35 px-3 py-2">
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-muted-foreground">
            {details}
          </pre>
        </div>
      ) : null}
    </div>
  );
}

function ActivityHistoryBlock({
  block,
  context,
  onLinkClick,
}: {
  block: TimelineBlock;
  context: TimelineRenderContext;
  onLinkClick?: MarkdownProps["onLinkClick"];
}) {
  const { config, labels } = context;
  if (block.kind === "thinking") {
    if (config.components.Thinking) {
      const CustomThinking = config.components.Thinking;
      return <CustomThinking block={block} context={context} />;
    }
    return (
      <div
        className={cn(
          "-mx-2 flex items-start gap-2 rounded-lg px-2 py-1.5",
          config.classNames.thinking,
        )}
      >
        <span className="grid h-5 w-3.5 shrink-0 place-items-center">
          <SparklesIcon className="size-3.5 text-violet-500/70" />
        </span>
        <span
          className={cn(
            "shrink-0 whitespace-nowrap text-right text-[12px] font-medium leading-5 text-muted-foreground/75",
            activityLabelWidth(config.locale),
          )}
        >
          {block.streaming
            ? labels.historyThinkingRunning
            : labels.historyThinking}
        </span>
        <span className="shrink-0 text-[12px] leading-5 text-muted-foreground/30">
          {labels.activitySeparator}
        </span>
        <div className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-muted-foreground">
          {block.text}
          {block.streaming ? (
            <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-muted-foreground/60 align-middle" />
          ) : null}
        </div>
      </div>
    );
  }
  if (block.kind === "tools") {
    if (config.components.Tools) {
      const CustomTools = config.components.Tools;
      return <CustomTools block={block} context={context} />;
    }
    return (
      <div className="space-y-0.5">
        {block.tools.map((tool) => {
          const hasCustom =
            Boolean(config.toolRenderers[tool.name]) ||
            Boolean(config.renderTool) ||
            Boolean(config.components.Tool);
          return (
            <div key={tool.id} className={cn(config.classNames.tool)}>
              {hasCustom ? (
                <ToolView tool={tool} context={context} plain />
              ) : (
                <HistoryToolRow tool={tool} context={context} />
              )}
            </div>
          );
        })}
      </div>
    );
  }
  if (block.kind === "text") {
    if (config.components.Text) {
      const CustomText = config.components.Text;
      return <CustomText block={block} context={context} />;
    }
    return (
      <div
        className={cn(
          "-mx-2 flex items-start gap-2 rounded-lg px-2 py-1.5",
          config.classNames.text,
        )}
      >
        <span className="grid h-5 w-3.5 shrink-0 place-items-center">
          <MessageSquareIcon className="size-3.5 text-muted-foreground/40" />
        </span>
        <span
          className={cn(
            "shrink-0 whitespace-nowrap text-right text-[12px] font-medium leading-5 text-muted-foreground/75",
            activityLabelWidth(config.locale),
          )}
        >
          {labels.historyModelOutput}
        </span>
        <span className="shrink-0 text-[12px] leading-5 text-muted-foreground/30">
          {labels.activitySeparator}
        </span>
        <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-foreground/85">
          <Markdown
            text={block.text}
            streaming={Boolean(block.streaming)}
            onLinkClick={onLinkClick}
          />
        </div>
      </div>
    );
  }
  return null;
}

function DefaultActivityFold({
  blocks,
  context,
  onLinkClick,
}: {
  blocks: TimelineBlock[];
  context: TimelineRenderContext;
  onLinkClick?: MarkdownProps["onLinkClick"];
}) {
  const { config, labels } = context;
  const activity = useMemo(
    () => getLatestTimelineActivity(blocks, config.toolActivityFormatter),
    [blocks, config.toolActivityFormatter],
  );
  const [open, setOpen] = useState(false);
  if (!activity) return null;
  const statusLabel = getActivityStatusLabel(activity, labels);
  const fallback =
    activity.kind === "thinking" && !activity.text ? "…" : "";
  const content = activity.text || fallback;
  const running = activity.status === "running" || activity.streaming;
  const failed = activity.status === "error";
  return (
    <Collapsible
      className={cn("group/process not-prose w-full", config.classNames.process)}
      open={open}
      onOpenChange={setOpen}
    >
      <CollapsibleTrigger
        aria-label={labels.processTitle}
        className={cn(
          "group/head -mx-2 flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/35",
          config.classNames.processHeader,
        )}
      >
        <span className="grid h-5 w-3.5 shrink-0 place-items-center">
          <ActivityIcon activity={activity} />
        </span>
        <span
          className={cn(
            "shrink-0 whitespace-nowrap text-right text-[12px] font-medium leading-5",
            activityLabelWidth(config.locale),
            running
              ? "text-foreground/75"
              : failed
                ? "text-destructive/90"
                : "text-muted-foreground/75",
          )}
        >
          {statusLabel}
        </span>
        <span className="shrink-0 text-[12px] leading-5 text-muted-foreground/30">
          {labels.activitySeparator}
        </span>
        <ActivityTicker
          text={content}
          fullText={activity.fullText || content}
          running={running}
          failed={failed}
          mono={activity.kind === "tool" && activity.category === "shell"}
        />
        <ChevronRightIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/40 transition-transform group-data-[open]/process:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div
          className={cn(
            "mt-1 space-y-0.5 border-t border-border/35 pt-1.5",
            config.classNames.processContent,
          )}
        >
          {blocks.map((block) => (
            <ActivityHistoryBlock
              key={block.id}
              block={block}
              context={context}
              onLinkClick={onLinkClick}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function splitAssistantBlocks(blocks: TimelineBlock[]): {
  processBlocks: TimelineBlock[];
  finalText: TimelineBlock | null;
  trailingBlocks: TimelineBlock[];
} {
  let finalTextIndex = -1;
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    if (blocks[index]?.kind === "text") {
      finalTextIndex = index;
      break;
    }
  }
  const processBlocks: TimelineBlock[] = [];
  const trailingBlocks: TimelineBlock[] = [];
  blocks.forEach((block, index) => {
    if (index === finalTextIndex) return;
    if (block.kind === "deliverables" || block.kind === "custom") {
      if (finalTextIndex === -1 || index > finalTextIndex) {
        trailingBlocks.push(block);
        return;
      }
    }
    if (finalTextIndex === -1 || index < finalTextIndex) {
      processBlocks.push(block);
      return;
    }
    processBlocks.push(block);
  });
  return {
    processBlocks,
    finalText: finalTextIndex >= 0 ? blocks[finalTextIndex] ?? null : null,
    trailingBlocks,
  };
}

function renderAssistantBlock(
  block: Exclude<TimelineBlock, TimelineProcessBlock>,
  context: TimelineRenderContext,
  onLinkClick?: MarkdownProps["onLinkClick"],
) {
  const custom = context.config.renderBlock?.(block, context);
  if (custom !== undefined) return custom;
  const { config } = context;
  if (block.kind === "text") {
    if (config.components.Text) {
      const CustomText = config.components.Text;
      return <CustomText block={block} context={context} />;
    }
    return (
      <div
        className={cn(
          "text-[14px] font-normal leading-[1.65] tracking-[0.003em]",
          config.classNames.text,
        )}
      >
        <Markdown
          text={block.text}
          streaming={Boolean(block.streaming)}
          onLinkClick={onLinkClick}
        />
      </div>
    );
  }
  if (block.kind === "deliverables") {
    if (config.components.Deliverables) {
      const CustomDeliverables = config.components.Deliverables;
      return <CustomDeliverables block={block} context={context} />;
    }
    return (
      <DeliverablesBlock
        items={(block as TimelineDeliverablesBlock).items}
        context={context}
      />
    );
  }
  return null;
}

function TimelineCopyAction({
  text,
  context,
}: {
  text: string;
  context: TimelineRenderContext;
}) {
  const { labels } = context;
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable outside secure contexts.
    }
  }
  return (
    <MessageActions className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
      <MessageAction
        label={copied ? labels.copied : labels.copy}
        onClick={() => void copy()}
        tooltip={copied ? labels.copied : labels.copyReply}
      >
        {copied ? (
          <CheckIcon className="size-3.5" />
        ) : (
          <CopyIcon className="size-3.5" />
        )}
      </MessageAction>
    </MessageActions>
  );
}

function DefaultAssistantEntry({
  entry,
  context,
}: {
  entry: TimelineAssistantEntry;
  context: TimelineRenderContext;
}) {
  const { config, labels } = context;
  const fileBrowser = useTimelineFileBrowser();
  const handleLinkClick: MarkdownProps["onLinkClick"] = (href, event) =>
    fileBrowser.handleLinkClick(href, {
      entry,
      newTab: event.metaKey || event.ctrlKey,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
    });
  const { processBlocks, finalText, trailingBlocks } = useMemo(
    () => splitAssistantBlocks(entry.blocks),
    [entry.blocks],
  );
  const CustomProcess = config.components.Process;
  const useCustomProcess =
    Boolean(CustomProcess) &&
    processBlocks.every(
      (block) => block.kind === "thinking" || block.kind === "tools",
    );
  const fullText = useMemo(
    () =>
      entry.blocks
        .filter((block) => block.kind === "text")
        .map((block) => (block.kind === "text" ? block.text : ""))
        .join("\n\n"),
    [entry.blocks],
  );
  const failureParts = [entry.endCode, entry.endMessage].filter(
    (part): part is string => Boolean(part),
  );
  const failureDetail =
    failureParts.length > 0 ? failureParts.join("：") : entry.endReason ?? "";
  const failureText = failureDetail
    ? labels.failureDetail(failureDetail)
    : labels.failed(entry.endCode);

  return (
    <Message className={cn("gap-2", config.classNames.entry)} from="assistant">
      <MessageContent
        className={cn(
          "w-full max-w-full gap-5",
          config.classNames.assistantEntry,
        )}
      >
        {processBlocks.length > 0 ? (
          useCustomProcess && CustomProcess ? (
            <CustomProcess
              blocks={processBlocks as TimelineProcessBlock[]}
              context={context}
            />
          ) : (
            <DefaultActivityFold
              blocks={processBlocks}
              context={context}
              onLinkClick={handleLinkClick}
            />
          )
        ) : null}
        {finalText ? (
          <div key={finalText.id}>
            {renderAssistantBlock(
              finalText as Exclude<TimelineBlock, TimelineProcessBlock>,
              context,
              handleLinkClick,
            )}
          </div>
        ) : null}
        {trailingBlocks.map((block) => (
          <div key={block.id}>
            {renderAssistantBlock(
              block as Exclude<TimelineBlock, TimelineProcessBlock>,
              context,
              handleLinkClick,
            )}
          </div>
        ))}
        {entry.status === "running" ? (
          <TimelineRunningStatus createdAt={entry.createdAt} context={context} />
        ) : null}
        {entry.status === "blocked" ? (
          <div className="flex items-center gap-1.5 text-xs text-amber-700">
            {labels.blockedWithCode(entry.blocked?.code)}
          </div>
        ) : null}
        {entry.status === "canceled" ? (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {labels.canceled}
          </div>
        ) : null}
        {entry.status === "failed" ? (
          <div className="flex items-center gap-1.5 text-xs text-destructive">
            {failureText}
          </div>
        ) : null}
        {!fullText &&
        (entry.status === "completed" || entry.status === "failed") &&
        entry.endText ? (
          <div className="text-[14px] font-normal leading-[1.65]">
            <Markdown text={entry.endText} onLinkClick={handleLinkClick} />
          </div>
        ) : null}
        {config.slots.assistantActions?.(entry)}
      </MessageContent>
      {entry.status === "completed" && fullText ? (
        <TimelineCopyAction text={fullText} context={context} />
      ) : null}
    </Message>
  );
}

function DefaultUserEntry({
  entry,
  context,
}: {
  entry: TimelineUserEntry;
  context: TimelineRenderContext;
}) {
  const { config } = context;
  const legacyEntry: UserEntry = {
    kind: "user",
    messageId: entry.id,
    text: entry.text,
    ts: entry.createdAt ?? null,
    attachments: (entry.attachments ?? []).map((attachment) => ({
      name: attachment.name,
      artifact: attachment.artifact,
      preview: attachment.preview,
      media_type: attachment.mediaType,
      size: attachment.size,
    })),
  };
  return (
    <div className={cn(config.classNames.entry, config.classNames.userEntry)}>
      <UserMessage
        entry={legacyEntry}
        loadAttachment={
          config.loadAttachment ?? (async () => new Blob())
        }
        onOpenAttachment={config.onOpenAttachment ?? (() => undefined)}
        onRemoveAttachment={
          config.onRemoveAttachment
            ? (_messageId, index, view) =>
                config.onRemoveAttachment?.(
                  entry.attachments?.[index]?.id ?? view.name,
                )
            : undefined
        }
      />
      {config.slots.userActions?.(entry)}
    </div>
  );
}

function DefaultSystemEntry({
  entry,
  context,
}: {
  entry: TimelineSystemEntry;
  context: TimelineRenderContext;
}) {
  const { config } = context;
  return (
    <div
      className={cn(
        "mx-auto rounded-md px-3 py-1.5 text-center text-[12px]",
        entry.level === "error"
          ? "bg-destructive/10 text-destructive"
          : entry.level === "warning"
            ? "bg-amber-500/10 text-amber-700"
            : "bg-muted/40 text-muted-foreground",
        config.classNames.systemEntry,
      )}
    >
      {entry.text}
    </div>
  );
}

function renderEntry(entry: TimelineEntry, context: TimelineRenderContext) {
  const { config } = context;
  const custom = config.renderEntry?.(entry, context);
  if (custom !== undefined) return custom;
  if (entry.kind === "user") {
    if (config.components.UserEntry) {
      const CustomUser = config.components.UserEntry;
      return <CustomUser entry={entry} context={context} />;
    }
    return <DefaultUserEntry entry={entry} context={context} />;
  }
  if (entry.kind === "assistant") {
    if (config.components.AssistantEntry) {
      const CustomAssistant = config.components.AssistantEntry;
      return <CustomAssistant entry={entry} context={context} />;
    }
    return <DefaultAssistantEntry entry={entry} context={context} />;
  }
  if (config.components.SystemEntry) {
    const CustomSystem = config.components.SystemEntry;
    return <CustomSystem entry={entry} context={context} />;
  }
  return <DefaultSystemEntry entry={entry} context={context} />;
}

export interface TimelineProps {
  model: TimelineModel;
  loading?: boolean;
  loadingOlder?: boolean;
  slots?: TimelineSlots;
  className?: string;
}

export function Timeline({
  model,
  loading = false,
  loadingOlder = false,
  slots,
  className,
}: TimelineProps) {
  const baseConfig = useTimelineConfig();
  const config = useMemo(
    () =>
      slots
        ? { ...baseConfig, slots: { ...baseConfig.slots, ...slots } }
        : baseConfig,
    [baseConfig, slots],
  );
  if (loading) {
    return (
      <div
        className={cn(
          "flex animate-pulse flex-col gap-3",
          config.classNames.loading,
          className,
        )}
        aria-busy="true"
      >
        {config.slots.loading ?? (
          <>
            <div className="h-3 w-1/3 rounded bg-muted" />
            <div className="h-3 w-3/5 rounded bg-muted" />
            <div className="h-24 w-full rounded-lg bg-muted/60" />
          </>
        )}
      </div>
    );
  }
  if (model.entries.length === 0) {
    return (
      <div
        className={cn(
          "flex min-h-[55vh] items-center justify-center py-10",
          config.classNames.empty,
          className,
        )}
      >
        {config.slots.empty ?? (
          <div className="flex flex-col items-center gap-1.5 text-center">
            <div className="text-sm font-medium text-foreground/80">
              {config.labels.emptyTitle}
            </div>
            <div className="text-xs text-muted-foreground/70">
              {config.labels.emptyDescription}
            </div>
          </div>
        )}
      </div>
    );
  }
  return (
    <TimelineConfigContext.Provider value={config}>
      <div className={cn("flex flex-col gap-8", config.classNames.list, className)}>
        {loadingOlder ? (
          <div
            className="flex animate-pulse flex-col gap-2 pb-1"
            aria-busy="true"
            aria-label={config.labels.loadingOlder}
          >
            {config.slots.loadingOlder ?? (
              <>
                <div className="h-3 w-1/3 rounded bg-muted" />
                <div className="h-3 w-3/5 rounded bg-muted" />
              </>
            )}
          </div>
        ) : null}
        {model.entries.map((entry) => {
          const context: TimelineRenderContext = {
            entry,
            labels: config.labels,
            config,
          };
          return (
            <div key={`${entry.kind}-${entry.id}`} data-entry-kind={entry.kind}>
              {renderEntry(entry, context)}
            </div>
          );
        })}
      </div>
    </TimelineConfigContext.Provider>
  );
}
