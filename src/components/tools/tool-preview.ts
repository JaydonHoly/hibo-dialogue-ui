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

function extractJsonString(
  raw: string,
  key: string,
): { value: string; complete: boolean } | undefined {
  const marker = new RegExp(`"${key}"\\s*:\\s*"`).exec(raw);
  if (!marker) return undefined;
  let index = marker.index + marker[0].length;
  let value = "";
  while (index < raw.length) {
    const char = raw[index];
    if (char === '"') {
      return { value, complete: true };
    }
    if (char === "\\") {
      const next = raw[index + 1];
      if (next === undefined) break;
      switch (next) {
        case "n":
          value += "\n";
          index += 2;
          break;
        case "r":
          value += "\r";
          index += 2;
          break;
        case "t":
          value += "\t";
          index += 2;
          break;
        case '"':
          value += '"';
          index += 2;
          break;
        case "\\":
          value += "\\";
          index += 2;
          break;
        case "/":
          value += "/";
          index += 2;
          break;
        case "b":
          value += "\b";
          index += 2;
          break;
        case "f":
          value += "\f";
          index += 2;
          break;
        case "u": {
          const hex = raw.slice(index + 2, index + 6);
          if (/^[0-9a-fA-F]{4}$/.test(hex)) {
            value += String.fromCharCode(parseInt(hex, 16));
            index += 6;
          } else {
            index = raw.length;
          }
          break;
        }
        default:
          value += next;
          index += 2;
      }
      continue;
    }
    value += char;
    index += 1;
  }
  return { value, complete: false };
}

function extractJsonNumber(raw: string, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const match = new RegExp(`"${key}"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`).exec(raw);
    if (match?.[1]) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return undefined;
}

function extractJsonBoolean(
  raw: string,
  key: string,
): boolean | undefined {
  const match = new RegExp(`"${key}"\\s*:\\s*(true|false)`).exec(raw);
  if (!match) return undefined;
  return match[1] === "true";
}

function parsePartialRunEnvelope(preview: string): ParsedToolPreview | null {
  const looksLikeEnvelope =
    /^\s*\{/.test(preview) &&
    /"output"\s*:/.test(preview) &&
    /"(?:exit_code|exitCode|duration_ms|durationMs|status)"/.test(preview);
  if (!looksLikeEnvelope) return null;
  const previewField = extractJsonString(preview, "preview");
  const pathField = extractJsonString(preview, "path");
  const statusField = extractJsonString(preview, "status");
  const meta: ToolPreviewMeta = {
    exitCode: extractJsonNumber(preview, "exit_code", "exitCode"),
    durationMs: extractJsonNumber(preview, "duration_ms", "durationMs"),
    status: statusField?.value,
    truncated:
      extractJsonBoolean(preview, "truncated") ??
      (previewField ? !previewField.complete : undefined),
    bytes: extractJsonNumber(preview, "bytes"),
    path: pathField?.value,
  };
  const text = normalizeText(previewField?.value ?? "");
  return { kind: "shell", text, meta };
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
    const partial = parsePartialRunEnvelope(preview);
    if (partial) return partial;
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
