import type { ReactNode } from "react";

export function EmptyState({
  title = "今天想做什么？",
  description = "",
  icon = null,
}: {
  title?: string;
  description?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="flex min-h-[62vh] items-center justify-center">
      <div className="flex flex-col items-center gap-5 text-center">
        {icon ? (
          <div className="mx-auto size-[72px] object-contain select-none">{icon}</div>
        ) : null}
        <h2 className="text-base font-normal text-foreground">{title}</h2>
        {description ? (
          <p className="text-sm font-light text-muted-foreground">{description}</p>
        ) : null}
      </div>
    </div>
  );
}
