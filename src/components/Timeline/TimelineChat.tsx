import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { PanelRightCloseIcon, PanelRightOpenIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  createTimelineModel,
  type TimelineAssistantEntry,
  type TimelineDeliverable,
  type TimelineModel,
} from "../../core/timeline.ts";
import type {
  TimelineStore,
} from "../../core/timeline-store.ts";
import type { TimelineBlockedInfo } from "../../core/timeline.ts";
import { Timeline } from "./Timeline.tsx";
import {
  useTimelineConfig,
  useTimelineFileBrowser,
  type TimelineSlots,
} from "./context.tsx";
import { useTimelineStore } from "./use-timeline.ts";

export interface TimelineChatProps {
  model?: TimelineModel;
  store?: TimelineStore;
  title?: string;
  status?: "idle" | "running" | "blocked" | "unknown";
  blockedInfo?: TimelineBlockedInfo | null;
  loading?: boolean;
  loadingOlder?: boolean;
  historyError?: boolean;
  hasMoreHistory?: boolean;
  onLoadOlder?: () => void;
  onCancel?: () => void;
  onResume?: () => void;
  composer?: ReactNode;
  slots?: TimelineSlots;
  className?: string;
}

interface ResolvedChatProps extends TimelineChatProps {
  model: TimelineModel;
  version: number;
}

const EMPTY_MODEL = createTimelineModel();

function TimelineChatView({
  model,
  version,
  title,
  status = "idle",
  blockedInfo = null,
  loading = false,
  loadingOlder = false,
  historyError = false,
  hasMoreHistory = false,
  onLoadOlder,
  onCancel,
  onResume,
  composer,
  slots,
  className,
}: ResolvedChatProps) {
  const baseConfig = useTimelineConfig();
  const config = useMemo(
    () =>
      slots
        ? { ...baseConfig, slots: { ...baseConfig.slots, ...slots } }
        : baseConfig,
    [baseConfig, slots],
  );
  const scrollRef = useRef<HTMLElement | null>(null);
  const nearBottomRef = useRef(true);
  const fileBrowser = useTimelineFileBrowser();
  const latestDeliverable = useMemo<{
    item: TimelineDeliverable;
    entry: TimelineAssistantEntry;
  } | null>(() => {
    for (let entryIndex = model.entries.length - 1; entryIndex >= 0; entryIndex -= 1) {
      const entry = model.entries[entryIndex];
      if (!entry || entry.kind !== "assistant") continue;
      for (let blockIndex = entry.blocks.length - 1; blockIndex >= 0; blockIndex -= 1) {
        const block = entry.blocks[blockIndex];
        if (!block || block.kind !== "deliverables" || block.items.length === 0) {
          continue;
        }
        const item = block.items[block.items.length - 1];
        if (item) return { item, entry };
      }
    }
    return null;
  }, [model.entries]);
  const showDetailButton = fileBrowser.enabled && latestDeliverable !== null;

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    if (nearBottomRef.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [version]);

  const header = config.slots.header ?? (title || showDetailButton ? (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-6">
      <h1 className="truncate text-[15px] font-medium tracking-tight text-foreground">
        {title}
      </h1>
      <div className="flex shrink-0 items-center gap-2">
        {status === "running" ? (
          <span className="text-[11px] text-muted-foreground/60">
            {config.labels.runningElapsed}
          </span>
        ) : null}
        {showDetailButton && latestDeliverable ? (
          <button
            type="button"
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border/65 bg-background px-2.5 text-[12px] font-medium text-foreground/75 shadow-[0_1px_1px_rgba(15,17,21,0.03)] transition-colors hover:border-border hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              fileBrowser.open && "border-border bg-muted text-foreground",
            )}
            aria-label={
              fileBrowser.open
                ? config.labels.closeDetailView
                : config.labels.openDetailView
            }
            aria-pressed={fileBrowser.open}
            onClick={() => {
              if (fileBrowser.open) {
                fileBrowser.close();
                return;
              }
              void fileBrowser.openDeliverable(latestDeliverable.item, {
                entry: latestDeliverable.entry,
              });
            }}
          >
            {fileBrowser.open ? (
              <PanelRightCloseIcon className="size-4" />
            ) : (
              <PanelRightOpenIcon className="size-4" />
            )}
            <span>
              {fileBrowser.open
                ? config.labels.closeDetailView
                : config.labels.openDetailView}
            </span>
          </button>
        ) : null}
      </div>
    </header>
  ) : null);

  const banner = config.slots.banner ?? (
    status === "blocked" && blockedInfo ? (
      <div className="mx-4 mb-2 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <span className="min-w-0 flex-1 truncate">
          {config.labels.blockedWithCode(blockedInfo.code)}
        </span>
        {onResume ? (
          <button
            className="rounded-md bg-amber-900 px-2.5 py-1 text-[11px] font-medium text-amber-50 transition-colors hover:bg-amber-800"
            type="button"
            onClick={onResume}
          >
            {config.labels.retry}
          </button>
        ) : null}
        {onCancel ? (
          <button
            className="rounded-md px-2.5 py-1 text-[11px] text-amber-800 transition-colors hover:bg-amber-100"
            type="button"
            onClick={onCancel}
          >
            {config.labels.cancel}
          </button>
        ) : null}
      </div>
    ) : null
  );

  const composerSlot = config.slots.composer ?? composer;

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      {header}
      {banner}
      <section
        className="hibo-timeline-scroll min-h-0 flex-1 overflow-y-auto px-6"
        id="timeline-scroll"
        aria-label={title || config.labels.emptyTitle}
        ref={scrollRef}
        onScroll={(event) => {
          const element = event.currentTarget;
          nearBottomRef.current =
            element.scrollHeight - element.clientHeight - element.scrollTop < 120;
          if (
            element.scrollTop < 80 &&
            !loading &&
            !loadingOlder &&
            !historyError &&
            hasMoreHistory
          ) {
            onLoadOlder?.();
          }
        }}
      >
        <div className="mx-auto flex w-full max-w-[760px] flex-col py-4">
          <Timeline
            model={model}
            loading={loading}
            loadingOlder={loadingOlder}
            slots={slots}
          />
        </div>
      </section>
      {composerSlot ? (
        <div className="shrink-0 px-4 pb-4">{composerSlot}</div>
      ) : null}
      {config.slots.footer}
    </div>
  );
}

function StoreTimelineChat({
  store,
  ...props
}: TimelineChatProps & { store: TimelineStore }) {
  const snapshot = useTimelineStore(store);
  return (
    <TimelineChatView
      {...props}
      model={snapshot.model}
      version={snapshot.version}
    />
  );
}

function ModelTimelineChat(props: TimelineChatProps) {
  const model = props.model ?? EMPTY_MODEL;
  return (
    <TimelineChatView
      {...props}
      model={model}
      version={model.revision ?? 0}
    />
  );
}

export function TimelineChat(props: TimelineChatProps) {
  if (props.store) {
    return <StoreTimelineChat {...props} store={props.store} />;
  }
  return <ModelTimelineChat {...props} />;
}
