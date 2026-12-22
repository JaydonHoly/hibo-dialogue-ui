import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  useTimelineConfig,
  useTimelineLabels,
} from "@/components/Timeline/context";
import { ActivityIcon } from "@/components/Timeline/ActivityIcon.tsx";
import {
  activityLabelWidthClass,
  getActivityStatusLabel,
  toolActivityFromLegacy,
} from "@/components/Timeline/activity.ts";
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
  const config = useTimelineConfig();
  const command = shellCommandText(tool);
  const activity = toolActivityFromLegacy(tool);
  const statusLabel = getActivityStatusLabel(activity, labels);
  const labelWidth = activityLabelWidthClass(config.locale);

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
          "group/head flex w-full text-left",
          plain
            ? "-mx-2 items-start gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/35"
            : "items-center justify-between gap-3 px-3 py-2",
        )}
      >
        {plain ? (
          <>
            <span className="grid h-5 w-3.5 shrink-0 place-items-center">
              <ActivityIcon activity={activity} />
            </span>
            <span
              className={cn(
                "shrink-0 whitespace-nowrap text-right text-[12px] font-medium leading-5",
                labelWidth,
                activity.status === "error"
                  ? "text-destructive/90"
                  : "text-muted-foreground/75",
              )}
            >
              {statusLabel}
            </span>
            <span className="shrink-0 text-[12px] leading-5 text-muted-foreground/30">
              {labels.activitySeparator}
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] leading-5 text-foreground/80">
              {command}
            </span>
            <ChevronRightIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/40 transition-transform group-data-[open]/tool:rotate-90" />
          </>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <SquareTerminalIcon className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate text-[12px] font-normal tracking-tight">
                {tool.name || "shell"}
              </span>
              <ToolStatus state={tool.state} />
            </div>
            <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-all group-data-[open]/tool:rotate-90" />
          </>
        )}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div
          className={cn(
            "space-y-1.5 font-mono text-xs leading-relaxed",
            plain ? "py-1 pl-9 pr-1" : "px-3 pb-3",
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
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 px-2.5 py-2 font-mono text-xs leading-relaxed text-muted-foreground">
              {tool.output}
              {tool.state === "running" ? (
                <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-foreground/60 align-middle" />
              ) : null}
            </pre>
          ) : null}
          {tool.state === "ok" && !tool.output ? (
            tool.preview ? (
              <pre className="whitespace-pre-wrap break-words rounded-md bg-muted/50 px-2.5 py-2 font-mono text-xs leading-relaxed text-muted-foreground">
                {tool.preview}
              </pre>
            ) : (
              <div className="text-muted-foreground/70">{labels.noOutput}</div>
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
