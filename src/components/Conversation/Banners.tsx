import { AlertTriangleIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { useTimelineLabels } from "@/components/Timeline/context";
import type { BlockedInfo, SessionStatus } from "../../types.ts";

export function Banners({
  status,
  blockedInfo,
  onCancel,
  onResume,
}: {
  status: SessionStatus;
  blockedInfo: BlockedInfo | null;
  onCancel: () => void;
  onResume: () => void;
}) {
  const labels = useTimelineLabels();
  if (status !== "blocked") return null;

  return (
    <div className="shrink-0 px-4 pb-2">
      <div
        className="mx-auto flex w-full max-w-[760px] items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        role="status"
      >
        <AlertTriangleIcon className="size-4 shrink-0 text-amber-600" />
        <span className="shrink-0 font-medium">{labels.blockedWithCode(blockedInfo?.code)}</span>
        <code className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px]">
          {blockedInfo?.code || "blocked"}
        </code>
        {blockedInfo?.message ? (
          <span className="min-w-0 flex-1 truncate" title={blockedInfo.message}>
            {blockedInfo.message}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        <button
          className="grid size-6 shrink-0 place-items-center rounded-md text-amber-800 transition-colors hover:bg-amber-100"
          type="button"
          title={labels.cancel}
          aria-label={labels.cancel}
          onClick={onCancel}
        >
          <XIcon className="size-3.5" />
        </button>
        <button
          className="flex h-6 shrink-0 items-center gap-1 rounded-md bg-amber-900 px-2 text-[11px] font-medium text-amber-50 transition-colors hover:bg-amber-800"
          type="button"
          title={labels.retry}
          aria-label={labels.retry}
          onClick={onResume}
        >
          <RotateCcwIcon className="size-3" />
          {labels.retry}
        </button>
      </div>
    </div>
  );
}
