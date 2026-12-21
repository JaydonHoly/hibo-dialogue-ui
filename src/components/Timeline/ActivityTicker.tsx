import {
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";
import { AlertTriangleIcon } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { TimelineLatestActivity } from "./activity.ts";

function scrollToLatest(element: HTMLElement | null): void {
  if (!element) return;
  element.scrollLeft = element.scrollWidth;
}

function useFollowLatest(
  content: string,
): RefObject<HTMLSpanElement | null> {
  const viewportRef = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    scrollToLatest(viewportRef.current);
    let frame: number | null = null;
    if (typeof requestAnimationFrame === "function") {
      frame = requestAnimationFrame(() => {
        frame = null;
        scrollToLatest(viewportRef.current);
      });
    }
    return () => {
      if (frame !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(frame);
      }
    };
  }, [content]);
  useEffect(() => {
    const element = viewportRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      scrollToLatest(viewportRef.current);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return viewportRef;
}

export function ActivityTicker({
  activity,
  fallback,
  statusLabel,
  separator,
  className,
}: {
  activity: TimelineLatestActivity;
  fallback: string;
  statusLabel: string;
  separator: string;
  className?: string;
}) {
  const text = activity.text || fallback;
  const viewportRef = useFollowLatest(text);
  const running = activity.status === "running" || activity.streaming;
  const failed = activity.status === "error";
  const fullLabel = `${statusLabel}${separator}${activity.fullText || text}`;
  return (
    <span
      className="flex min-w-0 flex-1 items-center gap-1.5"
      title={fullLabel}
    >
      {running ? (
        <Spinner className="size-3 shrink-0 text-muted-foreground/70" />
      ) : failed ? (
        <AlertTriangleIcon className="size-3 shrink-0 text-destructive/80" />
      ) : null}
      <span
        className={cn(
          "shrink-0 whitespace-nowrap text-[12px] leading-5",
          running
            ? "text-foreground/80"
            : failed
              ? "text-destructive/90"
              : "text-muted-foreground/85",
        )}
      >
        {statusLabel}
      </span>
      <span className="shrink-0 text-[12px] leading-5 text-muted-foreground/35">
        {separator}
      </span>
      <span
        ref={viewportRef}
        className={cn(
          "hibo-activity-line min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-[12px] leading-5",
          running
            ? "text-foreground/80"
            : failed
              ? "text-destructive/90"
              : "text-muted-foreground",
          className,
        )}
        aria-label={fullLabel}
      >
        <span className="inline-block whitespace-nowrap align-bottom">{text}</span>
      </span>
    </span>
  );
}
