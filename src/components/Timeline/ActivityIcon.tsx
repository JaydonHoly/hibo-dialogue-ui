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

const NEUTRAL_ICON = "size-3.5 text-muted-foreground/45";

export function ActivityIcon({
  activity,
}: {
  activity: TimelineLatestActivity;
}) {
  if (activity.status === "running" || activity.streaming) {
    return <Spinner className="size-3.5 text-muted-foreground/55" />;
  }
  if (activity.status === "error") {
    return <AlertTriangleIcon className="size-3.5 text-destructive/80" />;
  }
  if (activity.kind === "thinking") {
    return <SparklesIcon className={NEUTRAL_ICON} />;
  }
  if (activity.kind === "text") {
    return <MessageSquareIcon className={NEUTRAL_ICON} />;
  }
  switch (activity.category) {
    case "shell":
      return <SquareTerminalIcon className={NEUTRAL_ICON} />;
    case "read":
      return <FileTextIcon className={NEUTRAL_ICON} />;
    case "write":
    case "edit":
      return <PencilIcon className={NEUTRAL_ICON} />;
    case "delete":
      return <Trash2Icon className={NEUTRAL_ICON} />;
    case "search":
      return <SearchIcon className={NEUTRAL_ICON} />;
    case "web":
      return <GlobeIcon className={NEUTRAL_ICON} />;
    case "skill":
      return <SparklesIcon className={NEUTRAL_ICON} />;
    default:
      return <WrenchIcon className={NEUTRAL_ICON} />;
  }
}
