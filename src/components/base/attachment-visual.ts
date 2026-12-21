import {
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
} from "lucide-react";
import type { AttachmentView } from "../../core/format.ts";

export type AttachmentIcon = typeof FileIcon;

export function attachmentVisual(view: AttachmentView): {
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
