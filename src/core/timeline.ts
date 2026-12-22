import type { AttachmentKind } from "./format.ts";
import { attachmentView } from "./format.ts";
import {
  getTurnBlocks,
  type ToolEntry,
  type Transcript,
  type TurnEntry,
} from "./transcript.ts";

export interface TimelineAttachment {
  id: string;
  name: string;
  artifact: string | null;
  preview: string | null;
  mediaType?: string;
  kind?: AttachmentKind;
  extension?: string | null;
  size?: number;
}

export interface TimelineArtifact {
  id: string;
  name: string;
  artifact?: string | null;
  mediaType?: string;
  size?: number;
  preview?: string | null;
  kind?: string;
}

export interface TimelineDeliverable extends TimelineArtifact {
  path?: string;
  change?: "created" | "modified";
  previewUrl?: string;
  previewTitle?: string;
}

export interface TimelineCustomBlock {
  kind: "custom";
  id: string;
  type: string;
  data?: unknown;
}

export interface TimelineTextBlock {
  kind: "text";
  id: string;
  text: string;
  streaming?: boolean;
}

export interface TimelineThinkingBlock {
  kind: "thinking";
  id: string;
  text: string;
  streaming?: boolean;
}

export interface TimelineToolsBlock {
  kind: "tools";
  id: string;
  tools: TimelineTool[];
}

export interface TimelineDeliverablesBlock {
  kind: "deliverables";
  id: string;
  items: TimelineDeliverable[];
}

export type TimelineBlock =
  | TimelineTextBlock
  | TimelineThinkingBlock
  | TimelineToolsBlock
  | TimelineDeliverablesBlock
  | TimelineCustomBlock;

export interface TimelineTool {
  id: string;
  name: string;
  title?: string;
  status: "running" | "ok" | "error";
  args?: unknown;
  code?: string | null;
  preview?: string | null;
  output?: string;
  artifacts?: TimelineArtifact[];
  startedAt?: string;
  endedAt?: string;
}

export interface TimelineBlockedInfo {
  code: string;
  message: string;
  retryable?: boolean;
}

export interface TimelineUserEntry {
  kind: "user";
  id: string;
  text: string;
  createdAt?: string | null;
  attachments?: TimelineAttachment[];
  revision?: number;
}

export interface TimelineAssistantEntry {
  kind: "assistant";
  id: string;
  createdAt?: string | null;
  endedAt?: string | null;
  status: "idle" | "running" | "blocked" | "completed" | "canceled" | "failed";
  revision?: number;
  blocks: TimelineBlock[];
  blocked?: TimelineBlockedInfo | null;
  endReason?: string | null;
  endCode?: string | null;
  endMessage?: string | null;
  endText?: string;
}

export interface TimelineSystemEntry {
  kind: "system";
  id: string;
  text: string;
  level?: "info" | "warning" | "error";
  createdAt?: string | null;
  revision?: number;
}

export type TimelineEntry =
  | TimelineUserEntry
  | TimelineAssistantEntry
  | TimelineSystemEntry;

export interface TimelineModel {
  entries: TimelineEntry[];
  revision: number;
}

export function createTimelineModel(entries: TimelineEntry[] = []): TimelineModel {
  return { entries, revision: 0 };
}

function toolStatus(tool: ToolEntry): TimelineTool["status"] {
  if (tool.state === "running") return "running";
  return tool.ok === false || tool.state === "fail" ? "error" : "ok";
}

export function hiboTranscriptToTimeline(transcript: Transcript): TimelineModel {
  const entries: TimelineEntry[] = [];
  for (const entry of transcript.entries) {
    if (entry.kind === "user") {
      const attachments: TimelineAttachment[] = [];
      entry.attachments.forEach((item, index) => {
        const view = attachmentView(item);
        if (!view) return;
        const record =
          item && typeof item === "object"
            ? (item as Record<string, unknown>)
            : null;
        attachments.push({
          id: `att-${entry.messageId}-${index}`,
          name: view.name,
          artifact: view.artifact,
          preview: view.preview,
          kind: view.kind,
          extension: view.extension,
          mediaType:
            typeof record?.media_type === "string" ? record.media_type : undefined,
          size: typeof record?.size === "number" ? record.size : undefined,
        });
      });
      entries.push({
        kind: "user",
        id: entry.messageId,
        text: entry.text,
        createdAt: entry.ts,
        attachments,
        revision: 0,
      });
      continue;
    }
    entries.push(hiboTurnToTimeline(entry));
  }
  return { entries, revision: 0 };
}

export function hiboTurnToTimeline(turn: TurnEntry): TimelineAssistantEntry {
  const blocks: TimelineBlock[] = [];
  const legacyBlocks = getTurnBlocks(turn);
  legacyBlocks.forEach((block, index) => {
    if (block.kind === "thinking") {
      blocks.push({
        kind: "thinking",
        id: `${turn.turnId}:thinking:${block.step}:${index}`,
        text: block.text,
        streaming: block.streaming,
      });
      return;
    }
    if (block.kind === "text") {
      blocks.push({
        kind: "text",
        id: `${turn.turnId}:text:${block.step}:${index}`,
        text: block.text,
        streaming: block.streaming,
      });
      return;
    }
    blocks.push({
      kind: "tools",
      id: `${turn.turnId}:tools:${block.step}:${index}`,
      tools: block.tools.map((tool) => ({
        id: tool.callId,
        name: tool.name,
        status: toolStatus(tool),
        args: tool.args,
        code: tool.code,
        preview: tool.preview,
        output: tool.output,
      })),
    });
  });
  return {
    kind: "assistant",
    id: turn.turnId,
    createdAt: turn.startedAt,
    endedAt: turn.endedAt ?? null,
    status: turn.status,
    revision: turn.revision ?? 0,
    blocks,
    blocked: turn.blocked,
    endReason: turn.end?.reason ?? null,
    endCode: turn.end?.code ?? null,
    endMessage: turn.end?.message ?? null,
    endText: turn.end?.text ?? "",
  };
}
