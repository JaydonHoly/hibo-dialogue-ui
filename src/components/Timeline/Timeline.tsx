import { useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon, ChevronRightIcon, CopyIcon } from "lucide-react";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
} from "@/components/base/message";
import { Shimmer } from "@/components/base/shimmer";
import { Markdown, type MarkdownProps } from "@/components/Conversation/Markdown";
import { ThinkingBlock } from "@/components/Conversation/ThinkingBlock";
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
  TimelineThinkingBlock,
  TimelineTool,
  TimelineUserEntry,
} from "../../core/timeline.ts";
import { DeliverablesBlock } from "./DeliverablesBlock";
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

function ThinkingView({
  block,
  context,
  plain = true,
}: {
  block: TimelineThinkingBlock;
  context: TimelineRenderContext;
  plain?: boolean;
}) {
  const { config } = context;
  if (config.components.Thinking) {
    const CustomThinking = config.components.Thinking;
    return <CustomThinking block={block} context={context} />;
  }
  return (
    <div className={cn(config.classNames.thinking)}>
      <ThinkingBlock
        text={block.text}
        streaming={Boolean(block.streaming)}
        plain={plain}
      />
    </div>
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

function latestProcessStatus(
  blocks: TimelineProcessBlock[],
  context: TimelineRenderContext,
) {
  const { labels } = context;
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (!block) continue;
    if (block.kind === "thinking") {
      if (block.streaming) {
        return { active: true, failed: false, text: labels.thinkingInProgress };
      }
      continue;
    }
    for (let toolIndex = block.tools.length - 1; toolIndex >= 0; toolIndex -= 1) {
      const tool = block.tools[toolIndex];
      if (tool?.status === "running") {
        return {
          active: true,
          failed: false,
          text: labels.executingTool(tool.name),
        };
      }
    }
  }
  const tools = blocks.flatMap((block) => (block.kind === "tools" ? block.tools : []));
  if (tools.length === 0) {
    return { active: false, failed: false, text: labels.thinkingDone };
  }
  const last = tools[tools.length - 1];
  if (last?.status === "error") {
    return {
      active: false,
      failed: true,
      text: labels.failed(last.code),
    };
  }
  const failure = [...tools].reverse().find((tool) => tool.status === "error");
  if (failure) {
    return {
      active: false,
      failed: true,
      text: labels.completedWithFailures(failure.code),
    };
  }
  return { active: false, failed: false, text: labels.completed };
}

function DefaultProcess({
  blocks,
  context,
}: {
  blocks: TimelineProcessBlock[];
  context: TimelineRenderContext;
}) {
  const { config, labels } = context;
  const thinkingCount = blocks.filter((block) => block.kind === "thinking").length;
  const toolCount = blocks.reduce(
    (total, block) => total + (block.kind === "tools" ? block.tools.length : 0),
    0,
  );
  const totalCount = thinkingCount + toolCount;
  if (totalCount === 1) {
    const single = blocks[0];
    if (single?.kind === "thinking") {
      return <ThinkingView block={single} context={context} plain={false} />;
    }
    if (single?.kind === "tools" && single.tools[0]) {
      return (
        <div className={cn(config.classNames.tool)}>
          <ToolView tool={single.tools[0]} context={context} plain={false} />
        </div>
      );
    }
  }
  const status = latestProcessStatus(blocks, context);
  const [open, setOpen] = useState(status.active);
  const lastActive = useRef(status.active);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);

  useEffect(() => {
    if (status.active !== lastActive.current) {
      setOpen(status.active);
      lastActive.current = status.active;
    }
  }, [status.active]);

  useEffect(() => {
    if (!status.active) return;
    const element = contentRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [status.active, blocks]);

  const summary = labels.processSummary(thinkingCount, toolCount);
  return (
    <Collapsible
      className={cn("group/process not-prose w-full", config.classNames.process)}
      open={open}
      onOpenChange={setOpen}
    >
      <CollapsibleTrigger
        aria-label={labels.processTitle}
        className={cn(
          "group/head flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/40",
          config.classNames.processHeader,
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {status.active ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Spinner className="size-3 shrink-0 text-muted-foreground" />
              <Shimmer
                as="span"
                className="truncate text-[12px] font-medium"
                duration={1.8}
              >
                {status.text}
              </Shimmer>
            </span>
          ) : (
            <span
              className={cn(
                "truncate text-[12px] font-medium",
                status.failed ? "text-destructive" : "text-emerald-600",
              )}
            >
              {status.text}
            </span>
          )}
          {summary ? (
            <span className="hidden truncate text-[11px] text-muted-foreground/70 sm:inline">
              · {summary}
            </span>
          ) : null}
        </div>
        <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground/50 opacity-0 transition-all group-hover/head:opacity-100 group-focus-within/head:opacity-100 group-data-[open]/process:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="data-[closed]:fade-out-0 data-[closed]:slide-out-to-top-2 data-[open]:slide-in-from-top-2 outline-none data-[closed]:animate-out data-[open]:animate-in">
        <div
          ref={contentRef}
          onScroll={(event) => {
            const element = event.currentTarget;
            stickRef.current =
              element.scrollHeight - element.clientHeight - element.scrollTop < 40;
          }}
          className={cn(
            "ml-2 mt-1 max-h-96 space-y-1 overflow-y-auto overscroll-contain border-l border-border/40 pb-1 pl-3 pr-1",
            config.classNames.processContent,
          )}
        >
          {blocks.map((block) =>
            block.kind === "thinking" ? (
              <ThinkingView key={block.id} block={block} context={context} plain />
            ) : (
              <div key={block.id} className="space-y-1">
                {block.tools.map((tool) => (
                  <div key={tool.id} className={cn(config.classNames.tool)}>
                    <ToolView tool={tool} context={context} plain />
                  </div>
                ))}
              </div>
            ),
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

type AssistantGroup =
  | { kind: "process"; blocks: TimelineProcessBlock[] }
  | { kind: "block"; block: TimelineBlock };

function groupAssistantBlocks(blocks: TimelineBlock[]): AssistantGroup[] {
  const groups: AssistantGroup[] = [];
  let process: TimelineProcessBlock[] = [];
  const flush = () => {
    if (process.length === 0) return;
    groups.push({ kind: "process", blocks: process });
    process = [];
  };
  for (const block of blocks) {
    if (block.kind === "thinking" || block.kind === "tools") {
      process.push(block);
    } else {
      flush();
      groups.push({ kind: "block", block });
    }
  }
  flush();
  return groups;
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
  const groups = useMemo(() => groupAssistantBlocks(entry.blocks), [entry.blocks]);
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
        {groups.map((group) => {
          if (group.kind === "process") {
            if (config.components.Process) {
              const CustomProcess = config.components.Process;
              return (
                <CustomProcess
                  key={group.blocks[0]?.id ?? "process"}
                  blocks={group.blocks}
                  context={context}
                />
              );
            }
            return (
              <DefaultProcess
                key={group.blocks[0]?.id ?? "process"}
                blocks={group.blocks}
                context={context}
              />
            );
          }
          return (
            <div key={group.block.id}>
              {renderAssistantBlock(
                group.block as Exclude<TimelineBlock, TimelineProcessBlock>,
                context,
                handleLinkClick,
              )}
            </div>
          );
        })}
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
