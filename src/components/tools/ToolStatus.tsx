import { CheckCircleIcon, ClockIcon, XCircleIcon } from "lucide-react";
import { useTimelineLabels } from "@/components/Timeline/context";
import type { ToolEntry } from "../../core/transcript.ts";

export function ToolStatus({ state }: { state: ToolEntry["state"] }) {
  const labels = useTimelineLabels();
  if (state === "running") {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-normal text-muted-foreground">
        <ClockIcon className="size-3.5 animate-pulse text-muted-foreground" />
        {labels.toolRunning}
      </span>
    );
  }
  if (state === "ok") {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-normal text-muted-foreground">
        <CheckCircleIcon className="size-3.5 text-emerald-600" />
        {labels.toolDone}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-normal text-muted-foreground">
      <XCircleIcon className="size-3.5 text-red-600" />
      {labels.toolFailed}
    </span>
  );
}
