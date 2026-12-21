import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { attachmentVisual } from "@/components/base/attachment-visual";
import { ImageLightbox } from "@/components/base/image-lightbox";
import { Message, MessageContent } from "@/components/base/message";
import { useTimelineLabels } from "@/components/Timeline/context";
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
  const labels = useTimelineLabels();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const loaderRef = useRef(loadAttachment);
  loaderRef.current = loadAttachment;
  const [visible, setVisible] = useState(false);
  const isImage = view.kind === "image";
  const directSource = view.preview;
  const artifact = view.artifact;

  useEffect(() => {
    const element = containerRef.current;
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
      { rootMargin: "240px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setUrl(null);
    setFailed(false);
    if (!isImage) return;
    if (directSource) {
      setUrl(directSource);
      return;
    }
    if (!artifact || !visible) return;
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
  }, [isImage, directSource, artifact, visible]);

  const hasSource = isImage && (directSource !== null || artifact !== null);
  const showImage = hasSource && !failed;
  const canOpen = showImage ? url !== null : artifact !== null;
  const visual = attachmentVisual(view);
  const Glyph = visual.Icon;

  return (
    <div ref={containerRef} className="group/attachment relative size-20">
      <button
        className={cn(
          "flex size-full flex-col items-center justify-center overflow-hidden rounded-lg border transition-all",
          showImage ? "bg-background hover:shadow-md" : "bg-muted/40 hover:bg-muted",
          !canOpen && "cursor-default opacity-60",
        )}
        type="button"
        disabled={!canOpen}
        title={view.name}
        aria-label={
          showImage ? labels.viewImage(view.name) : labels.openAttachment(view.name)
        }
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
              loading="lazy"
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
          title={labels.removeAttachment(view.name)}
          aria-label={labels.removeAttachment(view.name)}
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

function UserMessageView({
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
  const labels = useTimelineLabels();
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
    let frame: number | null = null;
    const measure = () => {
      const height = element.scrollHeight;
      // 高度不超过折叠阈值时无需遍历文本节点测行数，避免长历史里大量无谓布局计算
      const collapsible = height > COLLAPSED_HEIGHT && countVisualLines(element) > 3;
      setLayout((previous) =>
        previous.height === height && previous.collapsible === collapsible
          ? previous
          : { height, collapsible },
      );
    };
    const scheduleMeasure = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        measure();
      });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [text]);

  useEffect(() => {
    setExpanded(false);
  }, [entry.messageId]);

  if (!text && attachments.length === 0) return null;

  const collapsed = layout.collapsible && !expanded;

  return (
    <Message className="gap-2.5" from="user">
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
              {labels.expandAll}
            </button>
          ) : null}
          {layout.collapsible && expanded ? (
            <button
              className="mt-1 h-6 w-fit p-0 text-left text-xs leading-6 text-muted-foreground hover:text-foreground"
              type="button"
              onClick={() => setExpanded(false)}
            >
              {labels.collapse}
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

export const UserMessage = memo(UserMessageView);
