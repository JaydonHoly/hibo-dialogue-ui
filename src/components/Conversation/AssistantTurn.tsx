import { Fragment, memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
} from "@/components/base/message";
import { Shimmer } from "@/components/base/shimmer";
import { useTimelineLabels } from "@/components/Timeline/context";
import { Spinner } from "@/components/ui/spinner";
import { ToolPanel } from "@/components/tools/ToolPanel";
import { CheckIcon, CopyIcon } from "lucide-react";
import { getTurnBlocks, type TurnBlock, type TurnEntry } from "../../core/transcript.ts";
import { Markdown } from "./Markdown.tsx";
import { ThinkingBlock } from "./ThinkingBlock.tsx";
import { TurnProcess } from "./TurnProcess.tsx";

function formatElapsed(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function TurnRunningStatus({ startedAt }: { startedAt: string | null }) {
  const labels = useTimelineLabels();
  const fallbackStart = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const parsed = startedAt ? Date.parse(startedAt) : Number.NaN;
  const start = Number.isFinite(parsed) ? parsed : fallbackStart.current;
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
      <Spinner className="size-3.5" />
      <Shimmer className="font-medium" duration={1.8}>
        {labels.runningElapsed}
      </Shimmer>
      <span className="tabular-nums">{formatElapsed(now - start)}</span>
    </div>
  );
}

type ProcessBlock = Extract<TurnBlock, { kind: "thinking" | "tools" }>;
type RenderGroup =
  | { kind: "text"; block: Extract<TurnBlock, { kind: "text" }> }
  | { kind: "process"; key: string; blocks: ProcessBlock[] };

function groupTurnBlocks(blocks: TurnBlock[]): RenderGroup[] {
  const groups: RenderGroup[] = [];
  let process: ProcessBlock[] = [];
  const flush = () => {
    if (process.length === 0) return;
    groups.push({
      kind: "process",
      key: `process-${process[0]?.step ?? 0}-${groups.length}`,
      blocks: process,
    });
    process = [];
  };
  for (const block of blocks) {
    if (block.kind === "text") {
      flush();
      groups.push({ kind: "text", block });
    } else {
      process.push(block);
    }
  }
  flush();
  return groups;
}

function AssistantTurnView({
  turn,
  revision = 0,
}: {
  turn: TurnEntry;
  revision?: number;
}) {
  const labels = useTimelineLabels();
  const blocks = getTurnBlocks(turn);
  const groups = useMemo(() => groupTurnBlocks(blocks), [blocks]);
  const [copied, setCopied] = useState(false);
  const fullText = blocks
    .filter((block) => block.kind === "text")
    .map((block) => (block.kind === "text" ? block.text : ""))
    .join("\n\n");
  const failureParts = [turn.end?.code, turn.end?.message].filter(
    (part): part is string => Boolean(part),
  );
  const failureDetail = failureParts.length > 0 ? failureParts.join("：") : turn.end?.reason ?? "";
  const failureText = failureDetail ? labels.failureDetail(failureDetail) : labels.failed(turn.end?.code);

  function renderProcessGroup(group: Extract<RenderGroup, { kind: "process" }>) {
    const thinkingCount = group.blocks.filter((block) => block.kind === "thinking").length;
    const toolCount = group.blocks.reduce(
      (total, block) => total + (block.kind === "tools" ? block.tools.length : 0),
      0,
    );
    if (thinkingCount + toolCount > 1) {
      return <TurnProcess key={group.key} blocks={group.blocks} revision={revision} />;
    }
    return (
      <Fragment key={group.key}>
        {group.blocks.map((block) =>
          block.kind === "thinking" ? (
            <ThinkingBlock
              key={`thinking-${block.step}`}
              text={block.text}
              streaming={block.streaming}
            />
          ) : (
            <ToolPanel key={`tools-${block.step}`} tools={block.tools} />
          ),
        )}
      </Fragment>
    );
  }

  async function copyText() {
    if (!fullText) return;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable outside secure contexts.
    }
  }

  return (
    <Message className="gap-2" from="assistant">
      <MessageContent className="w-full max-w-full gap-5">
        {groups.map((group) =>
          group.kind === "text" ? (
            <div
              className="text-[14px] font-normal leading-[1.65] tracking-[0.003em]"
              key={`text-${group.block.step}`}
            >
              <Markdown text={group.block.text} streaming={group.block.streaming} />
            </div>
          ) : (
            renderProcessGroup(group)
          ),
        )}
        {turn.status === "running" ? <TurnRunningStatus startedAt={turn.startedAt} /> : null}
        {turn.status === "blocked" ? (
          <div className="flex items-center gap-1.5 text-xs text-amber-700">
            <span>{labels.blockedWithCode(turn.blocked?.code)}</span>
          </div>
        ) : null}
        {turn.status === "canceled" ? (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>{labels.canceled}</span>
          </div>
        ) : null}
        {turn.status === "failed" ? (
          <div className="flex items-center gap-1.5 text-xs text-destructive">
            <span>{failureText}</span>
          </div>
        ) : null}
      </MessageContent>
      {turn.status === "completed" && fullText ? (
        <MessageActions className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
          <MessageAction
            label={copied ? labels.copied : labels.copy}
            onClick={copyText}
            tooltip={copied ? labels.copied : labels.copyReply}
          >
            {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
          </MessageAction>
        </MessageActions>
      ) : null}
    </Message>
  );
}

export const AssistantTurn = memo(AssistantTurnView, (previous, next) => {
  // 未传 revision 时（独立使用、未经过 Transcript）保持始终更新，避免原地变更漏刷
  if (previous.revision === undefined || next.revision === undefined) return false;
  return previous.revision === next.revision && previous.turn.turnId === next.turn.turnId;
});
