import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CollapsibleRegion } from "@/components/base/collapsible-region.tsx";
import { DisclosureRow } from "@/components/base/disclosure-row.tsx";
import { cn } from "@/lib/utils";
import type { TimelineProcessPolicy } from "../../core/process-display.ts";
import type { TimelineThinkingBlock } from "../../core/timeline.ts";
import { ProcessIcon } from "./ProcessIcon.tsx";
import { ReasoningRow } from "./ReasoningRow.tsx";
import { ToolView } from "./ToolView.tsx";
import type { TimelineProcessBlock, TimelineRenderContext } from "./context.tsx";
import {
  processGroupSummary,
  processGroupTitle,
  type ProcessCategory,
} from "./process-summary.ts";

export const ProcessGroup = memo(function ProcessGroup({
  blocks,
  live,
  grouped,
  policy,
  context,
}: {
  blocks: TimelineProcessBlock[];
  /** The group is still being produced by an open turn. */
  live: boolean;
  /** Whether this group is presented as a collapsed disclosure. */
  grouped: boolean;
  policy: TimelineProcessPolicy;
  context: TimelineRenderContext;
}) {
  const { config, labels } = context;
  const [open, setOpen] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef(true);
  const [edges, setEdges] = useState({ top: false, bottom: false });

  const summary = useMemo(() => processGroupSummary(blocks), [blocks]);
  const title = useMemo(
    () => processGroupTitle(summary, !live, policy, labels),
    [summary, live, policy, labels],
  );
  const iconCategory: ProcessCategory = live
    ? (summary.running ?? "thinking")
    : (summary.counts[0]?.kind ?? "thinking");

  const syncEdges = useCallback(() => {
    const body = bodyRef.current;
    if (!body) return;
    const top = body.scrollTop > 1;
    const bottom = body.scrollTop + body.clientHeight < body.scrollHeight - 1;
    setEdges((previous) =>
      previous.top === top && previous.bottom === bottom
        ? previous
        : { top, bottom },
    );
  }, []);

  useLayoutEffect(() => {
    if (!grouped || !open) {
      setEdges({ top: false, bottom: false });
      return;
    }
    const body = bodyRef.current;
    if (!body) return;
    nearBottomRef.current = true;
    body.scrollTop = live ? body.scrollHeight : 0;
    syncEdges();
  }, [grouped, open, live, syncEdges]);

  useEffect(() => {
    if (!grouped || !open || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const body = bodyRef.current;
      if (body && live && nearBottomRef.current) {
        body.scrollTop = body.scrollHeight;
      }
      syncEdges();
    });
    if (bodyRef.current) observer.observe(bodyRef.current);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [grouped, open, live, syncEdges]);

  useLayoutEffect(() => {
    if (!grouped || !open) return;
    const body = bodyRef.current;
    if (body && live && nearBottomRef.current) {
      body.scrollTop = body.scrollHeight;
    }
    syncEdges();
  }, [blocks, grouped, open, live, syncEdges]);

  const thinkingRenderer = config.components.Thinking;
  const toolsRenderer = config.components.Tools;

  const rows = blocks.map((block) => {
    if (block.kind === "thinking") {
      const thinking: TimelineThinkingBlock = block;
      return (
        <div key={thinking.id} className={cn(config.classNames.thinking)}>
          {thinkingRenderer ? (
            (() => {
              const CustomThinking = thinkingRenderer;
              return <CustomThinking block={thinking} context={context} />;
            })()
          ) : (
            <ReasoningRow
              block={thinking}
              running={Boolean(thinking.streaming)}
              policy={policy}
            />
          )}
        </div>
      );
    }
    if (toolsRenderer) {
      const CustomTools = toolsRenderer;
      return (
        <div key={block.id}>
          <CustomTools block={block} context={context} />
        </div>
      );
    }
    return (
      <div key={block.id} className="flex flex-col gap-1.5">
        {block.tools.map((tool) => (
          <ToolView key={tool.id} tool={tool} context={context} plain />
        ))}
      </div>
    );
  });

  const bodyClassName = cn(
    "min-w-0",
    grouped ? "hibo-process-body" : "hibo-process-body-expanded",
    grouped && open && edges.top && "hibo-process-fade-top",
    grouped && open && edges.bottom && "hibo-process-fade-bottom",
    config.classNames.processContent,
  );

  return (
    <div
      className={cn("min-w-0", config.classNames.process)}
      data-step-process=""
      data-group-expanded-mode={!grouped || undefined}
    >
      <div hidden={!grouped}>
        <DisclosureRow
          icon={<ProcessIcon category={iconCategory} running={live} />}
          title={title}
          running={live}
          open={open}
          expandable
          expandOnRowClick
          onToggle={() => setOpen((value) => !value)}
          rowClassName={cn("w-full", open && "pb-2")}
          titleClassName="min-w-0 flex-1 truncate"
          className={config.classNames.processHeader}
        />
      </div>
      <CollapsibleRegion open={!grouped || open}>
        <div
          ref={bodyRef}
          className={bodyClassName}
          data-step-process-body=""
          onScroll={(event) => {
            const body = event.currentTarget;
            nearBottomRef.current =
              body.scrollHeight - body.clientHeight - body.scrollTop < 24;
            syncEdges();
          }}
        >
          <div ref={contentRef} className="flex flex-col gap-1.5" data-step-process-content="">
            {rows}
          </div>
        </div>
      </CollapsibleRegion>
    </div>
  );
});
