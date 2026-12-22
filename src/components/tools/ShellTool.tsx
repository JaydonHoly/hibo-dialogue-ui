import { useMemo, useState } from "react";
import { DisclosureRow } from "@/components/base/disclosure-row.tsx";
import { useTimelineLabels } from "@/components/Timeline/context";
import { ProcessIcon } from "@/components/Timeline/ProcessIcon.tsx";
import { toolRowTitle } from "@/components/Timeline/process-summary.ts";
import { cn } from "@/lib/utils";
import { shellCommandOf } from "../../core/format.ts";
import type { ToolEntry } from "../../core/transcript.ts";
import { parseToolPreview } from "./tool-preview.ts";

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

function firstLine(text: string): string {
  const trimmed = text.trim();
  const newline = trimmed.indexOf("\n");
  return newline === -1 ? trimmed : trimmed.slice(0, newline);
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
  const [open, setOpen] = useState(defaultOpen);
  const command = shellCommandText(tool);
  const summary = command.replace(/\s+/g, " ").trim();
  const parsed = useMemo(() => parseToolPreview(tool.preview), [tool.preview]);
  const outputText = tool.output || parsed.text;
  const { exitCode, durationMs, truncated } = parsed.meta;
  const running = tool.state === "running";
  const failed = tool.state === "fail";
  const errorSummary = failed && outputText ? firstLine(outputText) : null;
  const collapsedContent = (
    <>
      <span
        className="mx-2 h-0.5 w-0.5 shrink-0 rounded-full bg-muted-foreground/45"
        aria-hidden="true"
      />
      <span
        className={cn(
          "min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[13px] leading-6",
          failed && "text-destructive",
        )}
        title={command}
      >
        {errorSummary ?? summary}
      </span>
    </>
  );

  return (
    <div
      className={cn(
        "not-prose w-full",
        !plain && "rounded-md border border-border/80 bg-background px-2 py-1",
        className,
      )}
    >
      <DisclosureRow
        icon={<ProcessIcon category="commands" running={running} failed={failed} />}
        title={toolRowTitle(tool, labels)}
        running={running}
        open={open}
        expandable
        expandOnRowClick
        keepContentWhenOpen
        onToggle={() => setOpen((value) => !value)}
        collapsedContent={collapsedContent}
      >
        <div className="mb-1 ml-1 mt-1 overflow-hidden rounded-lg border border-border/50 bg-muted/25 font-mono leading-relaxed">
          <div className="flex gap-2 border-b border-border/40 px-3 py-2 text-[11.5px]">
            <span className="select-none text-muted-foreground/50">$</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-foreground/90">
              {command}
            </span>
          </div>
          <div className="space-y-2 px-3 py-2">
            {running && !outputText ? (
              <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                <span>{labels.toolRunning}</span>
                <span className="inline-block h-3 w-1.5 animate-pulse bg-muted-foreground/60" />
              </div>
            ) : outputText ? (
              <pre
                className={cn(
                  "max-h-[224px] overflow-auto whitespace-pre-wrap break-words bg-transparent font-mono text-[11.5px] leading-[18px]",
                  failed ? "text-destructive/90" : "text-muted-foreground",
                )}
              >
                {outputText}
                {running ? (
                  <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-foreground/60 align-middle" />
                ) : null}
              </pre>
            ) : tool.state === "ok" ? (
              <div className="text-[11.5px] text-muted-foreground/60">
                {labels.noOutput}
              </div>
            ) : null}
            {failed && !outputText ? (
              <div className="space-y-1 rounded-md bg-destructive/10 px-2.5 py-2 text-[11.5px] text-destructive">
                {tool.code ? <div>{tool.code}</div> : <div>{labels.toolFailed}</div>}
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
        </div>
      </DisclosureRow>
    </div>
  );
}
