import type { TimelineLabels } from "../../core/labels.ts";
import type { TimelineProcessPolicy } from "../../core/process-display.ts";
import type { TimelineBlock, TimelineTool } from "../../core/timeline.ts";
import {
  formatToolActivity,
  type TimelineToolActivityFormatter,
} from "./activity.ts";

export type ProcessCategory =
  | "thinking"
  | "read"
  | "write"
  | "edit"
  | "delete"
  | "commands"
  | "search"
  | "webSearch"
  | "webFetch"
  | "skill"
  | "tools"
  | "questions"
  | "subagents"
  | "plan";

export interface ProcessCategoryCount {
  readonly kind: ProcessCategory;
  readonly count: number;
}

export interface ProcessGroupSummary {
  readonly counts: readonly ProcessCategoryCount[];
  readonly running: ProcessCategory | undefined;
  readonly runningDetail: string;
}

const SHELL_NAMES = new Set([
  "shell",
  "bash",
  "sh",
  "zsh",
  "powershell",
  "pwsh",
  "cmd",
]);

const LIVE_DETAIL_KEYS = [
  "title",
  "description",
  "objective",
  "task",
  "task_name",
  "name",
  "question",
  "questions",
  "prompt",
  "message",
  "command",
  "cmd",
  "queries",
  "query",
  "pattern",
  "url",
  "uri",
  "file_path",
  "path",
  "target",
  "action",
  "status",
] as const;

const LIVE_DETAIL_MAX_CHARS = 160;

export function processCategoryOfTool(name: string): ProcessCategory {
  const normalized = name.toLowerCase();
  if (SHELL_NAMES.has(normalized) || normalized.includes("terminal")) {
    return "commands";
  }
  if (
    normalized === "subagent" ||
    normalized.startsWith("subagent_") ||
    normalized.includes("delegate")
  ) {
    return "subagents";
  }
  if (
    normalized === "ask_user" ||
    normalized === "ask_user_question" ||
    normalized === "request_user_input"
  ) {
    return "questions";
  }
  if (
    normalized === "todo_write" ||
    normalized === "create_goal" ||
    normalized === "update_goal" ||
    normalized === "get_goal"
  ) {
    return "plan";
  }
  if (
    normalized === "web_search" ||
    normalized === "browser_search" ||
    normalized.endsWith("_web_search")
  ) {
    return "webSearch";
  }
  if (
    normalized === "web_fetch" ||
    normalized === "fetch" ||
    normalized === "http_request" ||
    normalized.includes("browser") ||
    normalized.includes("url")
  ) {
    return "webFetch";
  }
  if (normalized.includes("skill")) return "skill";
  if (normalized.includes("delete") || normalized.includes("remove")) {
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
  if (normalized.includes("write") || normalized.includes("create") || normalized.includes("save")) {
    return "write";
  }
  if (
    normalized.includes("read") ||
    normalized.includes("list") ||
    normalized === "ls" ||
    normalized === "cat"
  ) {
    return "read";
  }
  if (
    normalized.includes("search") ||
    normalized.includes("grep") ||
    normalized.includes("glob") ||
    normalized.includes("find") ||
    normalized.includes("query")
  ) {
    return "search";
  }
  return "tools";
}

function normalizeDetailText(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= LIVE_DETAIL_MAX_CHARS) return normalized;
  return `${normalized.slice(0, LIVE_DETAIL_MAX_CHARS - 1).trimEnd()}…`;
}

function detailFromValue(value: unknown): string {
  if (typeof value === "string") return normalizeDetailText(value);
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return normalizeDetailText(value.join(", "));
  }
  return "";
}

function questionDetail(value: unknown): string {
  if (!Array.isArray(value)) return "";
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const text = detailFromValue(
      (item as Record<string, unknown>).question,
    );
    if (text) return text;
  }
  return "";
}

export function liveToolDetail(
  tool: Pick<TimelineTool, "name" | "args">,
): string {
  const args = tool.args;
  if (args && typeof args === "object" && !Array.isArray(args)) {
    const record = args as Record<string, unknown>;
    for (const key of LIVE_DETAIL_KEYS) {
      if (!(key in record)) continue;
      const detail =
        key === "questions"
          ? questionDetail(record[key])
          : detailFromValue(record[key]);
      if (detail) return detail;
    }
  }
  return normalizeDetailText(tool.name);
}

function lastReasoningParagraph(blocks: readonly TimelineBlock[]): string {
  for (let blockIndex = blocks.length - 1; blockIndex >= 0; blockIndex -= 1) {
    const block = blocks[blockIndex];
    if (!block || block.kind !== "thinking") continue;
    const paragraphs = block.text.split(/\r?\n[\t ]*\r?\n/);
    for (let paragraphIndex = paragraphs.length - 1; paragraphIndex >= 0; paragraphIndex -= 1) {
      const detail = normalizeDetailText(
        (paragraphs[paragraphIndex] ?? "").replaceAll("**", ""),
      );
      if (detail) return detail;
    }
  }
  return "";
}

