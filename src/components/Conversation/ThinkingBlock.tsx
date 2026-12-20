import { useEffect, useRef, useState, type ReactNode } from "react";
import { Shimmer } from "@/components/base/shimmer";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { ChevronDownIcon, OrbitIcon } from "lucide-react";

export function ThinkingBlock({
  text,
  streaming,
  icon,
}: {
  text: string;
  streaming: boolean;
  icon?: ReactNode;
}) {
  const [open, setOpen] = useState(streaming);
  const lastStreaming = useRef(streaming);

  useEffect(() => {
    if (streaming !== lastStreaming.current) {
      setOpen(streaming);
      lastStreaming.current = streaming;
    }
  }, [streaming]);

  return (
    <Collapsible
      className="group not-prose w-full rounded-md border border-border/60 bg-muted/25"
      open={open}
      onOpenChange={setOpen}
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left">
        <div className="flex min-w-0 items-center gap-2">
          {icon ?? (
            <OrbitIcon
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground",
                streaming && "animate-spin [animation-duration:3s]",
              )}
            />
          )}
          {streaming ? (
            <span className="flex items-center gap-2 text-[12px] text-muted-foreground">
              <Spinner className="size-3 text-muted-foreground" />
              <Shimmer className="font-medium" duration={1.8}>
                思考中…
              </Shimmer>
            </span>
          ) : (
            <span className="text-[12px] font-medium text-muted-foreground">思考过程</span>
          )}
        </div>
        <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2 outline-none data-[state=closed]:animate-out data-[state=open]:animate-in">
        <div className="max-h-60 overflow-auto whitespace-pre-wrap break-words border-t border-border/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {text}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
