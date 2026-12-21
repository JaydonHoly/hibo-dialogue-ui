import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Code2Icon, EyeIcon, Maximize2Icon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface HtmlPreviewProps {
  code: string;
  isIncomplete?: boolean;
  language?: string;
  meta?: string;
}

const SANDBOX = "allow-scripts";
const MIN_HEIGHT = 48;
const MAX_HEIGHT = 360;

function withResizeScript(code: string, id: string): string {
  const script =
    `<script>(function(){var id=${JSON.stringify(id)};` +
    `function send(){var b=document.body;` +
    `var h=Math.max(document.documentElement.getBoundingClientRect().height,b?b.getBoundingClientRect().height:0,b?b.scrollHeight:0);` +
    `parent.postMessage({type:"html-preview-height",id:id,height:h},"*");}` +
    `window.addEventListener("load",send);window.addEventListener("resize",send);` +
    `if(window.ResizeObserver){new ResizeObserver(send).observe(document.documentElement);}` +
    `setTimeout(send,50);setTimeout(send,300);})();</script>`;
  if (/<\/body\s*>/i.test(code)) {
    return code.replace(/<\/body\s*>/i, `${script}</body>`);
  }
  return `${code}${script}`;
}

function PreviewFrame({
  code,
  title,
  className,
  autoHeight = false,
}: {
  code: string;
  title: string;
  className?: string;
  autoHeight?: boolean;
}) {
  const id = useId();
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!autoHeight) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      const data = event.data as
        | { type?: string; id?: string; height?: number }
        | null;
      if (!data || data.type !== "html-preview-height" || data.id !== id) return;
      const next = Math.ceil(Number(data.height) || 0);
      if (next <= 0) return;
      setHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, next)));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [autoHeight, id]);

  return (
    <iframe
      ref={frameRef}
      className={cn("block w-full border-0 bg-white", className)}
      style={autoHeight && height ? { height: `${height}px` } : undefined}
      sandbox={SANDBOX}
      srcDoc={autoHeight ? withResizeScript(code, id) : code}
      title={title}
      referrerPolicy="no-referrer"
    />
  );
}

export function HtmlPreview({ code, isIncomplete = false }: HtmlPreviewProps) {
  const [showCode, setShowCode] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = previewRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded]);

  return (
    <div
      ref={previewRef}
      className="group not-prose relative my-2"
      data-streamdown="html-preview"
    >
      <div className="pointer-events-none absolute top-2 right-2 z-10 flex items-center gap-1 rounded-lg border border-border/70 bg-background/90 px-1 py-0.5 opacity-0 shadow-sm backdrop-blur transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
        <span className="px-1 font-mono text-[10px] lowercase text-muted-foreground">html</span>
        <button
          className="pointer-events-auto grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          type="button"
          title={showCode ? "查看预览" : "查看源码"}
          aria-label={showCode ? "查看预览" : "查看源码"}
          onClick={() => setShowCode((value) => !value)}
        >
          {showCode ? <EyeIcon className="size-3.5" /> : <Code2Icon className="size-3.5" />}
        </button>
        <button
          className="pointer-events-auto grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
          type="button"
          title="放大预览"
          aria-label="放大预览"
          disabled={isIncomplete}
          onClick={() => setExpanded(true)}
        >
          <Maximize2Icon className="size-3.5" />
        </button>
      </div>
      {showCode ? (
        <pre className="max-h-72 overflow-auto rounded-lg bg-muted/40 px-3.5 py-3 font-mono text-[11.5px] leading-relaxed text-muted-foreground">
          {code}
        </pre>
      ) : isIncomplete ? (
        <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">
          正在生成 HTML…
        </div>
      ) : visible ? (
        <PreviewFrame
          autoHeight
          className="min-h-16 transition-[height] duration-150"
          code={code}
          title="HTML 预览"
        />
      ) : (
        <div className="h-24 animate-pulse rounded-lg bg-muted/30" aria-hidden="true" />
      )}
      {expanded
        ? createPortal(
            <div
              className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-6"
              role="dialog"
              aria-modal="true"
              aria-label="HTML 预览"
              onClick={() => setExpanded(false)}
            >
              <div
                className="flex h-[82vh] w-[min(1080px,92vw)] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                  <span className="font-mono text-xs text-muted-foreground">html 预览</span>
                  <button
                    className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    type="button"
                    aria-label="关闭预览"
                    onClick={() => setExpanded(false)}
                  >
                    <XIcon className="size-4" />
                  </button>
                </div>
                {isIncomplete ? (
                  <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
                    正在生成 HTML…
                  </div>
                ) : (
                  <PreviewFrame
                    className="min-h-0 flex-1"
                    code={code}
                    title="HTML 预览（放大）"
                  />
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
