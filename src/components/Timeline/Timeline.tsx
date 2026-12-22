import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
} from "lucide-react";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
} from "@/components/base/message";
import { CollapsibleRegion } from "@/components/base/collapsible-region.tsx";
import { Shimmer } from "@/components/base/shimmer";
import { Markdown, type MarkdownProps } from "@/components/Conversation/Markdown";
import { UserMessage } from "@/components/Conversation/UserMessage";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { UserEntry } from "../../core/transcript.ts";
import type {
  TimelineAssistantEntry,
  TimelineBlock,
  TimelineDeliverablesBlock,
  TimelineEntry,
  TimelineModel,
  TimelineSystemEntry,
  TimelineUserEntry,
} from "../../core/timeline.ts";
import { resolveProcessPolicy } from "../../core/process-display.ts";
import { DeliverablesBlock } from "./DeliverablesBlock";
import { ProcessGroup } from "./ProcessGroup.tsx";
import {
  TimelineConfigContext,
  useTimelineConfig,
  useTimelineFileBrowser,
  type TimelineConfig,
  type TimelineProcessBlock,
  type TimelineRenderContext,
  type TimelineSlots,
} from "./context.tsx";
import type { TimelineLabels } from "../../core/labels.ts";

function formatElapsed(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatDuration(
  milliseconds: number,
  labels: TimelineRenderContext["labels"],
): string {
  const seconds = Math.max(1, Math.round(milliseconds / 1000));
  if (seconds < 60) return labels.durationSeconds(seconds);
  return labels.durationMinutes(Math.floor(seconds / 60), seconds % 60);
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
    <div
      className="flex items-center gap-2 text-xs text-muted-foreground"
      aria-live="polite"
    >
      <Spinner className="size-3.5" />
      <Shimmer className="font-medium" duration={1.8}>
        {context.labels.runningElapsed}
      </Shimmer>
      <span className="tabular-nums">{formatElapsed(now - start)}</span>
    </div>
  );
}

type AssistantSegment =
  | { kind: "process"; blocks: TimelineProcessBlock[] }
  | { kind: "block"; block: TimelineBlock };

function splitAssistantTurn(blocks: TimelineBlock[]): {
  processArea: TimelineBlock[];
  answerArea: TimelineBlock[];
} {
  let finalTextIndex = -1;
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    if (blocks[index]?.kind === "text") {
      finalTextIndex = index;
      break;
    }
  }
  const processArea: TimelineBlock[] = [];
  const answerArea: TimelineBlock[] = [];
  blocks.forEach((block, index) => {
    if (block.kind === "deliverables" || block.kind === "custom") {
      answerArea.push(block);
      return;
    }
    if (index === finalTextIndex) {
      answerArea.push(block);
      return;
    }
    if (block.kind === "text") {
      if (finalTextIndex >= 0 && index > finalTextIndex) {
        answerArea.push(block);
      } else {
        processArea.push(block);
      }
      return;
    }
    processArea.push(block);
  });
  return { processArea, answerArea };
}

