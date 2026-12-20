import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Message, MessageContent } from "@/components/base/message";
import { cn } from "@/lib/utils";
import {
  DownloadIcon,
  FileArchiveIcon,
  FileAudioIcon,
  FileCode2Icon,
  FileIcon,
  FileJsonIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileVideoIcon,
  ImageIcon,
  PresentationIcon,
  XIcon,
} from "lucide-react";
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

type AttachmentIcon = typeof FileIcon;

function attachmentVisual(view: AttachmentView): {
  Icon: AttachmentIcon;
  tone: string;
  label: string;
} {
  const ext = view.extension;
  const label = ext ? ext.toUpperCase() : "";
  switch (ext) {
    case "doc":
    case "docx":
    case "rtf":
    case "odt":
      return { Icon: FileTextIcon, tone: "text-blue-600", label };
    case "xls":
    case "xlsx":
    case "xlsm":
    case "csv":
    case "ods":
    case "numbers":
      return { Icon: FileSpreadsheetIcon, tone: "text-emerald-600", label };
    case "ppt":
    case "pptx":
    case "odp":
    case "key":
      return { Icon: PresentationIcon, tone: "text-orange-500", label };
    case "pdf":
      return { Icon: FileTextIcon, tone: "text-red-600", label };
    case "md":
    case "markdown":
    case "txt":
    case "log":
      return { Icon: FileTextIcon, tone: "text-slate-500", label };
    case "py":
    case "pyw":
      return { Icon: FileCode2Icon, tone: "text-sky-600", label };
    case "json":
      return { Icon: FileJsonIcon, tone: "text-amber-600", label };
    case "zip":
    case "rar":
    case "7z":
    case "tar":
    case "gz":
    case "bz2":
    case "xz":
      return { Icon: FileArchiveIcon, tone: "text-amber-700", label };
    default:
      break;
  }
  if (view.kind === "code") {
    return { Icon: FileCode2Icon, tone: "text-violet-600", label };
  }
  switch (view.kind) {
    case "image":
      return { Icon: ImageIcon, tone: "text-blue-600", label: label || "IMG" };
    case "audio":
      return { Icon: FileAudioIcon, tone: "text-pink-600", label: label || "AUDIO" };
    case "video":
      return { Icon: FileVideoIcon, tone: "text-purple-600", label: label || "VIDEO" };
    case "doc":
      return { Icon: FileTextIcon, tone: "text-slate-600", label: label || "DOC" };
    case "sheet":
      return { Icon: FileSpreadsheetIcon, tone: "text-emerald-600", label: label || "SHEET" };
    case "slide":
      return { Icon: PresentationIcon, tone: "text-orange-500", label: label || "PPT" };
    case "archive":
      return { Icon: FileArchiveIcon, tone: "text-amber-700", label: label || "ARCHIVE" };
    default:
      return { Icon: FileIcon, tone: "text-muted-foreground", label: label || "FILE" };
  }
}

