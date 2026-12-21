import { attachmentVisual } from "@/components/base/attachment-visual";
import { cn } from "@/lib/utils";
import { attachmentView } from "../../core/format.ts";
import type { TimelineDeliverable } from "../../core/timeline.ts";
import {
  useTimelineFileBrowser,
  type TimelineRenderContext,
} from "./context.tsx";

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
  if (items.length === 0) return null;
  const { labels, config } = context;
  return (
    <div
      className={cn(
        "not-prose rounded-xl border border-border/55 bg-muted/20 p-2.5",
        config.classNames.deliverables,
        className,
      )}
    >
      <div className="mb-2 flex items-center gap-2 px-0.5">
        <span className="text-[12px] font-medium text-muted-foreground">
          {labels.deliverables}
        </span>
        <span className="text-[11px] text-muted-foreground/60">
          {labels.deliverablesCount(items.length)}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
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
          return (
            <button
              className="group flex max-w-[220px] items-center gap-2 rounded-lg border border-border/50 bg-background px-2 py-1.5 text-left transition-colors hover:border-border hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              type="button"
              key={item.id}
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
              <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-md border border-border/50 bg-muted/35">
                {isImage && item.preview ? (
                  <img
                    className="size-full object-cover"
                    src={item.preview}
                    alt={item.name}
                    loading="lazy"
                  />
                ) : Icon ? (
                  <Icon className={cn("size-4.5", visual?.tone)} />
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[12px] text-foreground/90">
                    {item.name}
                  </span>
                  {item.change ? (
                    <span
                      className={cn(
                        "shrink-0 rounded px-1 py-px text-[9px] font-medium",
                        item.change === "created"
                          ? "bg-emerald-500/12 text-emerald-700"
                          : "bg-amber-500/12 text-amber-700",
                      )}
                    >
                      {item.change === "created"
                        ? labels.createdFile
                        : labels.modifiedFile}
                    </span>
                  ) : null}
                </span>
                {item.path ? (
                  <span className="block truncate text-[10.5px] text-muted-foreground/65">
                    {item.path}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
