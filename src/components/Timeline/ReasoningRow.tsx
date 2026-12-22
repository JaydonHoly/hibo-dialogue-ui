import { memo, useMemo, useState } from "react";
import { DisclosureRow } from "@/components/base/disclosure-row.tsx";
import { SparklesIcon } from "lucide-react";
import type { TimelineThinkingBlock } from "../../core/timeline.ts";
import type { TimelineProcessPolicy } from "../../core/process-display.ts";
import { useTimelineLabels } from "./context.tsx";

function firstLine(text: string): string {
  const newline = text.indexOf("\n");
  return newline === -1 ? text : text.slice(0, newline);
}

function latestCompletedParagraphFirstLine(text: string): string {
  let summary = "";
  let paragraphStart = 0;
  const separator = /\r?\n(?:[\t ]*\r?\n)+/g;
  while (true) {
    const nextParagraph = separator.exec(text);
    const paragraphEnd =
      nextParagraph === null
        ? text.length
        : nextParagraph.index + nextParagraph[0].indexOf("\n");
    const newline = text.indexOf("\n", paragraphStart);
    if (newline !== -1 && newline <= paragraphEnd) {
      const candidate = text.slice(paragraphStart, newline).trim();
      if (candidate !== "") summary = candidate;
    }
    if (nextParagraph === null) return summary;
    paragraphStart = nextParagraph.index + nextParagraph[0].length;
  }
}

export const ReasoningRow = memo(function ReasoningRow({
  block,
  running,
  policy,
}: {
  block: TimelineThinkingBlock;
  running: boolean;
  policy: TimelineProcessPolicy;
}) {
  const labels = useTimelineLabels();
  const [open, setOpen] = useState(false);
  const summaryText = running
    ? latestCompletedParagraphFirstLine(block.text)
    : firstLine(block.text);
  const summary = useMemo(
    () => summaryText.replaceAll("**", "").trim(),
    [summaryText],
  );
  const preview =
    !open &&
    summary !== "" &&
    (running || policy.settledReasoningPreview);
  const collapsedContent = preview ? (
    <>
      <span
        className="mx-2 h-0.5 w-0.5 shrink-0 rounded-full bg-muted-foreground/45"
        aria-hidden="true"
        data-shimmer-decoration=""
      />
      <span
        className="min-w-0 flex-1 overflow-hidden text-[13px] leading-6"
        data-streaming={running || undefined}
      >
        <span
          className={
            running
              ? "block overflow-hidden text-clip whitespace-nowrap"
              : "block overflow-hidden text-ellipsis whitespace-nowrap"
          }
        >
          {summary}
        </span>
      </span>
    </>
  ) : null;
  return (
    <div
      data-variant="think"
      data-state={running ? "running" : "ok"}
      data-expanded={open || undefined}
      className="flex min-w-0 flex-col"
    >
      <DisclosureRow
        icon={<SparklesIcon className="size-[14px]" />}
        title={labels.reasoningTitle}
        running={running}
        open={open}
        expandable
        expandOnRowClick
        onToggle={() => setOpen((value) => !value)}
        titleClassName="font-normal"
        rowClassName={open ? "sticky top-0 z-[1] bg-background" : undefined}
        collapsedContent={collapsedContent}
      >
        <div className="min-w-0 whitespace-pre-wrap break-words pb-1 pl-[22px] pt-1 text-[13px] leading-5 text-muted-foreground">
          {block.text}
        </div>
      </DisclosureRow>
    </div>
  );
});
