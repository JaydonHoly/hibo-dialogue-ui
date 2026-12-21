import {
  memo,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { MessageResponse } from "@/components/base/message";
import {
  useTimelineConfig,
  useTimelineFileBrowser,
} from "@/components/Timeline/context";

const STREAM_RENDER_INTERVAL = 50;
// Streamdown's default sanitizer only allows http(s)/mailto/tel links, so
// configured local file link schemes are rewritten to a temporary https prefix
// for rendering and restored to their canonical form when a link is clicked.
const PREVIEW_LINK_PREFIX = "https://hibo-preview.invalid/";
const DEFAULT_LINK_SCHEMES = ["preview"];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function rewritePreviewLinks(markdown: string, schemes: string[]): string {
  let result = markdown;
  for (const rawScheme of schemes) {
    const scheme = rawScheme.trim().replace(/[^A-Za-z0-9+.-]/g, "");
    if (!scheme) continue;
    const escaped = escapeRegExp(scheme);
    result = result
      .replace(
        new RegExp(`(\\]\\(\\s*<?)(${escaped}:\\/\\/)([^)\\s>]+)`, "gi"),
        (_match, prefix: string, _scheme: string, rest: string) =>
          `${prefix}${PREVIEW_LINK_PREFIX}${scheme}/${rest}`,
      )
      .replace(
        new RegExp(
          `(^\\s*\\[[^\\]]+\\]:\\s*<?)(${escaped}:\\/\\/)(\\S+?)(>?)$`,
          "gmi",
        ),
        (
          _match,
          prefix: string,
          _scheme: string,
          rest: string,
          suffix: string,
        ) => `${prefix}${PREVIEW_LINK_PREFIX}${scheme}/${rest}${suffix}`,
      );
  }
  return result;
}

function restorePreviewHref(href: string): string {
  if (!href.startsWith(PREVIEW_LINK_PREFIX)) return href;
  const rest = href.slice(PREVIEW_LINK_PREFIX.length);
  const separator = rest.indexOf("/");
  if (separator <= 0) return href;
  return `${rest.slice(0, separator)}://${rest.slice(separator + 1)}`;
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
  const config = useTimelineConfig();
  const fileBrowser = useTimelineFileBrowser();
  const linkSchemes =
    config.fileBrowser?.linkSchemes ?? DEFAULT_LINK_SCHEMES;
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
        {rewritePreviewLinks(displayText, linkSchemes)}
      </MessageResponse>
    </div>
  );
}

export const Markdown = memo(MarkdownView);
