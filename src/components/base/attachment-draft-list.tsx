"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { PlusIcon, XIcon } from "lucide-react";
import { attachmentView } from "../../core/format.ts";
import { attachmentVisual } from "./attachment-visual.ts";
import { ImageLightbox } from "./image-lightbox.tsx";

export interface AttachmentDraftItem {
  id: string;
  attachment: unknown;
  uploading?: boolean;
  error?: string | null;
}

export interface AttachmentDraftListProps {
  items: AttachmentDraftItem[];
  onRemove: (id: string) => void;
  onAddFiles?: (files: File[]) => void | Promise<void>;
  onOpenAttachment?: (artifact: string) => void;
  loadAttachment?: (artifact: string) => Promise<Blob>;
  accept?: string;
  multiple?: boolean;
  compact?: boolean;
  className?: string;
}

function DraftTile({
  item,
  loadAttachment,
  onRemove,
  onOpenImage,
  onOpenAttachment,
  compact = false,
}: {
  item: AttachmentDraftItem;
  loadAttachment?: (artifact: string) => Promise<Blob>;
  onRemove: (id: string) => void;
  onOpenImage: (url: string, name: string) => void;
  onOpenAttachment?: (artifact: string) => void;
  compact?: boolean;
}) {
  const view = attachmentView(item.attachment);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const loaderRef = useRef(loadAttachment);
  loaderRef.current = loadAttachment;
  const isImage = view?.kind === "image";
  const directSource = view?.preview ?? null;
  const artifact = view?.artifact ?? null;

  useEffect(() => {
    setUrl(null);
    setFailed(false);
    if (!isImage) return;
    if (directSource) {
      setUrl(directSource);
      return;
    }
    if (!artifact || !loaderRef.current) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    void loaderRef.current(artifact)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isImage, directSource, artifact]);

  if (!view) return null;

  const hasSource = isImage && (directSource !== null || (artifact !== null && Boolean(loadAttachment)));
  const showImage = hasSource && !failed;
  const canOpen = showImage ? url !== null : artifact !== null;
  const visual = attachmentVisual(view);
  const Glyph = visual.Icon;

  return (
    <div className={cn("group/attachment relative", compact ? "size-12" : "size-20")}>
      <button
        className={cn(
          "relative flex size-full flex-col items-center justify-center overflow-hidden rounded-lg border transition-all",
          showImage ? "bg-background hover:shadow-md" : "bg-muted/40 hover:bg-muted",
          !canOpen && "cursor-default opacity-60",
          item.error && "border-destructive/50",
        )}
        type="button"
        disabled={!canOpen}
        title={item.error || view.name}
        aria-label={showImage ? `查看图片：${view.name}` : `打开附件：${view.name}`}
        aria-busy={item.uploading || undefined}
        onClick={() => {
          if (showImage) {
            if (url) onOpenImage(url, view.name);
            return;
          }
          if (artifact && onOpenAttachment) onOpenAttachment(artifact);
        }}
      >
        {showImage ? (
          url ? (
            <img
              className="size-full object-cover"
              src={url}
              alt={view.name}
              loading="lazy"
              onError={() => setFailed(true)}
            />
          ) : (
            <span className="block size-full animate-pulse bg-muted" />
          )
        ) : (
          <span
            className={cn(
              "flex flex-col items-center px-1",
              compact ? "gap-0.5" : "gap-1",
            )}
          >
            <Glyph className={cn(compact ? "size-5" : "size-7", visual.tone)} />
            <span
              className={cn(
                "truncate font-mono font-semibold uppercase tracking-wide",
                compact ? "max-w-[38px] text-[8px]" : "max-w-[68px] text-[10px]",
                visual.tone,
              )}
            >
              {visual.label}
            </span>
          </span>
        )}
        {item.uploading ? (
          <span className="absolute inset-0 z-[1] grid place-items-center bg-background/70 backdrop-blur-[1px]">
            <Spinner
              className={cn(compact ? "size-3.5" : "size-4", "text-muted-foreground")}
            />
          </span>
        ) : null}
        {item.error ? (
          <span
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 z-[1] bg-destructive/85 text-center text-white",
              compact ? "px-0.5 py-0 text-[8px] leading-3" : "px-1 py-0.5 text-[9px] leading-3",
            )}
          >
            上传失败
          </span>
        ) : null}
      </button>
      <button
        className={cn(
          "absolute z-10 grid place-items-center rounded-full border border-border bg-background text-muted-foreground opacity-0 shadow-sm transition-all hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/attachment:opacity-100 group-focus-within/attachment:opacity-100",
          compact ? "right-0.5 top-0.5 size-4" : "right-1 top-1 size-5",
        )}
        type="button"
        title={`删除附件：${view.name}`}
        aria-label={`删除附件：${view.name}`}
        onClick={() => onRemove(item.id)}
      >
        <XIcon className={compact ? "size-2.5" : "size-3"} />
      </button>
    </div>
  );
}

export function AttachmentDraftList({
  items,
  onRemove,
  onAddFiles,
  onOpenAttachment,
  loadAttachment,
  accept,
  multiple = true,
  compact = false,
  className,
}: AttachmentDraftListProps) {
  const [adding, setAdding] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; name: string } | null>(null);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0 || !onAddFiles) return;
    setAdding(true);
    try {
      await onAddFiles(files);
    } catch {
      // 宿主自行处理添加失败；这里只保证结束加载态
    } finally {
      setAdding(false);
    }
  }

  return (
    <>
      <div className={cn("flex flex-wrap items-start", compact ? "gap-1.5" : "gap-2", className)}>
        {items.map((item) => (
          <DraftTile
            key={item.id}
            item={item}
            compact={compact}
            loadAttachment={loadAttachment}
            onRemove={onRemove}
            onOpenImage={(src, name) => setLightbox({ src, name })}
            onOpenAttachment={onOpenAttachment}
          />
        ))}
        {onAddFiles ? (
          <label
            className={cn(
              "relative grid cursor-pointer place-items-center rounded-lg border border-dashed border-border bg-muted/20 text-muted-foreground transition-colors hover:bg-muted/40",
              compact ? "size-12" : "size-20",
              adding && "pointer-events-none opacity-70",
            )}
          >
            <input
              className="sr-only"
              type="file"
              accept={accept}
              multiple={multiple}
              disabled={adding}
              onChange={(event) => void handleFiles(event)}
            />
            <span className={cn("flex flex-col items-center", compact ? "gap-0.5" : "gap-1")}>
              {adding ? (
                <Spinner className={compact ? "size-3.5" : "size-4"} />
              ) : (
                <PlusIcon className={compact ? "size-4" : "size-5"} />
              )}
              <span className={compact ? "text-[8px]" : "text-[10px]"}>
                {adding ? "添加中…" : "添加附件"}
              </span>
            </span>
          </label>
        ) : null}
      </div>
      {lightbox ? (
        <ImageLightbox
          src={lightbox.src}
          name={lightbox.name}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </>
  );
}
