const CONTEXT_PREFIX = /^\[当前工作目录：[^\]]*\]\r?\n/;

export function stripWorkingDirectoryPrefix(text: string): string {
  return text.replace(CONTEXT_PREFIX, "");
}

export type AttachmentKind =
  | "image"
  | "doc"
  | "sheet"
  | "slide"
  | "archive"
  | "code"
  | "audio"
  | "video"
  | "file";

export interface AttachmentView {
  name: string;
  artifact: string | null;
  kind: AttachmentKind;
  extension: string | null;
  preview: string | null;
}

const IMAGE_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif", "heic", "tif", "tiff",
]);
const AUDIO_EXTENSIONS = new Set(["mp3", "wav", "flac", "aac", "ogg", "m4a", "wma"]);
const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "avi", "mkv", "webm", "m4v", "wmv", "flv"]);
const SHEET_EXTENSIONS = new Set(["xls", "xlsx", "xlsm", "csv", "ods", "numbers"]);
const SLIDE_EXTENSIONS = new Set(["ppt", "pptx", "odp", "key"]);
const ARCHIVE_EXTENSIONS = new Set(["zip", "rar", "7z", "tar", "gz", "bz2", "xz"]);
const CODE_EXTENSIONS = new Set([
  "js", "jsx", "ts", "tsx", "json", "html", "htm", "css", "scss", "less", "vue", "svelte",
  "py", "pyw", "rb", "go", "rs", "java", "kt", "c", "h", "cpp", "hpp", "cs", "php", "sh", "ps1",
  "bat", "sql", "yaml", "yml", "toml", "xml", "ipynb",
]);
const DOC_EXTENSIONS = new Set(["pdf", "doc", "docx", "txt", "md", "markdown", "rtf", "log", "odt"]);

function extensionOf(value: string): string {
  const base = value.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

export function attachmentView(item: unknown): AttachmentView | null {
  let name: string | null = null;
  let artifact: string | null = null;
  let preview: string | null = null;
  let mediaType = "";
  let kindHint = "";
  if (typeof item === "string") {
    name = item.trim() || null;
  } else if (item && typeof item === "object") {
    const record = item as Record<string, unknown>;
    if (typeof record.name === "string" && record.name.trim()) name = record.name.trim();
    if (typeof record.artifact === "string" && record.artifact.trim()) artifact = record.artifact.trim();
    if (typeof record.media_type === "string") mediaType = record.media_type.toLowerCase();
    for (const key of ["kind", "type"]) {
      if (typeof record[key] === "string" && record[key]) {
        kindHint = String(record[key]).toLowerCase();
        break;
      }
    }
    for (const key of ["preview", "thumbnail", "url", "src", "data_url", "dataUrl"]) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) {
        preview = value.trim();
        break;
      }
    }
  }
  if (!name) {
    if (!artifact && !preview) return null;
    const base = (artifact ?? preview ?? "").split(/[\\/]/).pop() ?? artifact ?? "";
    name = base.replace(/^[0-9a-f]{8,}\./i, "附件.");
  }
  const ext = extensionOf(name) || (artifact ? extensionOf(artifact) : "");
  let kind: AttachmentKind = "file";
  if (
    kindHint === "image" ||
    mediaType.startsWith("image/") ||
    IMAGE_EXTENSIONS.has(ext)
  ) {
    kind = "image";
  } else if (
    kindHint === "audio" ||
    mediaType.startsWith("audio/") ||
    AUDIO_EXTENSIONS.has(ext)
  ) {
    kind = "audio";
  } else if (
    kindHint === "video" ||
    mediaType.startsWith("video/") ||
    VIDEO_EXTENSIONS.has(ext)
  ) {
    kind = "video";
  } else if (CODE_EXTENSIONS.has(ext)) {
    kind = "code";
  } else if (SHEET_EXTENSIONS.has(ext)) {
    kind = "sheet";
  } else if (SLIDE_EXTENSIONS.has(ext)) {
    kind = "slide";
  } else if (ARCHIVE_EXTENSIONS.has(ext)) {
    kind = "archive";
  } else if (DOC_EXTENSIONS.has(ext)) {
    kind = "doc";
  }
  return { name, artifact, kind, extension: ext || null, preview };
}

export function shellCommandOf(args: unknown): string | null {
  if (typeof args === "string") return args.trim() || null;
  if (!args || typeof args !== "object") return null;
  const record = args as Record<string, unknown>;
  for (const key of ["command", "cmd", "script"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

export function attachmentLabel(item: unknown): string | null {
  if (typeof item === "string") return item.trim() || null;
  if (!item || typeof item !== "object") return null;
  const record = item as Record<string, unknown>;
  if (typeof record.name === "string" && record.name.trim()) return record.name;
  if (typeof record.id === "string" && record.id) {
    return record.id;
  }
  if (record.type === "image") {
    return typeof record.media_type === "string" ? `图片（${record.media_type}）` : "图片";
  }
  if (record.type === "audio") {
    return typeof record.media_type === "string" ? `音频（${record.media_type}）` : "音频";
  }
  if (record.type === "file") {
    return typeof record.media_type === "string" ? `文件（${record.media_type}）` : "文件";
  }
  if (typeof record.type === "string" && record.type) return `附件（${record.type}）`;
  return null;
}
