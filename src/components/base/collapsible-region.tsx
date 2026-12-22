import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Animate content height between 0 and auto using CSS grid rows.
 * Content mounts lazily on first open and unmounts after the collapse finishes
 * unless keepMounted is requested.
 */
export function CollapsibleRegion({
  open,
  children,
  className,
  innerClassName,
  keepMounted = false,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  keepMounted?: boolean;
}) {
  const [mounted, setMounted] = useState(open);
  const [expanded, setExpanded] = useState(open);

  useEffect(() => {
    let timer: number | undefined;
    if (open) {
      if (!mounted) {
        setMounted(true);
        return;
      }
      setExpanded(true);
      return;
    }
    setExpanded(false);
    if (!keepMounted && mounted) {
      timer = window.setTimeout(() => setMounted(false), 240);
    }
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [open, mounted, keepMounted]);

  if (!open && !mounted) return null;

  return (
    <div
      className={cn("hibo-collapse", className)}
      data-open={expanded && open ? "" : undefined}
      aria-hidden={!open || undefined}
    >
      <div>
        <div className={innerClassName}>{children}</div>
      </div>
    </div>
  );
}
