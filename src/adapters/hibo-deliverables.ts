import type { TimelineDeliverable, TimelineModel } from "../core/timeline.ts";
import type { TurnEvent } from "../types.ts";

type ChangeKind = "created" | "modified" | "deleted";

interface PendingFileCall {
  turnId: string;
  name: string;
  change?: ChangeKind;
  path?: string;
  deleteTokens?: string[];
}

const FILE_TOOL_CHANGES: Record<string, ChangeKind> = {
  write_file: "created",
  create_file: "created",
  edit_file: "modified",
  update_file: "modified",
  apply_patch: "modified",
  delete_file: "deleted",
  remove_file: "deleted",
};

const SHELL_TOOLS = new Set([
  "shell",
  "bash",
  "sh",
  "zsh",
  "powershell",
  "pwsh",
  "cmd",
]);

const EXTENSION_MEDIA_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".htm": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".xml": "application/xml",
  ".yaml": "text/yaml",
  ".yml": "text/yaml",
};

function normalizeEventType(event: TurnEvent): string {
  return event.type.replace(/_/g, ".");
}

function turnIdOf(event: TurnEvent): string | null {
  const data = event.data ?? {};
  if (typeof data.turn_id === "string") return data.turn_id;
  return typeof event.turn_id === "string" ? event.turn_id : null;
}

