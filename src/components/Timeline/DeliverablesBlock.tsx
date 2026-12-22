import { useEffect, useRef, useState } from "react";
import {
  AppWindowIcon,
  ChevronDownIcon,
  DownloadIcon,
} from "lucide-react";
import { attachmentVisual } from "@/components/base/attachment-visual";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { attachmentView } from "../../core/format.ts";
import type { TimelineDeliverable } from "../../core/timeline.ts";
import {
  useTimelineFileBrowser,
  type TimelineRenderContext,
} from "./context.tsx";

const defaultOpenButtonClass =
  "grid size-8 shrink-0 place-items-center rounded-lg border border-border/70 bg-background text-foreground/80 shadow-[0_1px_1px_rgba(15,17,21,0.03)] transition-colors hover:border-border hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const menuButtonClass =
  "grid h-8 w-7 shrink-0 place-items-center rounded-lg border border-border/70 bg-background text-muted-foreground/75 shadow-[0_1px_1px_rgba(15,17,21,0.03)] transition-colors hover:border-border hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function DefaultAppOpenButton({
  item,
  context,
}: {
  item: TimelineDeliverable;
  context: TimelineRenderContext;
}) {
  const { labels, config } = context;
  const resolver = config.resolveDeliverableAppIcon;
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIconUrl(null);
    if (!resolver) return;
    void Promise.resolve(resolver(item))
      .then((url) => {
        if (!cancelled && typeof url === "string" && url.trim()) {
          setIconUrl(url);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [item.path, item.name, item.artifact, resolver]);

  return (
    <button
      className={defaultOpenButtonClass}
      type="button"
      aria-label={labels.openDeliverableWithDefaultApp(item.name)}
      disabled={busy}
      onClick={() => {
        if (busy) return;
        setBusy(true);
        void Promise.resolve(config.onOpenDeliverableExternal?.(item))
          .catch(() => {})
          .finally(() => setBusy(false));
      }}
    >
      {busy ? (
        <Spinner className="size-4 shrink-0" />
      ) : iconUrl ? (
        <img
          className="size-[18px] shrink-0 object-contain"
          src={iconUrl}
          alt=""
          draggable={false}
        />
      ) : (
        <AppWindowIcon className="size-4 shrink-0" />
      )}
    </button>
  );
}

export function DeliverablesBlock({
  items,
  context,
  className,
}: {
  items: TimelineDeliverable[];
  context: TimelineRenderContext;
  className?: string;
}) {
  const fileBrowser = useTimelineFileBrowser();
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const { labels, config } = context;
  const alternateActions = config.deliverableActions ?? [];
  const hasDownload = Boolean(config.onDownloadDeliverable);
  const hasMenu = alternateActions.length > 0 || hasDownload;
  const hasDefaultOpen = Boolean(config.onOpenDeliverableExternal);

  useEffect(() => {
    if (!openMenuId) return;
    function onPointerDown(event: PointerEvent) {
      if (!(event.target instanceof Element)) return;
      if (menuContainerRef.current?.contains(event.target)) return;
      setOpenMenuId(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenMenuId(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenuId]);

  if (items.length === 0) return null;

  return (
    <div
      className={cn(
        "not-prose grid grid-cols-2 gap-2",
        config.classNames.deliverables,
        className,
      )}
      role="group"
      aria-label={`${labels.deliverables} · ${labels.deliverablesCount(items.length)}`}
    >
      {items.map((item) => {
        const view = attachmentView({
          name: item.name,
          artifact: item.artifact,
          preview: item.preview,
          media_type: item.mediaType,
        });
        const visual = view ? attachmentVisual(view) : null;
        const Icon = visual?.Icon;
        const isImage = view?.kind === "image" && Boolean(item.preview);
        const menuOpen = openMenuId === item.id;
        return (
          <div
            className="group/deliverable relative flex min-w-0 items-stretch rounded-xl border border-border/70 bg-background shadow-[0_1px_2px_rgba(15,17,21,0.04)] transition-colors hover:border-border hover:bg-muted/15"
            key={item.id}
          >
            <button
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-l-xl px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              type="button"
              title={item.path || item.name}
              aria-label={labels.openDeliverable(item.name)}
              onClick={() => {
                void (async () => {
                  const opened = await fileBrowser.openDeliverable(item, {
                    entry: context.entry,
                  });
                  if (!opened) config.onOpenDeliverable?.(item);
                })();
              }}
            >
              <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-border/60 bg-muted/40">
                {isImage && item.preview ? (
                  <img
                    className="size-full object-cover"
                    src={item.preview}
                    alt={item.name}
                    loading="lazy"
                  />
                ) : Icon ? (
                  <Icon className={cn("size-[18px]", visual?.tone)} />
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[13px] font-medium leading-5 text-foreground">
                    {item.name}
                  </span>
                  {item.change ? (
                    <span
                      className={cn(
                        "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-none",
                        item.change === "created"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-amber-500/15 text-amber-700",
                      )}
                    >
                      {item.change === "created"
                        ? labels.createdFile
                        : labels.modifiedFile}
                    </span>
                  ) : null}
                </span>
                {item.path ? (
                  <span className="mt-0.5 block truncate text-[11px] leading-4 text-muted-foreground/80">
                    {item.path}
                  </span>
                ) : null}
              </span>
            </button>

            {hasDefaultOpen || hasMenu ? (
              <div
                className="flex shrink-0 items-center gap-1 rounded-r-xl border-l border-border/60 bg-muted/15 px-1.5 py-1.5"
                ref={menuOpen ? menuContainerRef : undefined}
              >
                {hasDefaultOpen ? (
                  <DefaultAppOpenButton item={item} context={context} />
                ) : null}
                {hasMenu ? (
                  <div className="relative">
                    <button
                      className={cn(
                        menuButtonClass,
                        menuOpen && "border-border bg-muted text-foreground",
                      )}
                      type="button"
                      aria-label={labels.moreDeliverableActions(item.name)}
                      aria-haspopup="menu"
                      aria-expanded={menuOpen}
                      onClick={() => {
                        setOpenMenuId((current) =>
                          current === item.id ? null : item.id,
                        );
                      }}
                    >
                      <ChevronDownIcon
                        className={cn(
                          "size-3.5 transition-transform duration-200 ease-out",
                          menuOpen && "rotate-180",
                        )}
                      />
                    </button>
                    {menuOpen ? (
                      <div
                        className="absolute bottom-full right-0 z-50 mb-1 min-w-[192px] rounded-xl border border-border/80 bg-popover p-1 text-popover-foreground shadow-lg shadow-black/10"
                        role="menu"
                        aria-label={labels.moreDeliverableActions(item.name)}
                      >
                        {alternateActions.map((action) => (
                          <button
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] text-foreground/80 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            key={action.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              void Promise.resolve(action.onSelect(item)).catch(
                                () => {},
                              );
                            }}
                          >
                            {action.icon ? (
                              <span className="grid size-3.5 shrink-0 place-items-center opacity-75">
                                {action.icon}
                              </span>
                            ) : null}
                            <span className="truncate">{action.label}</span>
                          </button>
                        ))}
                        {alternateActions.length > 0 && hasDownload ? (
                          <div className="my-1 h-px bg-border/60" />
                        ) : null}
                        {hasDownload ? (
                          <button
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] text-foreground/80 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            type="button"
                            role="menuitem"
                            aria-label={labels.downloadDeliverable(item.name)}
                            onClick={() => {
                              setOpenMenuId(null);
                              void Promise.resolve(
                                config.onDownloadDeliverable?.(item),
                              ).catch(() => {});
                            }}
                          >
                            <DownloadIcon className="size-3.5 shrink-0 opacity-75" />
                            <span>{labels.download}</span>
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
