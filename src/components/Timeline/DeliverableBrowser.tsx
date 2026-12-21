import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ExternalLinkIcon,
  FileTextIcon,
  RotateCwIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { defaultTimelineLabels, type TimelineLabels } from "../../core/labels.ts";

export interface DeliverableBrowserTab {
  id: string;
  title: string;
  url: string;
  path?: string;
}

export interface DeliverableBrowserPreviewProps {
  tab: DeliverableBrowserTab;
  loading: boolean;
  error: boolean;
  reload: () => void;
  defaultPreview: ReactNode;
}

export interface DeliverableBrowserProps {
  open: boolean;
  tabs: DeliverableBrowserTab[];
  activeTabId: string | null;
  onTabChange: (id: string) => void;
  onCloseTab: (id: string) => void;
  onClose: () => void;
  onOpenExternal?: (tab: DeliverableBrowserTab) => void;
  onReload?: (tab: DeliverableBrowserTab) => void;
  renderPreview?: (props: DeliverableBrowserPreviewProps) => ReactNode;
  sandbox?: string;
  labels?: TimelineLabels;
  className?: string;
}

const DEFAULT_SANDBOX =
  "allow-scripts allow-forms allow-modals allow-popups allow-downloads";

const navButtonClass =
  "grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground/75 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function DeliverableBrowser({
  open,
  tabs,
  activeTabId,
  onTabChange,
  onCloseTab,
  onClose,
  onOpenExternal,
  onReload,
  renderPreview,
  sandbox = DEFAULT_SANDBOX,
  labels,
  className,
}: DeliverableBrowserProps) {
  const text = labels ?? defaultTimelineLabels();
  const active = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0] ?? null;
  const [reloadNonce, setReloadNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    return () => {
      previousFocusRef.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    setLoading(true);
    setError(false);
  }, [active?.id, active?.url, reloadNonce]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !active) return null;

  function reload() {
    if (!active) return;
    setLoading(true);
    setError(false);
    setReloadNonce((value) => value + 1);
    onReload?.(active);
  }

  function goHistory(direction: "back" | "forward") {
    try {
      const history = iframeRef.current?.contentWindow?.history;
      if (!history) return;
      if (direction === "back") history.back();
      else history.forward();
    } catch {
      // Sandboxed cross-origin previews do not expose history controls.
    }
  }

  function openExternal() {
    if (!active) return;
    if (onOpenExternal) {
      onOpenExternal(active);
      return;
    }
    if (typeof window !== "undefined") {
      window.open(active.url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <section
      className={cn(
        "relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-background text-foreground",
        className,
      )}
      role="dialog"
      aria-label={text.browserTitle}
      data-timeline-browser="true"
    >
      <div
        className="flex h-9 shrink-0 items-end gap-1 overflow-x-auto bg-muted/60 px-2 pt-1.5"
        role="tablist"
        aria-label={text.browserTabs}
      >
        {tabs.map((tab) => {
          const selected = tab.id === active.id;
          return (
            <div
              className={cn(
                "group/tab flex h-7 min-w-[132px] max-w-[220px] flex-1 items-center rounded-t-lg border border-b-0 transition-colors",
                selected
                  ? "border-border/60 bg-background text-foreground"
                  : "border-transparent bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground/85",
              )}
              key={tab.id}
            >
              <button
                className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                type="button"
                role="tab"
                aria-selected={selected}
                title={tab.path ?? tab.url}
                onClick={() => onTabChange(tab.id)}
              >
                <FileTextIcon className="size-3.5 shrink-0 text-muted-foreground/65" />
                <span className="truncate text-[11.5px] font-medium">{tab.title}</span>
              </button>
              <button
                className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground/45 opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/tab:opacity-100"
                type="button"
                aria-label={text.browserCloseTab(tab.title)}
                title={text.browserCloseTab(tab.title)}
                onClick={() => onCloseTab(tab.id)}
              >
                <XIcon className="size-3" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border/60 bg-muted/25 px-2">
        <button
          className={navButtonClass}
          type="button"
          aria-label={text.browserBack}
          title={text.browserBack}
          onClick={() => goHistory("back")}
        >
          <ArrowLeftIcon className="size-3.5" />
        </button>
        <button
          className={navButtonClass}
          type="button"
          aria-label={text.browserForward}
          title={text.browserForward}
          onClick={() => goHistory("forward")}
        >
          <ArrowRightIcon className="size-3.5" />
        </button>
        <button
          className={navButtonClass}
          type="button"
          aria-label={text.browserReload}
          title={text.browserReload}
          onClick={reload}
        >
          <RotateCwIcon className={cn("size-3.5", loading && "animate-spin")} />
        </button>
        <div
          className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-full border border-border/55 bg-background px-3 text-[11px] text-muted-foreground/75"
          title={active.url}
          aria-label={text.browserAddress}
        >
          <span className="size-1.5 shrink-0 rounded-full bg-emerald-500/75" />
          <span className="truncate">{active.path ?? active.url}</span>
        </div>
        <button
          className={navButtonClass}
          type="button"
          aria-label={text.browserOpenExternal}
          title={text.browserOpenExternal}
          onClick={openExternal}
        >
          <ExternalLinkIcon className="size-3.5" />
        </button>
        <button
          className={navButtonClass}
          type="button"
          aria-label={text.browserClose}
          title={text.browserClose}
          onClick={onClose}
        >
          <XIcon className="size-3.5" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1 bg-white">
        {loading && !error ? (
          <div
            className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-primary/70"
            aria-hidden="true"
          />
        ) : null}
        {loading && !error ? (
          <span className="sr-only" role="status">
            {text.browserLoading}
          </span>
        ) : null}
        {error ? (
          <div className="absolute inset-0 z-20 grid place-items-center bg-background p-6 text-center">
            <div className="flex flex-col items-center gap-2">
              <div className="text-sm font-medium text-destructive">
                {text.browserLoadFailed}
              </div>
              <div className="max-w-full break-all text-[11px] text-muted-foreground/70">
                {active.path ?? active.url}
              </div>
              <button
                className="mt-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                type="button"
                onClick={reload}
              >
                {text.browserRetry}
              </button>
            </div>
          </div>
        ) : null}
        {(() => {
          const iframe = (
            <iframe
              ref={iframeRef}
              key={`${active.id}:${reloadNonce}`}
              className="size-full border-0 bg-white"
              src={active.url}
              title={active.title}
              sandbox={sandbox}
              referrerPolicy="no-referrer"
              onLoad={() => {
                setLoading(false);
                setError(false);
              }}
              onError={() => {
                setLoading(false);
                setError(true);
              }}
            />
          );
          return renderPreview
            ? renderPreview({
                tab: active,
                loading,
                error,
                reload,
                defaultPreview: iframe,
              })
            : iframe;
        })()}
      </div>
    </section>
  );
}
