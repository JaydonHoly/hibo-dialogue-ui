import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { attachmentVisual } from "@/components/base/attachment-visual";
import { ImageLightbox } from "@/components/base/image-lightbox";
import { Message, MessageContent } from "@/components/base/message";
import { cn } from "@/lib/utils";
import { XIcon } from "lucide-react";
import { attachmentView, type AttachmentView } from "../../core/format.ts";
import type { UserEntry } from "../../core/transcript.ts";
import { Markdown } from "./Markdown.tsx";

const COLLAPSED_HEIGHT = 72;

function trimEdgeNewlines(text: string): string {
  return text.replace(/^(?:\r?\n)+/, "").replace(/(?:\r?\n)+$/, "");
}

function countVisualLines(element: HTMLElement): number {
  const tops: number[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (node.textContent && node.textContent.trim()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.width > 0 && rect.height > 0) tops.push(rect.top);
      }
    }
    node = walker.nextNode();
  }
  tops.sort((left, right) => left - right);
  let lines = 0;
  let lastTop = Number.NEGATIVE_INFINITY;
  for (const top of tops) {
    if (top - lastTop > 4) {
      lines += 1;
      lastTop = top;
    }
  }
  return lines;
}

function UserAttachmentCard({
  view,
  loadAttachment,
  onOpenImage,
  onOpenFile,
  onRemove,
}: {
  view: AttachmentView;
  loadAttachment: (artifact: string) => Promise<Blob>;
  onOpenImage: (url: string, name: string) => void;
  onOpenFile: (artifact: string) => void;
  onRemove?: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const isImage = view.kind === "image";
  const directSource = view.preview;
  const artifact = view.artifact;

  useEffect(() => {
    setUrl(null);
    setFailed(false);
    if (!isImage) return;
    if (directSource) {
      setUrl(directSource);
      return;
    }
    if (!artifact) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    void loadAttachment(artifact)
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
  }, [isImage, directSource, artifact, loadAttachment]);

  const hasSource = isImage && (directSource !== null || artifact !== null);
  const showImage = hasSource && !failed;
  const canOpen = showImage ? url !== null : artifact !== null;
  const visual = attachmentVisual(view);
  const Glyph = visual.Icon;

  return (
    <div className="group/attachment relative size-20">
      <button
        className={cn(
          "flex size-full flex-col items-center justify-center overflow-hidden rounded-lg border transition-all",
          showImage ? "bg-background hover:shadow-md" : "bg-muted/40 hover:bg-muted",
          !canOpen && "cursor-default opacity-60",
        )}
        type="button"
        disabled={!canOpen}
        title={view.name}
        aria-label={showImage ? `查看图片：${view.name}` : `打开附件：${view.name}`}
        onClick={() => {
          if (showImage) {
            if (url) onOpenImage(url, view.name);
            return;
          }
          if (artifact) onOpenFile(artifact);
        }}
      >
        {showImage ? (
          url ? (
            <img
              className="size-full object-cover"
              src={url}
              alt={view.name}
              onError={() => setFailed(true)}
            />
          ) : (
            <span className="block size-full animate-pulse bg-muted" />
          )
        ) : (
          <span className="flex flex-col items-center gap-1 px-1">
            <Glyph className={cn("size-7", visual.tone)} />
            <span
              className={cn(
                "max-w-[68px] truncate font-mono text-[10px] font-semibold uppercase tracking-wide",
                visual.tone,
              )}
            >
              {visual.label}
            </span>
          </span>
        )}
      </button>
      {onRemove ? (
        <button
          className="absolute right-1 top-1 z-10 grid size-5 place-items-center rounded-full border border-border bg-background text-muted-foreground opacity-0 shadow-sm transition-all hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/attachment:opacity-100 group-focus-within/attachment:opacity-100"
          type="button"
          title={`删除附件：${view.name}`}
          aria-label={`删除附件：${view.name}`}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
        >
          <XIcon className="size-3" />
        </button>
      ) : null}
    </div>
  );
}

export function UserMessage({
  entry,
  onOpenAttachment,
  onRemoveAttachment,
  loadAttachment,
}: {
  entry: UserEntry;
  onOpenAttachment: (artifact: string) => void;
  onRemoveAttachment?: (messageId: string, index: number, view: AttachmentView) => void;
  loadAttachment: (artifact: string) => Promise<Blob>;
}) {
  const text = trimEdgeNewlines(entry.text);
  const attachments = entry.attachments
    .map((item) => attachmentView(item))
    .filter((item): item is AttachmentView => item !== null);
  const [expanded, setExpanded] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; name: string } | null>(null);
  const [layout, setLayout] = useState({ collapsible: false, height: 0 });
  const contentRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    const measure = () => {
      const height = element.scrollHeight;
      const collapsible = countVisualLines(element) > 3;
      setLayout((previous) =>
        previous.height === height && previous.collapsible === collapsible
          ? previous
          : { height, collapsible },
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);

  useEffect(() => {
    setExpanded(false);
  }, [entry.messageId]);

  if (!text && attachments.length === 0) return null;

  const collapsed = layout.collapsible && !expanded;

  return (
    <Message className="gap-2" from="user">
      {attachments.length > 0 ? (
        <div className="flex max-w-full flex-wrap justify-end gap-2">
          {attachments.map((view, index) => (
            <UserAttachmentCard
              key={`${index}-${view.name}`}
              view={view}
              loadAttachment={loadAttachment}
              onOpenImage={(src, name) => setLightbox({ src, name })}
              onOpenFile={onOpenAttachment}
              onRemove={
                onRemoveAttachment
                  ? () => onRemoveAttachment(entry.messageId, index, view)
                  : undefined
              }
            />
          ))}
        </div>
      ) : null}
      {text ? (
        <MessageContent
          className={cn("gap-0 text-[14px] font-normal leading-[1.65] tracking-[0.003em]", layout.collapsible && "w-full")}
        >
          <div
            className={cn(
              "overflow-hidden transition-[max-height] duration-300 ease-out",
              collapsed && "[mask-image:linear-gradient(to_bottom,#000_68%,rgba(0,0,0,0.28))]",
            )}
            style={
              layout.collapsible
                ? { maxHeight: expanded ? `${layout.height}px` : `${COLLAPSED_HEIGHT}px` }
                : undefined
            }
          >
            <div ref={contentRef} className="[&_p]:my-0 [&_p+p]:mt-1.5">
              <Markdown text={text} />
            </div>
          </div>
          {collapsed ? (
            <button
              className="mt-1 h-6 w-fit p-0 text-left text-xs leading-6 text-muted-foreground hover:text-foreground"
              type="button"
              onClick={() => setExpanded(true)}
            >
              展开全部
            </button>
          ) : null}
          {layout.collapsible && expanded ? (
            <button
              className="mt-1 h-6 w-fit p-0 text-left text-xs leading-6 text-muted-foreground hover:text-foreground"
              type="button"
              onClick={() => setExpanded(false)}
            >
              折叠
            </button>
          ) : null}
        </MessageContent>
      ) : null}
      {lightbox ? (
        <ImageLightbox
          src={lightbox.src}
          name={lightbox.name}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </Message>
  );
}
