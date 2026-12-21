import { useEffect, useRef, useState } from "react";
import { Shimmer } from "@/components/base/shimmer";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { ChevronRightIcon, ListTreeIcon } from "lucide-react";
import type { TurnBlock } from "../../core/transcript.ts";
import { ToolPanel } from "@/components/tools/ToolPanel";
import { toolDisplayName } from "@/components/tools/ToolCall";
import { ThinkingBlock } from "./ThinkingBlock.tsx";

type ProcessBlock = Extract<TurnBlock, { kind: "thinking" | "tools" }>;

type ProcessStatus =
  | { kind: "thinking" | "running"; text: string }
  | { kind: "done" | "failed"; text: string };

function latestStatus(blocks: ProcessBlock[]): ProcessStatus {
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (!block) continue;
    if (block.kind === "thinking") {
      if (block.streaming) return { kind: "thinking", text: "思考中…" };
      continue;
    }
    for (let toolIndex = block.tools.length - 1; toolIndex >= 0; toolIndex -= 1) {
      const tool = block.tools[toolIndex];
      if (!tool) continue;
      if (tool.state === "running") {
        return { kind: "running", text: `正在执行 ${toolDisplayName(tool.name)}` };
      }
    }
  }
  const tools = blocks.flatMap((block) => (block.kind === "tools" ? block.tools : []));
  if (tools.length === 0) return { kind: "done", text: "思考完成" };
  const lastTool = tools[tools.length - 1];
  if (lastTool && lastTool.state === "fail") {
    return {
      kind: "failed",
      text: lastTool.code ? `执行失败：${lastTool.code}` : "执行失败",
    };
  }
  const failure = [...tools].reverse().find((tool) => tool.state === "fail");
  if (failure) {
    return {
      kind: "failed",
      text: failure.code ? `执行完成 · 有失败（${failure.code}）` : "执行完成 · 有失败",
    };
  }
  return { kind: "done", text: "执行完成" };
}

export function TurnProcess({ blocks }: { blocks: ProcessBlock[] }) {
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
  const status = latestStatus(blocks);
  const [open, setOpen] = useState(active);
  const lastActive = useRef(active);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);

  useEffect(() => {
    if (active !== lastActive.current) {
      setOpen(active);
      lastActive.current = active;
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    stickRef.current = true;
    const element = contentRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [active]);

  useEffect(() => {
    if (!active || !stickRef.current) return;
    const element = contentRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [active, blocks]);

  const summary = [
    thinkingCount > 0 ? `${thinkingCount} 段思考` : null,
    toolCount > 0 ? `${toolCount} 个工具` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Collapsible
      className="group/process not-prose w-full"
      open={open}
      onOpenChange={setOpen}
    >
      <CollapsibleTrigger className="group/head flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/40">
        <div className="flex min-w-0 items-center gap-2">
          <ListTreeIcon className="size-3.5 shrink-0 text-muted-foreground" />
          {active ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Spinner className="size-3 shrink-0 text-muted-foreground" />
              <Shimmer as="span" className="truncate text-[11px] font-medium" duration={1.8}>
                {status.text}
              </Shimmer>
            </span>
          ) : (
            <span
              className={cn(
                "truncate text-[11px] font-medium",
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
          className="ml-[15px] mt-1 max-h-96 space-y-1 overflow-y-auto overscroll-contain border-l border-border/40 pb-1 pl-3 pr-1"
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
