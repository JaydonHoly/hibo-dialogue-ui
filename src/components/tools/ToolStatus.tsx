import { CheckCircleIcon, ClockIcon, XCircleIcon } from "lucide-react";
import type { ToolEntry } from "../../core/transcript.ts";

export function ToolStatus({ state }: { state: ToolEntry["state"] }) {
  if (state === "running") {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-normal text-muted-foreground">
        <ClockIcon className="size-3.5 animate-pulse text-muted-foreground" />
        执行中
      </span>
    );
  }
  if (state === "ok") {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-normal text-muted-foreground">
        <CheckCircleIcon className="size-3.5 text-emerald-600" />
        已完成
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-normal text-muted-foreground">
      <XCircleIcon className="size-3.5 text-red-600" />
      失败
    </span>
  );
}
