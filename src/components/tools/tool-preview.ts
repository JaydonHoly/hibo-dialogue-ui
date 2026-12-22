export interface ToolPreviewMeta {
  exitCode?: number;
  durationMs?: number;
  status?: string;
  truncated?: boolean;
  bytes?: number;
  path?: string;
}

export interface ParsedToolPreview {
  kind: "shell" | "text" | "value" | "empty";
  text: string;
  value?: unknown;
  meta: ToolPreviewMeta;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeText(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trimEnd();
}

function numberOf(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function parseToolPreview(
  preview: string | null | undefined,
): ParsedToolPreview {
  if (!preview || !preview.trim()) {
    return { kind: "empty", text: "", meta: {} };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(preview);
  } catch {
    return { kind: "text", text: normalizeText(preview), meta: {} };
  }
  if (typeof parsed === "string") {
    return { kind: "text", text: normalizeText(parsed), meta: {} };
  }
  if (!isRecord(parsed)) {
    return { kind: "value", text: "", value: parsed, meta: {} };
  }
  const output = parsed.output;
  const looksLikeRunResult =
    output !== undefined &&
    (parsed.exit_code !== undefined ||
      parsed.duration_ms !== undefined ||
      parsed.status !== undefined);
  if (looksLikeRunResult) {
    const meta: ToolPreviewMeta = {
      exitCode: numberOf(parsed.exit_code),
      durationMs: numberOf(parsed.duration_ms),
      status: typeof parsed.status === "string" ? parsed.status : undefined,
      truncated: isRecord(output)
        ? typeof output.truncated === "boolean"
          ? output.truncated
          : undefined
        : undefined,
      bytes: isRecord(output) ? numberOf(output.bytes) : undefined,
      path: isRecord(output) && typeof output.path === "string"
        ? output.path
        : undefined,
    };
    let text = "";
    if (typeof output === "string") {
      text = output;
    } else if (isRecord(output)) {
      for (const key of ["preview", "text", "output", "stdout", "stderr"]) {
        if (typeof output[key] === "string" && output[key].trim()) {
          text = output[key] as string;
          break;
        }
      }
    }
    return { kind: "shell", text: normalizeText(text), meta };
  }
  if (typeof parsed.preview === "string") {
    return {
      kind: "text",
      text: normalizeText(parsed.preview),
      meta: {
        bytes: numberOf(parsed.bytes),
        path: typeof parsed.path === "string" ? parsed.path : undefined,
        truncated: typeof parsed.truncated === "boolean"
          ? parsed.truncated
          : undefined,
      },
    };
  }
  return {
    kind: "value",
    text: "",
    value: parsed,
    meta: {
      bytes: numberOf(parsed.bytes),
      path: typeof parsed.path === "string" ? parsed.path : undefined,
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
