import { memo, useEffect, useRef, useState, type ReactNode, type UIEvent } from "react";
import { Shimmer } from "@/components/base/shimmer";
import { useTimelineLabels } from "@/components/Timeline/context";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronRightIcon } from "lucide-react";

function ThinkingIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 12c2.1-2.8 4.1-4.4 6.4-4.4a4.4 4.4 0 0 1 0 8.8c-2.3 0-4.3-1.6-6.4-4.4Zm0 0c-2.1 2.8-4.1 4.4-6.4 4.4a4.4 4.4 0 0 1 0-8.8c2.3 0 4.3 1.6 6.4 4.4Z" />
    </svg>
  );
}

function ThinkingBlockView({
  text,
  streaming,
  icon,
  plain = false,
}: {
  text: string;
  streaming: boolean;
  icon?: ReactNode;
  plain?: boolean;
}) {
  const labels = useTimelineLabels();
  const [open, setOpen] = useState(false);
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
    if (open) {
      stickRef.current = true;
      if (streaming) scheduleScroll();
    }
  }, [open, streaming]);

  useEffect(() => {
    if (!streaming || !open || !stickRef.current) return;
    scheduleScroll();
  }, [open, streaming, text]);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    const element = event.currentTarget;
    stickRef.current = element.scrollHeight - element.clientHeight - element.scrollTop < 24;
  }

  if (plain) {
    return (
      <Collapsible
        className="group/thinking not-prose w-full"
        open={open}
        onOpenChange={setOpen}
      >
        <CollapsibleTrigger className="group/head flex w-full items-center justify-between gap-2 rounded-md px-0.5 py-1 text-left transition-colors hover:bg-muted/40">
          <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">
            {icon ?? <ThinkingIcon className="size-3.5 shrink-0 text-muted-foreground" />}
            {streaming ? (
              <Shimmer as="span" className="font-medium" duration={1.8}>
                {labels.thinkingInProgress}
              </Shimmer>
            ) : (
              <span className="font-medium">{labels.thinking}</span>
            )}
          </div>
          <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground/50 opacity-0 transition-all group-hover/head:opacity-100 group-focus-within/head:opacity-100 group-data-[open]/thinking:rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent className="data-[closed]:fade-out-0 data-[closed]:slide-out-to-top-2 data-[open]:slide-in-from-top-2 outline-none data-[closed]:animate-out data-[open]:animate-in">
          <div
            ref={contentRef}
            onScroll={handleScroll}
            className="max-h-48 overflow-auto whitespace-pre-wrap break-words py-1 pl-[22px] pr-0.5 text-xs leading-relaxed text-muted-foreground"
          >
            {text}
            {streaming ? (
              <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-muted-foreground/60 align-middle" />
            ) : null}
          </div>
        </CollapsibleContent>
      </Collapsible>
    );
  }

  return (
    <Collapsible
      className="group/thinking not-prose w-full rounded-md border border-border/60 bg-muted/25"
      open={open}
      onOpenChange={setOpen}
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left">
        <div className="flex min-w-0 items-center gap-2">
          {icon ?? <ThinkingIcon className="size-3.5 shrink-0 text-muted-foreground" />}
          {streaming ? (
            <Shimmer as="span" className="text-[12px] font-medium" duration={1.8}>
              {labels.thinkingInProgress}
            </Shimmer>
          ) : (
            <span className="text-[12px] font-medium text-muted-foreground">
              {labels.thinkingProcess}
            </span>
          )}
        </div>
        <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[open]/thinking:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="data-[closed]:fade-out-0 data-[closed]:slide-out-to-top-2 data-[open]:slide-in-from-top-2 outline-none data-[closed]:animate-out data-[open]:animate-in">
        <div
          ref={contentRef}
          onScroll={handleScroll}
          className="max-h-60 overflow-auto whitespace-pre-wrap break-words border-t border-border/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground"
        >
          {text}
          {streaming ? (
            <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-muted-foreground/60 align-middle" />
          ) : null}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export const ThinkingBlock = memo(ThinkingBlockView);
