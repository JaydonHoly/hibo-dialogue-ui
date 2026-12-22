import {
  AlertTriangleIcon,
  FileTextIcon,
  GlobeIcon,
  MessageSquareIcon,
  PencilIcon,
  SearchIcon,
  SparklesIcon,
  SquareTerminalIcon,
  Trash2Icon,
  WrenchIcon,
} from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import type { TimelineLatestActivity } from "./activity.ts";

export function ActivityIcon({
  activity,
}: {
  activity: TimelineLatestActivity;
}) {
  if (activity.status === "running" || activity.streaming) {
    return <Spinner className="size-3.5 text-[var(--blue)]" />;
  }
  if (activity.status === "error") {
    return <AlertTriangleIcon className="size-3.5 text-destructive/80" />;
  }
  if (activity.kind === "thinking") {
    return <SparklesIcon className="size-3.5 text-violet-500/70" />;
  }
  if (activity.kind === "text") {
    return <MessageSquareIcon className="size-3.5 text-muted-foreground/45" />;
  }
  switch (activity.category) {
    case "shell":
      return <SquareTerminalIcon className="size-3.5 text-sky-600/70" />;
    case "read":
      return <FileTextIcon className="size-3.5 text-emerald-600/70" />;
    case "write":
    case "edit":
      return <PencilIcon className="size-3.5 text-amber-600/75" />;
    case "delete":
      return <Trash2Icon className="size-3.5 text-rose-500/70" />;
    case "search":
      return <SearchIcon className="size-3.5 text-cyan-600/70" />;
    case "web":
      return <GlobeIcon className="size-3.5 text-sky-600/70" />;
    case "skill":
      return <SparklesIcon className="size-3.5 text-violet-500/70" />;
    default:
      return <WrenchIcon className="size-3.5 text-muted-foreground/50" />;
  }
}
