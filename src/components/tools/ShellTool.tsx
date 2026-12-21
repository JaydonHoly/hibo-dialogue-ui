import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useTimelineLabels } from "@/components/Timeline/context";
import { cn } from "@/lib/utils";
import { ChevronRightIcon, SquareTerminalIcon } from "lucide-react";
import { shellCommandOf } from "../../core/format.ts";
import type { ToolEntry } from "../../core/transcript.ts";
import { ToolStatus } from "./ToolStatus.tsx";

const SHELL_TOOL_NAMES = new Set([
  "shell",
  "bash",
  "sh",
  "zsh",
  "powershell",
  "pwsh",
  "cmd",
]);

export function isShellTool(tool: ToolEntry): boolean {
  return SHELL_TOOL_NAMES.has(tool.name.toLowerCase());
}

function shellCommandText(tool: ToolEntry): string {
  const command = shellCommandOf(tool.args);
  if (command) return command;
  try {
    return JSON.stringify(tool.args ?? {}, null, 2);
  } catch {
    return String(tool.args ?? "");
  }
}

export function ShellTool({
  tool,
  defaultOpen = false,
  plain = false,
  className,
}: {
  tool: ToolEntry;
  defaultOpen?: boolean;
  plain?: boolean;
  className?: string;
}) {
  const labels = useTimelineLabels();
  const command = shellCommandText(tool);

  return (
    <Collapsible
      className={cn(
        "group/tool not-prose w-full",
        !plain && "rounded-md border border-border/80 bg-background",
        className,
      )}
      defaultOpen={defaultOpen}
    >
      <CollapsibleTrigger
        className={cn(
          "group/head flex w-full items-center justify-between text-left",
          plain
            ? "gap-2 rounded-md px-0.5 py-1 transition-colors hover:bg-muted/40"
            : "gap-3 px-3 py-2",
        )}
      >
        <div className={cn("flex min-w-0 items-center", plain ? "gap-1.5" : "gap-2")}>
          <SquareTerminalIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate text-[12px] font-normal tracking-tight">
            {tool.name || "shell"}
          </span>
          <ToolStatus state={tool.state} />
        </div>
        <ChevronRightIcon
          className={cn(
            "size-3.5 shrink-0 transition-all group-data-[open]/tool:rotate-90",
            plain
              ? "text-muted-foreground/50 opacity-0 group-hover/head:opacity-100 group-focus-within/head:opacity-100"
              : "text-muted-foreground",
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="data-[closed]:fade-out-0 data-[closed]:slide-out-to-top-2 data-[open]:slide-in-from-top-2 outline-none data-[closed]:animate-out data-[open]:animate-in">
        <div
          className={cn(
            "space-y-1.5 font-mono text-xs leading-relaxed",
            plain ? "py-1 pl-[22px] pr-0.5" : "px-3 pb-3",
          )}
        >
          <div className="whitespace-pre-wrap break-words">
            <span className="mr-2 select-none text-muted-foreground">$</span>
            <span className="text-foreground">{command}</span>
            {tool.state === "running" && !tool.output ? (
              <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-foreground/60 align-middle" />
            ) : null}
          </div>
          {tool.output ? (
            <pre className="max-h-64 animate-in fade-in-0 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 px-2.5 py-2 font-mono text-xs leading-relaxed text-muted-foreground duration-200">
              {tool.output}
              {tool.state === "running" ? (
                <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-foreground/60 align-middle" />
              ) : null}
            </pre>
          ) : null}
          {tool.state === "ok" && !tool.output ? (
            tool.preview ? (
              <pre className="animate-in fade-in-0 whitespace-pre-wrap break-words rounded-md bg-muted/50 px-2.5 py-2 font-mono text-xs leading-relaxed text-muted-foreground duration-200">
                {tool.preview}
              </pre>
            ) : (
              <div className="text-muted-foreground/70">{labels.noOutput}</div>
            )
          ) : null}
          {tool.state === "fail" ? (
            <div className="animate-in fade-in-0 space-y-1 rounded-md bg-destructive/10 px-2.5 py-2 text-destructive duration-200">
              {tool.code ? <div>{tool.code}</div> : null}
              {tool.preview ? (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-destructive/80">
                  {tool.preview}
                </pre>
              ) : null}
            </div>
          ) : null}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
