import type { ToolEntry } from "../../core/transcript.ts";
import { ShellTool, isShellTool } from "./ShellTool.tsx";
import { ToolCall } from "./ToolCall.tsx";

export function ToolPanel({ tools }: { tools: ToolEntry[] }) {
  return (
    <div className="space-y-1.5">
      {tools.map((tool) =>
        isShellTool(tool) ? (
          <ShellTool key={tool.callId} tool={tool} />
        ) : (
          <ToolCall key={tool.callId} tool={tool} />
        ),
      )}
    </div>
  );
}
