import { useMemo } from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useTimelineLabels } from "@/components/Timeline/context";
import { ActivityIcon } from "@/components/Timeline/ActivityIcon.tsx";
import {
  getActivityStatusLabel,
  toolActivityFromLegacy,
} from "@/components/Timeline/activity.ts";
import { cn } from "@/lib/utils";
import { ChevronRightIcon, SquareTerminalIcon } from "lucide-react";
import { shellCommandOf } from "../../core/format.ts";
import type { ToolEntry } from "../../core/transcript.ts";
import { parseToolPreview } from "./tool-preview.ts";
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
  const activity = toolActivityFromLegacy(tool);
  const statusLabel = getActivityStatusLabel(activity, labels);
  const parsed = useMemo(() => parseToolPreview(tool.preview), [tool.preview]);
  const outputText = tool.output || parsed.text;
  const { exitCode, durationMs, truncated } = parsed.meta;
  const running = tool.state === "running";
  const failed = tool.state === "fail";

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
            ? "items-start gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-background/70"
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
                "shrink-0 whitespace-nowrap text-[12px] font-medium leading-5",
                activity.status === "error"
                  ? "text-destructive/90"
                  : "text-muted-foreground/80",
              )}
            >
              {statusLabel}
            </span>
            <span className="shrink-0 text-[12px] leading-5 text-muted-foreground/30">
              {labels.activitySeparator}
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] leading-5 text-foreground/85">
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
            "space-y-2 font-mono leading-relaxed",
            plain
              ? "mb-1.5 ml-5 mr-1 rounded-lg border border-border/45 bg-background/70 px-2.5 py-2"
              : "px-3.5 pb-3.5",
          )}
        >
          <div className="flex gap-2 text-[11.5px]">
            <span className="select-none text-muted-foreground/50">$</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-foreground/90">
              {command}
            </span>
          </div>
          {running && !outputText ? (
            <div className="flex items-center gap-1.5 rounded-lg bg-background/70 px-3 py-2 text-[11.5px] text-muted-foreground">
              <span>{labels.toolRunning}</span>
              <span className="inline-block h-3 w-1.5 animate-pulse bg-muted-foreground/60" />
            </div>
          ) : outputText ? (
            <pre
              className={cn(
                "max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-background/70 px-3 py-2 font-mono text-[11.5px] leading-relaxed",
                failed ? "text-destructive/90" : "text-foreground/75",
              )}
            >
              {outputText}
              {running ? (
                <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-foreground/60 align-middle" />
              ) : null}
            </pre>
          ) : tool.state === "ok" ? (
            <div className="rounded-lg bg-background/70 px-3 py-2 text-[11.5px] text-muted-foreground/60">
              {labels.noOutput}
            </div>
          ) : null}
          {failed && !outputText ? (
            <div className="space-y-1 rounded-lg bg-destructive/10 px-3 py-2 text-[11.5px] text-destructive">
              {tool.code ? <div className="font-mono">{tool.code}</div> : null}
              {!tool.code ? <div>{labels.toolFailed}</div> : null}
            </div>
          ) : null}
          {exitCode !== undefined || durationMs !== undefined || truncated ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] leading-4 text-muted-foreground/60">
              {exitCode !== undefined ? (
                <span
                  className={cn(
                    exitCode !== 0 && "font-medium text-destructive/80",
                  )}
                >
                  {labels.toolExitCode(exitCode)}
                </span>
              ) : null}
              {durationMs !== undefined ? (
                <span>{labels.toolDuration(durationMs)}</span>
              ) : null}
              {truncated ? <span>{labels.toolTruncated}</span> : null}
            </div>
          ) : null}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
