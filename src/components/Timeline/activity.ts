import type { TimelineLabels } from "../../core/labels.ts";
import type { TimelineBlock, TimelineTool } from "../../core/timeline.ts";

export type TimelineToolActivityCategory =
  | "read"
  | "write"
  | "edit"
  | "delete"
  | "shell"
  | "search"
  | "web"
  | "skill"
  | "tool";

export type TimelineToolActivityFormatter = (tool: TimelineTool) => string;

export interface TimelineLatestActivity {
  kind: "thinking" | "tool" | "text";
  text: string;
  fullText: string;
  streaming: boolean;
  status: "running" | "ok" | "error";
  toolName?: string;
  category?: TimelineToolActivityCategory;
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

function stringArg(
  args: Record<string, unknown> | null,
  keys: string[],
): string | null {
  if (!args) return null;
  for (const key of keys) {
    const value = args[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function commandOfTool(tool: TimelineTool): string | null {
  return stringArg(argsRecord(tool), ["command", "cmd", "script"]);
}

function pathOfTool(tool: TimelineTool): string | null {
  return stringArg(argsRecord(tool), [
    "path",
    "file_path",
    "filePath",
    "filename",
    "file",
    "target_file",
    "target",
  ]);
}

export function toolActivityCategory(
  name: string,
): TimelineToolActivityCategory {
  const normalized = name.toLowerCase();
  if (normalized.includes("skill")) return "skill";
  if (SHELL_TOOL_NAMES.has(normalized)) return "shell";
  if (
    normalized.includes("delete") ||
    normalized.includes("remove") ||
    normalized === "rm" ||
    normalized === "unlink"
  ) {
    return "delete";
  }
  if (
    normalized.includes("edit") ||
    normalized.includes("update") ||
    normalized.includes("patch") ||
    normalized.includes("replace") ||
    normalized.includes("modify")
  ) {
    return "edit";
  }
  if (
    normalized.includes("write") ||
    normalized.includes("create") ||
    normalized.includes("save")
  ) {
    return "write";
  }
  if (
    normalized.includes("read") ||
    normalized.includes("list_dir") ||
    normalized.includes("list_files") ||
    normalized.includes("list_directory") ||
    normalized.includes("open_file") ||
    normalized === "ls" ||
    normalized === "cat"
  ) {
    return "read";
  }
  if (
    normalized.includes("web") ||
    normalized.includes("browser") ||
    normalized.includes("browse") ||
    normalized.includes("fetch") ||
    normalized.includes("http") ||
    normalized === "curl"
  ) {
    return "web";
  }
  if (
    normalized.includes("search") ||
    normalized.includes("grep") ||
    normalized.includes("find") ||
    normalized.includes("glob") ||
    normalized.includes("query")
  ) {
    return "search";
  }
  return "tool";
}

export function formatToolActivity(tool: TimelineTool): string {
  const category = toolActivityCategory(tool.name);
  if (category === "shell") {
    const command = commandOfTool(tool);
    return command ?? tool.name;
  }
  if (
    category === "read" ||
    category === "write" ||
    category === "edit" ||
    category === "delete"
  ) {
    const path = pathOfTool(tool);
    if (path) return path;
  }
  if (category === "search" || category === "web" || category === "skill") {
    const args = argsRecord(tool);
    const target = stringArg(args, [
      "query",
      "keyword",
      "pattern",
      "url",
      "name",
      "skill",
      "path",
    ]);
    if (target) return target;
  }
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
        category: toolActivityCategory(tool.name),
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

export function activityLabelWidthClass(locale: string): string {
  return locale === "en" ? "w-[7rem]" : "w-[5.25rem]";
}

export function toolActivityFromLegacy(
  input: {
    name: string;
    state: "running" | "ok" | "fail";
    args?: unknown;
  },
  formatTool: TimelineToolActivityFormatter = formatToolActivity,
): TimelineLatestActivity {
  const status: TimelineLatestActivity["status"] =
    input.state === "running" ? "running" : input.state === "ok" ? "ok" : "error";
  const tool: TimelineTool = {
    id: "tool",
    name: input.name,
    args: input.args,
    status,
  };
  const detail = formatTool(tool).replace(/\s+/g, " ").trim() || input.name;
  return {
    kind: "tool",
    text: detail,
    fullText: detail,
    streaming: status === "running",
    status,
    toolName: input.name,
    category: toolActivityCategory(input.name),
  };
}

export function getActivityStatusLabel(
  activity: TimelineLatestActivity,
  labels: TimelineLabels,
): string {
  if (activity.status === "error") return labels.activityFailed;
  if (activity.kind === "thinking") {
    return activity.streaming || activity.status === "running"
      ? labels.activityAnalyzing
      : labels.activityAnalyzed;
  }
  if (activity.kind === "text") {
    return activity.streaming || activity.status === "running"
      ? labels.activityGenerating
      : labels.activityGenerated;
  }
  const running = activity.streaming || activity.status === "running";
  switch (activity.category) {
    case "read":
      return running ? labels.activityReading : labels.activityRead;
    case "write":
      return running ? labels.activityWriting : labels.activityWritten;
    case "edit":
      return running ? labels.activityEditing : labels.activityEdited;
    case "delete":
      return running ? labels.activityDeleting : labels.activityDeleted;
    case "shell":
      return running
        ? labels.activityCommandRunning
        : labels.activityCommandDone;
    case "search":
      return running ? labels.activitySearching : labels.activitySearchDone;
    case "web":
      return running ? labels.activityWebRunning : labels.activityWebDone;
    case "skill":
      return running
        ? labels.activitySkillLoading
        : labels.activitySkillLoaded;
    default:
      return running ? labels.activityToolRunning : labels.activityToolDone;
  }
}