function pathOfArgs(args: unknown): string | null {
  if (!args || typeof args !== "object") return null;
  const record = args as Record<string, unknown>;
  for (const key of [
    "path",
    "file_path",
    "filePath",
    "filename",
    "file",
    "target_file",
    "target",
  ]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function commandOfArgs(args: unknown): string | null {
  if (typeof args === "string") return args;
  if (!args || typeof args !== "object") return null;
  const record = args as Record<string, unknown>;
  for (const key of ["command", "cmd", "script"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

function shellDeletionTokens(command: string): string[] {
  if (!/\b(?:del|erase|rm|remove-item|ri|unlink)\b/i.test(command)) return [];
  const tokens: string[] = [];
  const pattern = /\b(?:del|erase|rm|remove-item|ri|unlink)\b\s+([^&|;]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(command))) {
    const segment = match[1] ?? "";
    for (const raw of segment.split(/\s+/)) {
      const token = raw.replace(/^["']+|["']+$/g, "").trim();
      if (!token || token.startsWith("-") || token.startsWith("/")) continue;
      if (/^(?:del|erase|rm|remove-item|ri|unlink)$/i.test(token)) continue;
      tokens.push(token);
    }
  }
  return tokens;
}

function pathKey(value: string): string {
  return value.replace(/\\/g, "/").toLowerCase();
}

function basenameOf(value: string): string {
  const normalized = value.replace(/\\/g, "/").replace(/\/+$/, "");
  return normalized.split("/").filter(Boolean).pop() ?? normalized;
}

function parseResultPreview(preview: unknown): { bytes?: number; path?: string } {
  let value = preview;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!value || typeof value !== "object") return {};
  const record = value as Record<string, unknown>;
  return {
    bytes: typeof record.bytes === "number" ? record.bytes : undefined,
    path: typeof record.path === "string" ? record.path : undefined,
  };
}

export interface HiboDeliverableTracker {
  /** Tracks one event; returns the assistant turn id whose deliverables changed. */
  push(event: TurnEvent): string | null;
  itemsFor(turnId: string): TimelineDeliverable[] | undefined;
  attach(model: TimelineModel): TimelineModel;
  clear(): void;
}

/**
 * Tracks file-writing tool calls in a hibo event stream and turns them into
 * neutral deliverables blocks attached to the matching assistant turn.
 */
export function createHiboDeliverableTracker(): HiboDeliverableTracker {
  const byTurn = new Map<string, Map<string, TimelineDeliverable>>();
  const calls = new Map<string, PendingFileCall>();

  function removePath(turnId: string, path: string): boolean {
    const turn = byTurn.get(turnId);
    if (!turn) return false;
    return turn.delete(pathKey(path));
  }

  function removeToken(turnId: string, token: string): boolean {
    const turn = byTurn.get(turnId);
    if (!turn) return false;
    const tokenKey = pathKey(token);
    const tokenName = basenameOf(token).toLowerCase();
    let changed = false;
    for (const [key, item] of turn) {
      if (
        key === tokenKey ||
        key.endsWith(`/${tokenKey}`) ||
        item.name.toLowerCase() === tokenName
      ) {
        turn.delete(key);
        changed = true;
      }
    }
    return changed;
  }

  function addDeliverable(
    call: PendingFileCall,
    change: "created" | "modified",
    preview: unknown,
  ): boolean {
    if (!call.turnId || !call.path) return false;
    const result = parseResultPreview(preview);
    const path = result.path ?? call.path;
    const key = pathKey(path);
    let turn = byTurn.get(call.turnId);
    if (!turn) {
      turn = new Map();
      byTurn.set(call.turnId, turn);
    }
    const existing = turn.get(key);
    const extension =
      path.includes(".") ? path.slice(path.lastIndexOf(".")).toLowerCase() : "";
    if (existing) {
      const nextName = basenameOf(path);
      const nextSize = result.bytes ?? existing.size;
      const nextMediaType =
        EXTENSION_MEDIA_TYPES[extension] ?? existing.mediaType;
      if (
        existing.path === path &&
        existing.name === nextName &&
        existing.size === nextSize &&
        existing.mediaType === nextMediaType
      ) {
        return false;
      }
      existing.path = path;
      existing.name = nextName;
      existing.size = nextSize;
      existing.mediaType = nextMediaType;
      return true;
    }
    turn.set(key, {
      id: `file:${call.turnId}:${key}`,
      name: basenameOf(path),
      path,
      change,
      mediaType: EXTENSION_MEDIA_TYPES[extension],
      size: result.bytes,
    });
    return true;
  }

  return {
    push(event) {
      const type = normalizeEventType(event);
      const data = event.data ?? {};
      if (type === "tool.call") {
        const callId = typeof data.call_id === "string" ? data.call_id : null;
        const name = typeof data.name === "string" ? data.name.toLowerCase() : null;
        if (!callId || !name) return null;
        const pending: PendingFileCall = {
          turnId: turnIdOf(event) ?? "",
          name,
        };
        const fileChange = FILE_TOOL_CHANGES[name];
        if (fileChange) {
          const path = pathOfArgs(data.args);
          if (path) {
            pending.path = path;
            pending.change = fileChange;
          }
        }
        if (SHELL_TOOLS.has(name)) {
          const command = commandOfArgs(data.args);
          if (command) {
            const tokens = shellDeletionTokens(command);
            if (tokens.length > 0) pending.deleteTokens = tokens;
          }
        }
        calls.set(callId, pending);
        return null;
      }
      if (type !== "tool.result") return null;
      const callId = typeof data.call_id === "string" ? data.call_id : null;
      if (!callId) return null;
      const call = calls.get(callId);
      if (!call) return null;
      calls.delete(callId);
      const ok =
        data.ok !== false &&
        !(typeof data.code === "string" && data.code.length > 0);
      if (!ok || !call.turnId) return null;
      let changed = false;
      if (call.path && call.change) {
        if (call.change === "deleted") {
          changed = removePath(call.turnId, call.path) || changed;
        } else {
          changed = addDeliverable(call, call.change, data.preview) || changed;
        }
      }
      if (call.deleteTokens) {
        for (const token of call.deleteTokens) {
          changed = removeToken(call.turnId, token) || changed;
        }
      }
      return changed ? call.turnId : null;
    },
    itemsFor(turnId) {
      const files = byTurn.get(turnId);
      if (!files || files.size === 0) return undefined;
      return [...files.values()];
    },
    attach(model) {
      if (byTurn.size === 0) return model;
      let changed = false;
      const entries = model.entries.map((entry) => {
        if (entry.kind !== "assistant") return entry;
        const files = byTurn.get(entry.id);
        if (!files || files.size === 0) return entry;
        const items = [...files.values()];
        if (items.length === 0) return entry;
        changed = true;
        return {
          ...entry,
          blocks: [
            ...entry.blocks,
            {
              kind: "deliverables" as const,
              id: `${entry.id}:deliverables`,
              items,
            },
          ],
        };
      });
      return changed ? { ...model, entries } : model;
    },
    clear() {
      byTurn.clear();
      calls.clear();
    },
  };
}