function defaultAppOf(view: AttachmentView): { tone: string; label: string; content: ReactNode } {
  const ext = view.extension;
  const glyph = (Icon: AttachmentIcon) => <Icon className="size-3" />;
  switch (ext) {
    case "doc":
    case "docx":
    case "rtf":
    case "odt":
      return { tone: "bg-blue-600", label: "Word", content: <span>W</span> };
    case "xls":
    case "xlsx":
    case "xlsm":
    case "csv":
    case "ods":
    case "numbers":
      return { tone: "bg-emerald-600", label: "Excel", content: <span>X</span> };
    case "ppt":
    case "pptx":
    case "odp":
    case "key":
      return { tone: "bg-orange-500", label: "PowerPoint", content: <span>P</span> };
    case "pdf":
      return {
        tone: "bg-red-600",
        label: "PDF 阅读器",
        content: <span className="text-[6px]">PDF</span>,
      };
    case "md":
    case "markdown":
    case "txt":
    case "log":
      return { tone: "bg-slate-500", label: "文本编辑器", content: glyph(FileTextIcon) };
    case "py":
    case "pyw":
      return { tone: "bg-sky-600", label: "Python", content: glyph(FileCode2Icon) };
    case "json":
      return { tone: "bg-amber-600", label: "JSON 编辑器", content: glyph(FileJsonIcon) };
    case "zip":
    case "rar":
    case "7z":
    case "tar":
    case "gz":
    case "bz2":
    case "xz":
      return { tone: "bg-amber-700", label: "压缩工具", content: glyph(FileArchiveIcon) };
    default:
      break;
  }
  if (view.kind === "code") {
    return { tone: "bg-violet-600", label: "代码编辑器", content: glyph(FileCode2Icon) };
  }
  switch (view.kind) {
    case "image":
      return { tone: "bg-blue-500", label: "图片查看器", content: glyph(ImageIcon) };
    case "audio":
      return { tone: "bg-pink-600", label: "音频播放器", content: glyph(FileAudioIcon) };
    case "video":
      return { tone: "bg-purple-600", label: "视频播放器", content: glyph(FileVideoIcon) };
    case "doc":
      return { tone: "bg-blue-600", label: "文档查看器", content: glyph(FileTextIcon) };
    case "sheet":
      return { tone: "bg-emerald-600", label: "表格工具", content: glyph(FileSpreadsheetIcon) };
    case "slide":
      return { tone: "bg-orange-500", label: "演示工具", content: glyph(PresentationIcon) };
    case "archive":
      return { tone: "bg-amber-700", label: "压缩工具", content: glyph(FileArchiveIcon) };
    default:
      return { tone: "bg-slate-500", label: "默认工具", content: glyph(FileIcon) };
  }
}

function AppBadge({ view, large = false }: { view: AttachmentView; large?: boolean }) {
  const app = defaultAppOf(view);
  return (
    <span
      className={cn(
        "grid place-items-center rounded-md font-bold leading-none text-white shadow-sm",
        large ? "size-8 text-[10px]" : "size-6 text-[8px]",
        app.tone,
      )}
    >
      {app.content}
    </span>
  );
}

function appOpenLabel(view: AttachmentView): string {
  const label = defaultAppOf(view).label;
  return label === "默认工具" ? "用默认工具打开" : `用 ${label} 打开`;
}

function ImageLightbox({
  src,
  name,
  view,
  onClose,
  onDownload,
  onOpenFile,
}: {
  src: string;
  name: string;
  view: AttachmentView;
  onClose: () => void;
  onDownload: () => void;
  onOpenFile?: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex cursor-zoom-out items-center justify-center bg-black/75 p-8"
      role="dialog"
      aria-modal="true"
      aria-label={name}
      onClick={onClose}
    >
      <div
        className="absolute top-4 right-4 flex items-center gap-2"
        onClick={(event) => event.stopPropagation()}
      >
        {onOpenFile ? (
          <button
            className="rounded-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            type="button"
            title={appOpenLabel(view)}
            aria-label={`${appOpenLabel(view)}：${name}`}
            onClick={onOpenFile}
          >
            <AppBadge large view={view} />
          </button>
        ) : null}
        <button
          className="grid size-8 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          type="button"
          title="下载"
          aria-label={`下载：${name}`}
          onClick={onDownload}
        >
          <DownloadIcon className="size-4" />
        </button>
        <button
          className="grid size-8 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          type="button"
          aria-label="关闭图片预览"
          onClick={onClose}
        >
          <XIcon className="size-4" />
        </button>
      </div>
      <img
        className="max-h-[86vh] max-w-[92vw] cursor-default rounded-lg object-contain shadow-2xl"
        src={src}
        alt={name}
        onClick={(event) => event.stopPropagation()}
      />
    </div>,
    document.body,
  );
}

