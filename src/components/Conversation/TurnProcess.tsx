import { memo, useEffect, useRef, useState } from "react";
import { Shimmer } from "@/components/base/shimmer";
import { useTimelineLabels } from "@/components/Timeline/context";
import type { TimelineLabels } from "../../core/labels.ts";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { ChevronRightIcon } from "lucide-react";
import type { TurnBlock } from "../../core/transcript.ts";
import { ToolPanel } from "@/components/tools/ToolPanel";
import { toolDisplayName } from "@/components/tools/ToolCall";
import { ThinkingBlock } from "./ThinkingBlock.tsx";

type ProcessBlock = Extract<TurnBlock, { kind: "thinking" | "tools" }>;

type ProcessStatus =
  | { kind: "thinking" | "running"; text: string }
  | { kind: "done" | "failed"; text: string };

function latestStatus(
  blocks: ProcessBlock[],
  labels: TimelineLabels,
): ProcessStatus {
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (!block) continue;
    if (block.kind === "thinking") {
      if (block.streaming) {
        return { kind: "thinking", text: labels.thinkingInProgress };
      }
      continue;
    }
    for (let toolIndex = block.tools.length - 1; toolIndex >= 0; toolIndex -= 1) {
      const tool = block.tools[toolIndex];
      if (!tool) continue;
      if (tool.state === "running") {
        return {
          kind: "running",
          text: labels.executingTool(toolDisplayName(tool.name)),
        };
      }
    }
  }
  const tools = blocks.flatMap((block) => (block.kind === "tools" ? block.tools : []));
  if (tools.length === 0) return { kind: "done", text: labels.thinkingDone };
  const lastTool = tools[tools.length - 1];
  if (lastTool && lastTool.state === "fail") {
    return {
      kind: "failed",
      text: labels.failed(lastTool.code),
    };
  }
  const failure = [...tools].reverse().find((tool) => tool.state === "fail");
  if (failure) {
    return {
      kind: "failed",
      text: labels.completedWithFailures(failure.code),
    };
  }
  return { kind: "done", text: labels.completed };
}

function processBlocksEqual(left: ProcessBlock[], right: ProcessBlock[]): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (!a || !b || a.kind !== b.kind || a.step !== b.step) return false;
    if (a.kind === "thinking" && b.kind === "thinking") {
      if (a.text !== b.text || a.streaming !== b.streaming) return false;
      continue;
    }
    if (a.kind === "tools" && b.kind === "tools") {
      if (a.tools.length !== b.tools.length) return false;
      for (let toolIndex = 0; toolIndex < a.tools.length; toolIndex += 1) {
        const lt = a.tools[toolIndex];
        const rt = b.tools[toolIndex];
        if (!lt || !rt) return false;
        if (
          lt.callId !== rt.callId ||
          lt.name !== rt.name ||
          lt.step !== rt.step ||
          lt.state !== rt.state ||
          lt.ok !== rt.ok ||
          lt.code !== rt.code ||
          lt.preview !== rt.preview ||
          lt.output !== rt.output ||
          lt.args !== rt.args
        ) {
          return false;
        }
      }
    }
  }
  return true;
}

function TurnProcessView({
  blocks,
  revision = 0,
}: {
  blocks: ProcessBlock[];
  revision?: number;
}) {
  const thinkingCount = blocks.filter((block) => block.kind === "thinking").length;
  const toolCount = blocks.reduce(
    (total, block) => total + (block.kind === "tools" ? block.tools.length : 0),
    0,
  );
  const active = blocks.some(
    (block) =>
      (block.kind === "thinking" && block.streaming) ||
      (block.kind === "tools" && block.tools.some((tool) => tool.state === "running")),
  );
  const labels = useTimelineLabels();
  const status = latestStatus(blocks, labels);
  const [open, setOpen] = useState(active);
  const lastActive = useRef(active);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);
  const frameRef = useRef<number | null>(null);

  function scheduleScroll() {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const element = contentRef.current;
      if (element) element.scrollTop = element.scrollHeight;
    });
  }

  useEffect(() => {
    if (active !== lastActive.current) {
      setOpen(active);
      lastActive.current = active;
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    stickRef.current = true;
    scheduleScroll();
  }, [active]);

  useEffect(() => {
    if (!active || !stickRef.current) return;
    scheduleScroll();
  }, [active, revision]);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  const summary = labels.processSummary(thinkingCount, toolCount);

  return (
    <Collapsible
      className="group/process not-prose w-full"
      open={open}
      onOpenChange={setOpen}
    >
      <CollapsibleTrigger
        aria-label={labels.processTitle}
        className="group/head flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/40"
      >
        <div className="flex min-w-0 items-center gap-2">
          {active ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Spinner className="size-3 shrink-0 text-muted-foreground" />
              <Shimmer as="span" className="truncate text-[12px] font-medium" duration={1.8}>
                {status.text}
              </Shimmer>
            </span>
          ) : (
            <span
              className={cn(
                "truncate text-[12px] font-medium",
                status.kind === "failed" ? "text-destructive" : "text-emerald-600",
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
          className="ml-2 mt-1 max-h-96 space-y-1 overflow-y-auto overscroll-contain border-l border-border/40 pb-1 pl-3 pr-1"
        >
          {blocks.map((block) =>
            block.kind === "thinking" ? (
              <ThinkingBlock
                key={`thinking-${block.step}`}
                plain
                text={block.text}
                streaming={block.streaming}
              />
            ) : (
              <ToolPanel key={`tools-${block.step}`} tools={block.tools} variant="plain" />
            ),
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export const TurnProcess = memo(
  TurnProcessView,
  (previous, next) => processBlocksEqual(previous.blocks, next.blocks),
);
