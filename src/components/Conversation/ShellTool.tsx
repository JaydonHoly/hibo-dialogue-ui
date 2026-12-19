import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  SquareTerminalIcon,
  XCircleIcon,
} from "lucide-react";
import { shellCommandOf } from "../../core/format.ts";
import type { ToolEntry } from "../../core/transcript.ts";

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

function ShellStatus({ state }: { state: ToolEntry["state"] }) {
  if (state === "running") {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-light text-muted-foreground">
        <ClockIcon className="size-3.5 animate-pulse text-muted-foreground" />
        执行中
      </span>
    );
  }
  if (state === "ok") {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-light text-muted-foreground">
        <CheckCircleIcon className="size-3.5 text-emerald-600" />
        已完成
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-light text-muted-foreground">
      <XCircleIcon className="size-3.5 text-red-600" />
      失败
    </span>
  );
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
  className,
}: {
  tool: ToolEntry;
  defaultOpen?: boolean;
  className?: string;
}) {
  const command = shellCommandText(tool);

  return (
    <Collapsible
      className={cn(
        "group not-prose w-full rounded-md border border-border/80 bg-background",
        className,
      )}
      defaultOpen={defaultOpen}
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <SquareTerminalIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate text-[13px] font-light tracking-tight">
            {tool.name || "shell"}
          </span>
          <ShellStatus state={tool.state} />
        </div>
        <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2 outline-none data-[state=closed]:animate-out data-[state=open]:animate-in">
        <div className="space-y-1.5 px-3 pb-3 font-mono text-xs leading-relaxed">
          <div className="whitespace-pre-wrap break-words">
            <span className="mr-2 select-none text-muted-foreground">$</span>
            <span className="text-foreground">{command}</span>
            {tool.state === "running" ? (
              <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-foreground/60 align-middle" />
            ) : null}
          </div>
          {tool.state === "ok" ? (
            tool.preview ? (
              <pre className="whitespace-pre-wrap break-words rounded-md bg-muted/50 px-2.5 py-2 font-mono text-xs leading-relaxed text-muted-foreground">
                {tool.preview}
              </pre>
            ) : (
              <div className="text-muted-foreground/70">（无输出）</div>
            )
          ) : null}
          {tool.state === "fail" ? (
            <div className="space-y-1 rounded-md bg-destructive/10 px-2.5 py-2 text-destructive">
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
