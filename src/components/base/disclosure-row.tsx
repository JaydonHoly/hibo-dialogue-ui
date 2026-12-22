import { memo, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CollapsibleRegion } from "./collapsible-region.tsx";

export interface DisclosureRowProps {
  icon: ReactNode;
  title: string;
  open: boolean;
  expandable: boolean;
  onToggle: () => void;
  running?: boolean;
  expandOnRowClick?: boolean;
  previewChevron?: boolean;
  keepContentWhenOpen?: boolean;
  collapsedContent?: ReactNode;
  children?: ReactNode;
  className?: string;
  rowClassName?: string;
  leadingClassName?: string;
  titleClassName?: string;
  contentClassName?: string;
}

/** Shared compact process row: muted text, leading icon that becomes a chevron on hover/open. */
export const DisclosureRow = memo(function DisclosureRow({
  icon,
  title,
  open,
  expandable,
  onToggle,
  running = false,
  expandOnRowClick = false,
  previewChevron = expandable,
  keepContentWhenOpen = false,
  collapsedContent,
  children,
  className,
  rowClassName,
  leadingClassName,
  titleClassName,
  contentClassName,
}: DisclosureRowProps) {
  const rowExpands = expandable && expandOnRowClick;
  const toggleFromLeading = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onToggle();
  };
  const toggleFromKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!rowExpands || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onToggle();
  };
  const leading = previewChevron ? (
    <>
      <span
        className={cn(
          "inline-flex items-center justify-center transition-opacity duration-150",
          (open || rowExpands) &&
            "group-hover/row:opacity-0 group-focus-visible/row:opacity-0",
          open && "opacity-0",
        )}
      >
        {icon}
      </span>
      <ChevronDownIcon
        className={cn(
          "absolute inset-0 m-auto size-[14px] opacity-0 transition-[opacity,transform] duration-200 ease-out group-hover/row:opacity-100 group-focus-visible/row:opacity-100",
          open && "rotate-180 opacity-100",
        )}
      />
    </>
  ) : (
    <ChevronDownIcon
      className={cn(
        "size-[14px] transition-transform duration-200 ease-out",
        open && "rotate-180",
      )}
    />
  );

  return (
    <div
      className={cn("not-prose flex min-w-0 flex-col", className)}
      data-open={open || undefined}
    >
      <div
        className={cn(
          "flex min-w-0 items-center gap-1.5 text-muted-foreground transition-[color,padding] duration-200 ease-out hover:text-foreground/80",
          rowExpands && "cursor-pointer",
          rowClassName,
        )}
        data-disclosure-row=""
        data-expandable={rowExpands || undefined}
        role={rowExpands ? "button" : undefined}
        tabIndex={rowExpands ? 0 : undefined}
        aria-expanded={rowExpands ? open : undefined}
        onClick={rowExpands ? onToggle : undefined}
        onKeyDown={rowExpands ? toggleFromKeyboard : undefined}
      >
        {expandable && !rowExpands ? (
          <button
            type="button"
            className={cn(
              "relative inline-flex h-6 w-4 shrink-0 items-center justify-center",
              leadingClassName,
            )}
            aria-label={title}
            aria-expanded={open}
            onClick={toggleFromLeading}
          >
            {leading}
          </button>
        ) : (
          <span
            className={cn(
              "relative inline-flex h-6 w-4 shrink-0 items-center justify-center",
              leadingClassName,
            )}
          >
            {leading}
          </span>
        )}
        <span
          className={cn(
            "flex min-w-0 flex-1 items-center",
            running && "hibo-shimmer",
            contentClassName,
          )}
        >
          <span
            className={cn(
              "shrink-0 whitespace-nowrap text-[13px] font-normal leading-6",
              titleClassName,
            )}
          >
            {title}
          </span>
          {keepContentWhenOpen || !open ? collapsedContent : null}
        </span>
      </div>
      {children !== undefined && children !== null ? (
        <CollapsibleRegion open={open}>{children}</CollapsibleRegion>
      ) : null}
    </div>
  );
});
