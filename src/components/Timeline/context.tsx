import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import {
  resolveTimelineLabels,
  type TimelineLabels,
  type TimelineLocale,
} from "../../core/labels.ts";
import type {
  TimelineAssistantEntry,
  TimelineBlock,
  TimelineDeliverablesBlock,
  TimelineEntry,
  TimelineTextBlock,
  TimelineThinkingBlock,
  TimelineTool,
  TimelineToolsBlock,
  TimelineUserEntry,
  TimelineSystemEntry,
} from "../../core/timeline.ts";

export interface TimelineRenderContext {
  entry: TimelineEntry;
  labels: TimelineLabels;
  config: TimelineConfig;
}

export type TimelineProcessBlock = TimelineThinkingBlock | TimelineToolsBlock;

export type TimelineToolRenderer = (
  tool: TimelineTool,
  context: TimelineRenderContext,
) => ReactNode;

export interface TimelineComponentProps<T> {
  entry: T;
  context: TimelineRenderContext;
}

export interface TimelineBlockProps<T> {
  block: T;
  context: TimelineRenderContext;
}

export interface TimelineComponents {
  UserEntry?: ComponentType<TimelineComponentProps<TimelineUserEntry>>;
  AssistantEntry?: ComponentType<TimelineComponentProps<TimelineAssistantEntry>>;
  SystemEntry?: ComponentType<TimelineComponentProps<TimelineSystemEntry>>;
  Text?: ComponentType<TimelineBlockProps<TimelineTextBlock>>;
  Thinking?: ComponentType<TimelineBlockProps<TimelineThinkingBlock>>;
  Tools?: ComponentType<TimelineBlockProps<TimelineToolsBlock>>;
  Process?: ComponentType<{
    blocks: TimelineProcessBlock[];
    context: TimelineRenderContext;
  }>;
  Deliverables?: ComponentType<TimelineBlockProps<TimelineDeliverablesBlock>>;
  Tool?: ComponentType<{
    tool: TimelineTool;
    context: TimelineRenderContext;
  }>;
}

export interface TimelineClassNames {
  list?: string;
  entry?: string;
  userEntry?: string;
  assistantEntry?: string;
  systemEntry?: string;
  process?: string;
  processHeader?: string;
  processContent?: string;
  thinking?: string;
  text?: string;
  tool?: string;
  deliverables?: string;
  loading?: string;
  empty?: string;
}

export interface TimelineSlots {
  header?: ReactNode;
  footer?: ReactNode;
  composer?: ReactNode;
  empty?: ReactNode;
  loading?: ReactNode;
  loadingOlder?: ReactNode;
  banner?: ReactNode;
  assistantActions?: (entry: TimelineAssistantEntry) => ReactNode;
  userActions?: (entry: TimelineUserEntry) => ReactNode;
}

export interface TimelineTheme {
  theme?: "light" | "dark" | "auto";
}

export interface TimelineConfig {
  locale: TimelineLocale;
  labels: TimelineLabels;
  theme: "light" | "dark" | "auto";
  components: TimelineComponents;
  toolRenderers: Record<string, TimelineToolRenderer>;
  renderTool?: TimelineToolRenderer;
  renderBlock?: (
    block: TimelineBlock,
    context: TimelineRenderContext,
  ) => ReactNode | undefined;
  renderEntry?: (
    entry: TimelineEntry,
    context: TimelineRenderContext,
  ) => ReactNode | undefined;
  classNames: TimelineClassNames;
  slots: TimelineSlots;
  loadAttachment?: (artifact: string) => Promise<Blob>;
  onOpenAttachment?: (artifact: string) => void;
  onRemoveAttachment?: (id: string) => void;
  onOpenDeliverable?: (item: import("../../core/timeline.ts").TimelineDeliverable) => void;
}

export interface TimelineConfigProps
  extends TimelineTheme,
    Partial<Omit<TimelineConfig, "labels" | "locale">> {
  locale?: TimelineLocale;
  labels?: Partial<TimelineLabels>;
  children: ReactNode;
}

const defaultConfig: TimelineConfig = {
  locale: "zh-CN",
  labels: resolveTimelineLabels("zh-CN"),
  theme: "light",
  components: {},
  toolRenderers: {},
  classNames: {},
  slots: {},
};

export const TimelineConfigContext = createContext<TimelineConfig | null>(null);

export function useResolvedTheme(theme: "light" | "dark" | "auto"): "light" | "dark" {
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    if (theme !== "auto" || typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);
  if (theme === "dark") return "dark";
  if (theme === "auto") return systemDark ? "dark" : "light";
  return "light";
}

export function TimelineProvider({
  locale = "zh-CN",
  labels,
  theme = "light",
  components,
  toolRenderers,
  renderTool,
  renderBlock,
  renderEntry,
  classNames,
  slots,
  loadAttachment,
  onOpenAttachment,
  onRemoveAttachment,
  onOpenDeliverable,
  children,
}: TimelineConfigProps) {
  const parent = useContext(TimelineConfigContext);
  const resolvedLabels = useMemo(
    () => resolveTimelineLabels(locale, labels),
    [locale, labels],
  );
  const resolvedTheme = useResolvedTheme(theme);
  const config = useMemo<TimelineConfig>(
    () => ({
      locale,
      labels: resolvedLabels,
      theme,
      components: { ...parent?.components, ...components },
      toolRenderers: { ...parent?.toolRenderers, ...toolRenderers },
      renderTool: renderTool ?? parent?.renderTool,
      renderBlock: renderBlock ?? parent?.renderBlock,
      renderEntry: renderEntry ?? parent?.renderEntry,
      classNames: { ...parent?.classNames, ...classNames },
      slots: { ...parent?.slots, ...slots },
      loadAttachment:
        loadAttachment ??
        parent?.loadAttachment ??
        (async () => new Blob()),
      onOpenAttachment: onOpenAttachment ?? parent?.onOpenAttachment,
      onRemoveAttachment: onRemoveAttachment ?? parent?.onRemoveAttachment,
      onOpenDeliverable: onOpenDeliverable ?? parent?.onOpenDeliverable,
    }),
    [
      locale,
      resolvedLabels,
      theme,
      parent,
      components,
      toolRenderers,
      renderTool,
      renderBlock,
      renderEntry,
      classNames,
      slots,
      loadAttachment,
      onOpenAttachment,
      onRemoveAttachment,
      onOpenDeliverable,
    ],
  );
  return (
    <TimelineConfigContext.Provider value={config}>
      <div
        className={cn(
          "hibo-timeline-theme contents",
          resolvedTheme === "dark" && "dark",
        )}
        data-timeline-theme={resolvedTheme}
      >
        {children}
      </div>
    </TimelineConfigContext.Provider>
  );
}

export function useTimelineConfig(): TimelineConfig {
  return useContext(TimelineConfigContext) ?? defaultConfig;
}

export function useTimelineLabels(): TimelineLabels {
  return useTimelineConfig().labels;
}

export interface TimelineRenderOptions {
  config?: TimelineConfig;
  labels?: TimelineLabels;
}

export function withTimelineContext(
  config: TimelineConfig | undefined,
  labels: TimelineLabels | undefined,
  entry: TimelineEntry,
): TimelineRenderContext {
  return {
    entry,
    labels: labels ?? config?.labels ?? defaultConfig.labels,
    config: config ?? defaultConfig,
  };
}
