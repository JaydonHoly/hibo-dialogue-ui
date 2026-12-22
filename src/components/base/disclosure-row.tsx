import { memo, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { cn } from "@/lib/utils";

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
  const idleIcon = previewChevron ? (
    <>
      <span className="inline-flex items-center justify-center transition-opacity group-hover/row:opacity-0 group-focus-visible/row:opacity-0">
        {icon}
      </span>
      <ChevronDownIcon className="absolute inset-0 m-auto size-[14px] opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-visible/row:opacity-100" />
    </>
  ) : (
    icon
  );
  const leading = open ? (
    <ChevronUpIcon className="size-[14px]" />
  ) : (
    idleIcon
  );
  return (
    <div
      className={cn("not-prose flex min-w-0 flex-col", className)}
      data-open={open || undefined}
    >
      <div
        className={cn(
          "flex min-w-0 items-center text-muted-foreground transition-colors hover:text-foreground/80",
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
      {open ? children : null}
    </div>
  );
});
