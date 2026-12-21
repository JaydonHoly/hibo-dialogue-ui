import {
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";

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
  text,
  fullText,
  running = false,
  failed = false,
  mono = false,
  className,
}: {
  text: string;
  fullText?: string;
  running?: boolean;
  failed?: boolean;
  mono?: boolean;
  className?: string;
}) {
  const viewportRef = useFollowLatest(text);
  return (
    <span
      ref={viewportRef}
      className={cn(
        "hibo-activity-line min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-[13px] leading-5",
        mono && "font-mono text-[12px]",
        running
          ? "text-foreground/85"
          : failed
            ? "text-destructive/90"
            : "text-foreground/75",
        className,
      )}
      title={fullText || text}
      aria-label={fullText || text}
    >
      <span className="inline-block whitespace-nowrap align-bottom">{text}</span>
    </span>
  );
}