function UserAttachmentCard({
  view,
  loadAttachment,
  onOpenImage,
  onOpenFile,
  onDownload,
}: {
  view: AttachmentView;
  loadAttachment: (artifact: string) => Promise<Blob>;
  onOpenImage: (url: string, view: AttachmentView) => void;
  onOpenFile: (artifact: string) => void;
  onDownload: () => void;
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
  const canDownload = artifact !== null || directSource !== null;
  const visual = attachmentVisual(view);
  const Glyph = visual.Icon;

  return (
    <div className="group relative size-20">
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
            if (url) onOpenImage(url, view);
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
      {artifact !== null || canDownload ? (
        <div className="pointer-events-none absolute right-1 bottom-1 z-10 flex items-center gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          {artifact ? (
            <button
              className="pointer-events-auto rounded-md transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
              type="button"
              title={appOpenLabel(view)}
              aria-label={`${appOpenLabel(view)}：${view.name}`}
              onClick={(event) => {
                event.stopPropagation();
                onOpenFile(artifact);
              }}
            >
              <AppBadge view={view} />
            </button>
          ) : null}
          {canDownload ? (
            <button
              className="pointer-events-auto grid size-6 place-items-center rounded-md border border-border/70 bg-background/90 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              type="button"
              title="下载"
              aria-label={`下载：${view.name}`}
              onClick={(event) => {
                event.stopPropagation();
                onDownload();
              }}
            >
              <DownloadIcon className="size-3" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function UserMessage({
  entry,
  onOpenAttachment,
  onDownloadAttachment,
  loadAttachment,
}: {
  entry: UserEntry;
  onOpenAttachment: (artifact: string) => void;
  onDownloadAttachment?: (artifact: string, name: string) => void;
  loadAttachment: (artifact: string) => Promise<Blob>;
}) {
  const text = trimEdgeNewlines(entry.text);
  const attachments = entry.attachments
    .map((item) => attachmentView(item))
    .filter((item): item is AttachmentView => item !== null);
  const [expanded, setExpanded] = useState(false);
  const [lightbox, setLightbox] = useState<{
    src: string;
    name: string;
    view: AttachmentView;
  } | null>(null);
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

  async function downloadAttachment(view: AttachmentView) {
    if (view.artifact && onDownloadAttachment) {
      onDownloadAttachment(view.artifact, view.name);
      return;
    }
    try {
      let href: string;
      let revoke = false;
      if (view.artifact) {
        const blob = await loadAttachment(view.artifact);
        href = URL.createObjectURL(blob);
        revoke = true;
      } else if (view.preview) {
        href = view.preview;
      } else {
        return;
      }
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = view.name;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      if (revoke) {
        window.setTimeout(() => URL.revokeObjectURL(href), 1500);
      }
    } catch {
      // 忽略宿主不可用或附件读取失败时的下载异常
    }
  }

  if (!text && attachments.length === 0) return null;

  const collapsed = layout.collapsible && !expanded;
  const lightboxArtifact = lightbox?.view.artifact ?? null;

  return (
    <Message className="gap-2" from="user">
      {attachments.length > 0 ? (
        <div className="flex max-w-full flex-wrap justify-end gap-2">
          {attachments.map((view, index) => (
            <UserAttachmentCard
              key={`${index}-${view.name}`}
              view={view}
              loadAttachment={loadAttachment}
              onOpenImage={(src, cardView) =>
                setLightbox({ src, name: cardView.name, view: cardView })
              }
              onOpenFile={onOpenAttachment}
              onDownload={() => void downloadAttachment(view)}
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
          view={lightbox.view}
          onClose={() => setLightbox(null)}
          onDownload={() => void downloadAttachment(lightbox.view)}
          onOpenFile={
            lightboxArtifact ? () => onOpenAttachment(lightboxArtifact) : undefined
          }
        />
      ) : null}
    </Message>
  );
}