function groupAssistantSegments(blocks: TimelineBlock[]): AssistantSegment[] {
  const segments: AssistantSegment[] = [];
  let process: TimelineProcessBlock[] = [];
  const flush = () => {
    if (process.length === 0) return;
    segments.push({ kind: "process", blocks: process });
    process = [];
  };
  for (const block of blocks) {
    if (block.kind === "thinking" || block.kind === "tools") {
      process.push(block);
    } else {
      flush();
      segments.push({ kind: "block", block });
    }
  }
  flush();
  return segments;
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
          "text-[14px] font-normal leading-[1.65]",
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
  const policy = useMemo(
    () => resolveProcessPolicy(config.processDisplay),
    [config.processDisplay],
  );
  const { processArea, answerArea } = useMemo(
    () => splitAssistantTurn(entry.blocks),
    [entry.blocks],
  );
  const segments = useMemo(
    () => groupAssistantSegments(processArea),
    [processArea],
  );
  const [turnOpen, setTurnOpen] = useState(false);
  const CustomProcess = config.components.Process;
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

  const hasProcess = segments.length > 0;
  const turnClosed =
    entry.status === "completed" ||
    entry.status === "failed" ||
    entry.status === "canceled";
  const completed = entry.status === "completed";
  const hasTurnHeader =
    policy.foldCompletedTurns && hasProcess && turnClosed;
  const foldableTurn =
    policy.foldCompletedTurns && hasProcess && completed;
  const processVisible =
    hasProcess && (!hasTurnHeader || !completed || turnOpen);
  const grouped =
    policy.stepGrouping === "collapsed" ||
    (policy.stepGrouping === "history" && turnClosed);

  let turnLabel = labels.turnProcessCompleted;
  if (entry.status === "failed") {
    turnLabel = labels.turnProcessFailed;
  } else if (entry.status === "canceled") {
    turnLabel = labels.turnProcessStopped;
  } else if (completed) {
    const start = entry.createdAt ? Date.parse(entry.createdAt) : Number.NaN;
    const end = entry.endedAt ? Date.parse(entry.endedAt) : Number.NaN;
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      turnLabel = labels.turnProcessCompletedIn(
        formatDuration(end - start, labels),
      );
    }
  }

  const turnHeader = hasTurnHeader ? (
    <button
      type="button"
      className={cn(
        "flex h-[33px] w-full shrink-0 items-center border-b border-border/60 pb-2 text-left text-[14px] leading-6 text-muted-foreground transition-colors hover:text-foreground/80 disabled:cursor-default disabled:hover:text-muted-foreground",
        config.classNames.processHeader,
      )}
      disabled={!foldableTurn}
      aria-expanded={foldableTurn ? turnOpen : undefined}
      onClick={() => {
        if (foldableTurn) setTurnOpen((value) => !value);
      }}
    >
      <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
        {turnLabel}
      </span>
      {foldableTurn ? (
        <ChevronDownIcon
          className={cn(
            "ml-1 size-3.5 shrink-0 transition-transform duration-200 ease-out",
            turnOpen && "rotate-180",
          )}
        />
      ) : null}
    </button>
  ) : null;

  const processSegments = segments.map((segment, index) => {
    if (segment.kind === "process") {
      const key = segment.blocks[0]?.id ?? `process-${index}`;
      if (CustomProcess) {
        return (
          <CustomProcess
            key={key}
            blocks={segment.blocks}
            context={context}
          />
        );
      }
      const liveGroup =
        entry.status === "running" && index === segments.length - 1;
      return (
        <ProcessGroup
          key={key}
          blocks={segment.blocks}
          live={liveGroup}
          grouped={grouped}
          policy={policy}
          context={context}
        />
      );
    }
    return (
      <div key={segment.block.id}>
        {renderAssistantBlock(
          segment.block as Exclude<TimelineBlock, TimelineProcessBlock>,
          context,
          handleLinkClick,
        )}
      </div>
    );
  });

  return (
    <Message className={cn("gap-2", config.classNames.entry)} from="assistant">
      <MessageContent
        className={cn(
          "w-full max-w-full gap-4",
          config.classNames.assistantEntry,
        )}
      >
        {hasTurnHeader ? (
          <div className="flex min-w-0 flex-col">
            {turnHeader}
            <CollapsibleRegion
              open={completed ? turnOpen : true}
              innerClassName="flex flex-col gap-4 pt-4"
            >
              {processSegments}
            </CollapsibleRegion>
          </div>
        ) : processVisible && segments.length > 0 ? (
          <CollapsibleRegion
            open={processVisible}
            innerClassName="flex flex-col gap-4"
          >
            {processSegments}
          </CollapsibleRegion>
        ) : null}
        {answerArea.map((block) => {
          const waitingForTurn =
            entry.status === "running" ||
            entry.status === "blocked" ||
            entry.status === "idle";
          if (block.kind === "deliverables" && waitingForTurn) return null;
          return (
            <div key={block.id}>
              {renderAssistantBlock(
                block as Exclude<TimelineBlock, TimelineProcessBlock>,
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
        {entry.status === "canceled" && !hasTurnHeader ? (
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

function TimelineUserCopyAction({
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
    <div className="flex justify-end">
      <MessageActions className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
        <MessageAction
          label={copied ? labels.copied : labels.copy}
          onClick={() => void copy()}
          tooltip={copied ? labels.copied : labels.copyMessage}
        >
          {copied ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
        </MessageAction>
      </MessageActions>
    </div>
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
    <div
      className={cn(
        "group flex flex-col items-end gap-1",
        config.classNames.entry,
        config.classNames.userEntry,
      )}
    >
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
      <div className="flex items-center gap-1">
        {config.slots.userActions?.(entry)}
        {entry.text ? (
          <TimelineUserCopyAction text={entry.text} context={context} />
        ) : null}
      </div>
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

const TimelineEntryRow = memo(function TimelineEntryRow({
  entry,
  config,
  labels,
}: {
  entry: TimelineEntry;
  config: TimelineConfig;
  labels: TimelineLabels;
}) {
  const context: TimelineRenderContext = { entry, labels, config };
  return (
    <div data-entry-kind={entry.kind}>
      {renderEntry(entry, context)}
    </div>
  );
});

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
        {model.entries.map((entry) => (
          <TimelineEntryRow
            key={`${entry.kind}-${entry.id}`}
            entry={entry}
            config={config}
            labels={config.labels}
          />
        ))}
      </div>
    </TimelineConfigContext.Provider>
  );
}
