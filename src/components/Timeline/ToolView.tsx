import { ShellTool, isShellTool } from "@/components/tools/ShellTool";
import { ToolCall } from "@/components/tools/ToolCall";
import { cn } from "@/lib/utils";
import type { ToolEntry } from "../../core/transcript.ts";
import type { TimelineTool } from "../../core/timeline.ts";
import type { TimelineRenderContext } from "./context.tsx";

export function toLegacyTool(tool: TimelineTool): ToolEntry {
  return {
    callId: tool.id,
    name: tool.name,
    args: tool.args,
    step: 0,
    state:
      tool.status === "running"
        ? "running"
        : tool.status === "ok"
          ? "ok"
          : "fail",
    ok: tool.status === "ok" ? true : tool.status === "error" ? false : null,
    code: tool.code ?? null,
    preview: tool.preview ?? null,
    output: tool.output ?? "",
  };
}

export function ToolView({
  tool,
  context,
  plain = true,
}: {
  tool: TimelineTool;
  context: TimelineRenderContext;
  plain?: boolean;
}) {
  const { config } = context;
  const renderer = config.toolRenderers[tool.name] ?? config.renderTool;
  if (renderer) return <>{renderer(tool, context)}</>;
  if (config.components.Tool) {
    const CustomTool = config.components.Tool;
    return <CustomTool tool={tool} context={context} />;
  }
  const legacy = toLegacyTool(tool);
  return (
    <div className={cn(config.classNames.tool)}>
      {isShellTool(legacy) ? (
        <ShellTool tool={legacy} plain={plain} />
      ) : (
        <ToolCall tool={legacy} plain={plain} />
      )}
    </div>
  );
}
