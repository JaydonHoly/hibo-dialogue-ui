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
import type { ProcessCategory } from "./process-summary.ts";

const NEUTRAL = "size-[14px] text-muted-foreground/60";

function CategoryGlyph({ category }: { category: ProcessCategory }) {
  switch (category) {
    case "read":
      return <FileTextIcon className={NEUTRAL} />;
    case "write":
    case "edit":
    case "plan":
      return <PencilIcon className={NEUTRAL} />;
    case "delete":
      return <Trash2Icon className={NEUTRAL} />;
    case "commands":
      return <SquareTerminalIcon className={NEUTRAL} />;
    case "search":
      return <SearchIcon className={NEUTRAL} />;
    case "webSearch":
    case "webFetch":
      return <GlobeIcon className={NEUTRAL} />;
    case "questions":
      return <MessageSquareIcon className={NEUTRAL} />;
    case "skill":
    case "subagents":
      return <SparklesIcon className={NEUTRAL} />;
    case "thinking":
      return <SparklesIcon className={NEUTRAL} />;
    default:
      return <WrenchIcon className={NEUTRAL} />;
  }
}

export function ProcessIcon({
  category,
  running = false,
  failed = false,
}: {
  category: ProcessCategory;
  running?: boolean;
  failed?: boolean;
}) {
  if (failed) {
    return <AlertTriangleIcon className="size-[14px] text-destructive/85" />;
  }
  if (running) {
    return <Spinner className="size-[14px] text-muted-foreground/65" />;
  }
  return <CategoryGlyph category={category} />;
}