export function processGroupSummary(blocks: readonly TimelineBlock[]): ProcessGroupSummary {
  const counts = new Map<ProcessCategory, number>();
  const seen = new Set<string>();
  let running: ProcessCategory | undefined;
  let runningDetail = "";
  for (const block of blocks) {
    if (!block || block.kind !== "tools") continue;
    for (const tool of block.tools) {
      if (!seen.has(tool.id)) {
        seen.add(tool.id);
        const category = processCategoryOfTool(tool.name);
        counts.set(category, (counts.get(category) ?? 0) + 1);
        if (tool.status === "running") {
          running = category;
          runningDetail = liveToolDetail(tool);
        }
      } else if (tool.status === "running") {
        running = processCategoryOfTool(tool.name);
        runningDetail = liveToolDetail(tool);
      }
    }
  }
  if (!running) runningDetail = lastReasoningParagraph(blocks);
  return {
    counts: [...counts]
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => b.count - a.count),
    running,
    runningDetail,
  };
}

export function processRunningLabel(
  category: ProcessCategory | undefined,
  labels: TimelineLabels,
): string {
  switch (category) {
    case "read":
      return labels.activityReading;
    case "write":
      return labels.activityWriting;
    case "edit":
      return labels.activityEditing;
    case "delete":
      return labels.activityDeleting;
    case "commands":
      return labels.activityCommandRunning;
    case "search":
      return labels.activitySearching;
    case "webSearch":
      return labels.activityWebRunning;
    case "webFetch":
      return labels.activityWebFetching;
    case "skill":
      return labels.activitySkillLoading;
    case "tools":
      return labels.activityToolRunning;
    case "questions":
      return labels.activityQuestionsWaiting;
    case "subagents":
      return labels.activitySubagentsRunning;
    case "plan":
      return labels.activityPlanRunning;
    default:
      return labels.activityAnalyzing;
  }
}

export function processDoneLabel(
  category: ProcessCategory,
  labels: TimelineLabels,
): string {
  switch (category) {
    case "read":
      return labels.activityRead;
    case "write":
      return labels.activityWritten;
    case "edit":
      return labels.activityEdited;
    case "delete":
      return labels.activityDeleted;
    case "commands":
      return labels.activityCommandDone;
    case "search":
      return labels.activitySearchDone;
    case "webSearch":
      return labels.activityWebDone;
    case "webFetch":
      return labels.activityWebFetchDone;
    case "skill":
      return labels.activitySkillLoaded;
    case "questions":
      return labels.activityQuestionsDone;
    case "subagents":
      return labels.activitySubagentsDone;
    case "plan":
      return labels.activityPlanDone;
    case "tools":
      return labels.activityToolDone;
    default:
      return labels.activityAnalyzed;
  }
}

export function composeProcessTitle(
  counts: readonly ProcessCategoryCount[],
  labels: TimelineLabels,
): string {
  const titles = counts
    .slice(0, 3)
    .map(({ kind }) => processDoneLabel(kind, labels));
  const first = titles[0];
  if (first === undefined) return labels.activityAnalyzed;
  const continuation = (label: string): string => {
    if (!label) return label;
    if (labels.processSharedPrefix) return label;
    return label.charAt(0).toLowerCase() + label.slice(1);
  };
  const second = titles[1];
  if (second === undefined) return first;
  if (titles.length === 2) {
    const prefix = labels.processSharedPrefix;
    const shared =
      prefix !== "" &&
      first.startsWith(prefix) &&
      second.startsWith(prefix);
    return labels.processJoinTwo(
      first,
      continuation(shared ? second.slice(prefix.length) : second),
    );
  }
  const title = [first, ...titles.slice(1).map(continuation)].join(
    labels.processComma,
  );
  return counts.length > 3 ? labels.processMore(title) : title;
}

export function processGroupTitle(
  summary: ProcessGroupSummary,
  closed: boolean,
  policy: TimelineProcessPolicy,
  labels: TimelineLabels,
): string {
  if (closed) return composeProcessTitle(summary.counts, labels);
  const label = processRunningLabel(summary.running, labels);
  const detail = policy.liveProcessDetail ? summary.runningDetail : "";
  return detail ? `${label}${labels.processSeparator}${detail}` : label;
}

export function toolRowTitle(
  tool: Pick<TimelineTool, "name">,
  labels: TimelineLabels,
): string {
  const category = processCategoryOfTool(tool.name);
  switch (category) {
    case "read":
      return labels.toolTitleReadFile;
    case "write":
      return labels.toolTitleWriteFile;
    case "edit":
      return labels.toolTitleEditFile;
    case "delete":
      return labels.toolTitleDeleteFile;
    case "commands":
      return labels.toolTitleRunCommand;
    case "search":
      return labels.toolTitleSearchCode;
    case "webSearch":
      return labels.toolTitleWebSearch;
    case "webFetch":
      return labels.toolTitleWebFetch;
    case "skill":
      return labels.toolTitleLoadSkill;
    case "questions":
      return labels.toolTitleQuestions;
    default:
      return labels.toolTitleCallTool;
  }
}

export function toolRowSummary(
  tool: TimelineTool,
  formatter: TimelineToolActivityFormatter = formatToolActivity,
): string {
  const summary = formatter(tool).replace(/\s+/g, " ").trim();
  if (!summary) return tool.name;
  return normalizeDetailText(summary);
}
