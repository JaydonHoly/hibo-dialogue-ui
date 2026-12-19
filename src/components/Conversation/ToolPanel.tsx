import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
  type ToolPart,
} from "@/components/ai-elements/tool";
import type { ToolEntry } from "../../core/transcript.ts";
import { ShellTool, isShellTool } from "./ShellTool.tsx";

function toToolPart(tool: ToolEntry): ToolPart {
  const state =
    tool.state === "running"
      ? "input-available"
      : tool.state === "ok"
        ? "output-available"
        : "output-error";
  return {
    type: "dynamic-tool",
    toolName: tool.name,
    state,
    input: tool.args ?? {},
    ...(tool.state === "ok" ? { output: tool.preview ?? "" } : {}),
    ...(tool.state === "fail" ? { errorText: tool.code ?? tool.preview ?? "失败" } : {}),
  };
}

function GenericTool({ tool }: { tool: ToolEntry }) {
  const part = toToolPart(tool);
  return (
    <Tool>
      <ToolHeader state={part.state} title={tool.name} toolName={tool.name} type="dynamic-tool" />
      <ToolContent>
        <ToolInput input={part.input} />
        <ToolOutput
          errorText={"errorText" in part ? part.errorText : undefined}
          output={"output" in part ? part.output : undefined}
        />
      </ToolContent>
    </Tool>
  );
}

export function ToolPanel({ tools }: { tools: ToolEntry[] }) {
  return (
    <div className="space-y-1.5">
      {tools.map((tool) =>
        isShellTool(tool) ? (
          <ShellTool key={tool.callId} tool={tool} />
        ) : (
          <GenericTool key={tool.callId} tool={tool} />
        ),
      )}
    </div>
  );
}
