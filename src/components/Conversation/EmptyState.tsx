import type { ReactNode } from "react";
import { useTimelineLabels } from "@/components/Timeline/context";

export function EmptyState({
  title,
  description = "",
  icon = null,
}: {
  title?: string;
  description?: string;
  icon?: ReactNode;
}) {
  const labels = useTimelineLabels();
  const resolvedTitle = title ?? labels.emptyTitle;
  return (
    <div className="flex min-h-[62vh] items-center justify-center">
      <div className="flex flex-col items-center gap-5 text-center">
        {icon ? (
          <div className="mx-auto size-[72px] object-contain select-none">{icon}</div>
        ) : null}
        <h2 className="text-base font-normal text-foreground">{resolvedTitle}</h2>
        {description ? (
          <p className="text-sm font-light text-muted-foreground">{description}</p>
        ) : null}
      </div>
    </div>
  );
}
