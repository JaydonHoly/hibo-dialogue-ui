import type { ToolEntry } from "../../core/transcript.ts";
import { ShellTool, isShellTool } from "./ShellTool.tsx";
import { ToolCall } from "./ToolCall.tsx";

export function ToolPanel({
  tools,
  variant = "card",
}: {
  tools: ToolEntry[];
  variant?: "card" | "plain";
}) {
  const plain = variant === "plain";
  return (
    <div className={plain ? "space-y-1" : "space-y-1.5"}>
      {tools.map((tool) =>
        isShellTool(tool) ? (
          <ShellTool key={tool.callId} plain={plain} tool={tool} />
        ) : (
          <ToolCall key={tool.callId} plain={plain} tool={tool} />
        ),
      )}
    </div>
  );
}
