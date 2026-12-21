import {
  memo,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { MessageResponse } from "@/components/base/message";
import { useTimelineFileBrowser } from "@/components/Timeline/context";

const STREAM_RENDER_INTERVAL = 50;
// Streamdown's default sanitizer only allows http(s)/mailto/tel links, so
// preview:// links are rewritten to a temporary https prefix for rendering
// and restored to their canonical form when a link is clicked.
const PREVIEW_LINK_PREFIX = "https://hibo-preview.invalid/";

function rewritePreviewLinks(markdown: string): string {
  return markdown
    .replace(
      /(\]\(\s*<?)(preview:\/\/)([^)\s>]+)/gi,
      (_match, prefix: string, _scheme: string, rest: string) =>
        `${prefix}${PREVIEW_LINK_PREFIX}${rest}`,
    )
    .replace(
      /(^\s*\[[^\]]+\]:\s*<?)(preview:\/\/)(\S+?)(>?)$/gm,
      (_match, prefix: string, _scheme: string, rest: string, suffix: string) =>
        `${prefix}${PREVIEW_LINK_PREFIX}${rest}${suffix}`,
    );
}

function restorePreviewHref(href: string): string {
  return href.startsWith(PREVIEW_LINK_PREFIX)
    ? `preview://${href.slice(PREVIEW_LINK_PREFIX.length)}`
    : href;
}

export interface MarkdownProps {
  text: string;
  streaming?: boolean;
  className?: string;
  onLinkClick?: (
    href: string,
    event: ReactMouseEvent<HTMLDivElement>,
  ) => boolean | void;
}

function MarkdownView({
  text,
  streaming = false,
  className,
  onLinkClick,
}: MarkdownProps) {
  const fileBrowser = useTimelineFileBrowser();
  const [displayText, setDisplayText] = useState(text);
  const lastRenderRef = useRef(0);

  useEffect(() => {
    if (displayText === text) return;
    if (!streaming) {
      setDisplayText(text);
      return;
    }
    const elapsed = performance.now() - lastRenderRef.current;
    const delay = Math.max(0, STREAM_RENDER_INTERVAL - elapsed);
    const timer = window.setTimeout(() => {
      lastRenderRef.current = performance.now();
      setDisplayText(text);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [displayText, streaming, text]);

  if (!displayText) return null;
  return (
    <div
      className={className}
      onClick={(event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const anchor = target.closest("a[href]");
        if (!anchor) return;
        const href = anchor.getAttribute("href");
        if (!href) return;
        const restoredHref = restorePreviewHref(href);
        const handled = onLinkClick
          ? onLinkClick(restoredHref, event)
          : fileBrowser.handleLinkClick(restoredHref, {
              newTab: event.metaKey || event.ctrlKey,
              metaKey: event.metaKey,
              ctrlKey: event.ctrlKey,
              shiftKey: event.shiftKey,
            });
        if (handled) event.preventDefault();
      }}
    >
      <MessageResponse isAnimating={streaming}>
        {rewritePreviewLinks(displayText)}
      </MessageResponse>
    </div>
  );
}

export const Markdown = memo(MarkdownView);
