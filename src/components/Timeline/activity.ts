import type { TimelineBlock, TimelineTool } from "../../core/timeline.ts";

export type TimelineToolActivityFormatter = (tool: TimelineTool) => string;

export interface TimelineLatestActivity {
  kind: "thinking" | "tool" | "text";
  text: string;
  fullText: string;
  streaming: boolean;
  status: "running" | "ok" | "error";
  toolName?: string;
}

const SHELL_TOOL_NAMES = new Set([
  "shell",
  "bash",
  "sh",
  "zsh",
  "powershell",
  "pwsh",
  "cmd",
]);

function stringifyValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function argsRecord(tool: TimelineTool): Record<string, unknown> | null {
  if (!tool.args || typeof tool.args !== "object") return null;
  return tool.args as Record<string, unknown>;
}

function commandOfTool(tool: TimelineTool): string | null {
  const args = argsRecord(tool);
  if (!args) return null;
  for (const key of ["command", "cmd", "script"]) {
    const value = args[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function pathOfTool(tool: TimelineTool): string | null {
  const args = argsRecord(tool);
  if (!args) return null;
  for (const key of [
    "path",
    "file_path",
    "filePath",
    "filename",
    "file",
    "target_file",
    "target",
  ]) {
    const value = args[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

export function formatToolActivity(tool: TimelineTool): string {
  const normalizedName = tool.name.toLowerCase();
  if (SHELL_TOOL_NAMES.has(normalizedName)) {
    const command = commandOfTool(tool);
    if (command) return `$ ${command}`;
  }
  const path = pathOfTool(tool);
  if (path) return `${tool.name} · ${path}`;
  const args = argsRecord(tool);
  if (args) {
    const entries = Object.entries(args)
      .filter(([, value]) => value !== undefined && value !== null)
      .slice(0, 2)
      .map(([key, value]) => {
        const text = stringifyValue(value).replace(/\s+/g, " ").trim();
        return `${key}=${text}`;
      });
    if (entries.length > 0) return `${tool.name} · ${entries.join(", ")}`;
  }
  return tool.name;
}

/** Returns the most recent non-empty line of a text block. */
export function latestTextLine(text: string): string {
  const lines = text.split(/\r?\n/);
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index]?.trim();
    if (line) return line;
  }
  return "";
}

export function getLatestTimelineActivity(
  blocks: TimelineBlock[],
  formatTool: TimelineToolActivityFormatter = formatToolActivity,
): TimelineLatestActivity | null {
  let emptyThinkingFallback: TimelineLatestActivity | null = null;
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (!block) continue;
    if (block.kind === "thinking") {
      const line = latestTextLine(block.text);
      if (!line) {
        if (!emptyThinkingFallback) {
          emptyThinkingFallback = {
            kind: "thinking",
            text: "",
            fullText: block.text,
            streaming: Boolean(block.streaming),
            status: block.streaming ? "running" : "ok",
          };
        }
        continue;
      }
      return {
        kind: "thinking",
        text: line,
        fullText: block.text,
        streaming: Boolean(block.streaming),
        status: block.streaming ? "running" : "ok",
      };
    }
    if (block.kind === "tools") {
      const tool = block.tools[block.tools.length - 1];
      if (!tool) continue;
      const text = formatTool(tool).replace(/\s+/g, " ").trim() || tool.name;
      return {
        kind: "tool",
        text,
        fullText: text,
        streaming: tool.status === "running",
        status: tool.status,
        toolName: tool.name,
      };
    }
    if (block.kind === "text") {
      const line = latestTextLine(block.text);
      if (!line) continue;
      return {
        kind: "text",
        text: line,
        fullText: block.text,
        streaming: Boolean(block.streaming),
        status: block.streaming ? "running" : "ok",
      };
    }
  }
  return emptyThinkingFallback;
}
