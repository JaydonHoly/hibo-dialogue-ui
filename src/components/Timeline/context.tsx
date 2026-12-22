import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  TimelineDeliverable,
  TimelineDeliverablesBlock,
  TimelineEntry,
  TimelineTextBlock,
  TimelineThinkingBlock,
  TimelineTool,
  TimelineToolsBlock,
  TimelineUserEntry,
  TimelineSystemEntry,
} from "../../core/timeline.ts";
import {
  DeliverableBrowser,
  type DeliverableBrowserPreviewProps,
  type DeliverableBrowserProps,
  type DeliverableBrowserTab,
} from "./DeliverableBrowser.tsx";
import type { TimelineToolActivityFormatter } from "./activity.ts";
import type { TimelineProcessDisplayMode } from "../../core/process-display.ts";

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
  FileBrowser?: ComponentType<DeliverableBrowserProps>;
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

export interface TimelineFileBrowserResolvedLink {
  url: string;
  title?: string;
  path?: string;
}

export interface TimelineFileBrowserLinkOptions {
  entry?: TimelineEntry;
  newTab?: boolean;
  shiftKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
}

export interface TimelineFileBrowserConfig {
  enabled?: boolean;
  /** Extra URL schemes intercepted as file links (defaults to ["preview"]). */
  linkSchemes?: string[];
  renderPreview?: (props: DeliverableBrowserPreviewProps) => ReactNode;
  resolveUrl?: (
    file: TimelineDeliverable,
  ) => Promise<string> | string;
  resolveLink?: (
    href: string,
    context: { entry?: TimelineEntry },
  ) =>
    | Promise<TimelineFileBrowserResolvedLink | null>
    | TimelineFileBrowserResolvedLink
    | null;
  onOpenExternal?: (url: string) => void;
  onUnresolvedLink?: (href: string) => void;
  sandbox?: string;
}

export interface TimelineDeliverableAction {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: (item: TimelineDeliverable) => void | Promise<void>;
}

export interface TimelineFileBrowserController {
  enabled: boolean;
  open: boolean;
  openDeliverable: (
    file: TimelineDeliverable,
    context?: { entry?: TimelineEntry },
  ) => Promise<boolean>;
  handleLinkClick: (
    href: string,
    options?: TimelineFileBrowserLinkOptions,
  ) => boolean;
  openHref: (
    href: string,
    options?: TimelineFileBrowserLinkOptions,
  ) => Promise<boolean>;
  close: () => void;
}

const disabledFileBrowser: TimelineFileBrowserController = {
  enabled: false,
  open: false,
  openDeliverable: async () => false,
  handleLinkClick: () => false,
  openHref: async () => false,
  close: () => {},
};

const TimelineFileBrowserContext =
  createContext<TimelineFileBrowserController>(disabledFileBrowser);

function normalizeBrowserKey(value: string): string {
  let normalized = value.trim();
  try {
    normalized = decodeURIComponent(normalized);
  } catch {
    // Keep the raw link when it is not valid URI encoding.
  }
  normalized = normalized.replace(/\\/g, "/");
  normalized = normalized.replace(/^preview:\/\//i, "");
  normalized = normalized.replace(/^file:\/\//i, "");
  normalized = normalized.replace(/^\.\//, "");
  normalized = normalized.replace(/#.*$/, "");
  return normalized;
}

function browserTitleFromHref(href: string): string {
  const normalized = normalizeBrowserKey(href);
  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? normalized;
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
  toolActivityFormatter?: TimelineToolActivityFormatter;
  processDisplay: TimelineProcessDisplayMode;
  classNames: TimelineClassNames;
  slots: TimelineSlots;
  loadAttachment?: (artifact: string) => Promise<Blob>;
  onOpenAttachment?: (artifact: string) => void;
  onRemoveAttachment?: (id: string) => void;
  onOpenDeliverable?: (item: TimelineDeliverable) => void;
  onOpenDeliverableExternal?: (item: TimelineDeliverable) => void | Promise<void>;
  onDownloadDeliverable?: (item: TimelineDeliverable) => void | Promise<void>;
  resolveDeliverableAppIcon?: (
    item: TimelineDeliverable,
  ) => Promise<string | null> | string | null;
  deliverableActions?: TimelineDeliverableAction[];
  fileBrowser?: TimelineFileBrowserConfig;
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
  processDisplay: "detailed",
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
  toolActivityFormatter,
  processDisplay,
  classNames,
  slots,
  loadAttachment,
  onOpenAttachment,
  onRemoveAttachment,
  onOpenDeliverable,
  onOpenDeliverableExternal,
  onDownloadDeliverable,
  resolveDeliverableAppIcon,
  deliverableActions,
  fileBrowser,
  children,
}: TimelineConfigProps) {
  const parent = useContext(TimelineConfigContext);
  const resolvedLabels = useMemo(
    () => resolveTimelineLabels(locale, labels),
    [locale, labels],
  );
  const resolvedTheme = useResolvedTheme(theme);
  const resolvedFileBrowser = fileBrowser ?? parent?.fileBrowser;
  const browserEnabled = Boolean(
    resolvedFileBrowser && resolvedFileBrowser.enabled !== false,
  );
  const [browserTabs, setBrowserTabs] = useState<DeliverableBrowserTab[]>([]);
  const [browserActiveId, setBrowserActiveId] = useState<string | null>(null);
  const [browserOpen, setBrowserOpen] = useState(false);
  const browserSeq = useRef(0);

  function activateBrowserTab(id: string) {
    setBrowserActiveId(id);
    setBrowserOpen(true);
  }

  function findBrowserTab(href: string): DeliverableBrowserTab | undefined {
    const key = normalizeBrowserKey(href);
    return browserTabs.find((tab) => {
      if (tab.url === href) return true;
      if (normalizeBrowserKey(tab.url) === key) return true;
      if (tab.path && normalizeBrowserKey(tab.path) === key) return true;
      return false;
    });
  }

  function openBrowserTarget(
    target: { url: string; title: string; path?: string },
    newTab = false,
  ): boolean {
    if (!browserEnabled) return false;
    const key = normalizeBrowserKey(target.path ?? target.url);
    if (!newTab) {
      const existing = browserTabs.find((tab) => {
        if (tab.url === target.url) return true;
        if (tab.path && normalizeBrowserKey(tab.path) === key) return true;
        return normalizeBrowserKey(tab.url) === key;
      });
      if (existing) {
        activateBrowserTab(existing.id);
        return true;
      }
    }
    const tab: DeliverableBrowserTab = {
      id: `file-tab-${browserSeq.current + 1}`,
      title: target.title,
      url: target.url,
      path: target.path,
    };
    browserSeq.current += 1;
    setBrowserTabs([...browserTabs, tab]);
    activateBrowserTab(tab.id);
    return true;
  }

  function openExternalUrl(url: string) {
    if (resolvedFileBrowser?.onOpenExternal) {
      resolvedFileBrowser.onOpenExternal(url);
      return;
    }
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  async function openBrowserDeliverable(
    file: TimelineDeliverable,
  ): Promise<boolean> {
    if (!browserEnabled) return false;
    let url = file.previewUrl?.trim();
    if (!url && resolvedFileBrowser?.resolveUrl) {
      try {
        const resolved = await resolvedFileBrowser.resolveUrl(file);
        if (typeof resolved === "string") url = resolved.trim();
      } catch {
        url = undefined;
      }
    }
    if (!url) return false;
    return openBrowserTarget({
      url,
      title: file.previewTitle ?? file.name,
      path: file.path ?? file.name,
    });
  }

  async function openBrowserHref(
    href: string,
    options: TimelineFileBrowserLinkOptions = {},
  ): Promise<boolean> {
    if (!browserEnabled) return false;
    const newTab = Boolean(options.newTab || options.metaKey || options.ctrlKey);
    if (!newTab) {
      const existing = findBrowserTab(href);
      if (existing) {
        activateBrowserTab(existing.id);
        return true;
      }
    }
    let resolved: TimelineFileBrowserResolvedLink | null = null;
    if (resolvedFileBrowser?.resolveLink) {
      try {
        resolved = await resolvedFileBrowser.resolveLink(href, {
          entry: options.entry,
        });
      } catch {
        resolved = null;
      }
    }
    if (!resolved?.url) {
      resolvedFileBrowser?.onUnresolvedLink?.(href);
      return false;
    }
    if (options.shiftKey) {
      openExternalUrl(resolved.url);
      return true;
    }
    return openBrowserTarget(
      {
        url: resolved.url,
        title: resolved.title ?? browserTitleFromHref(href),
        path: resolved.path ?? browserTitleFromHref(href),
      },
      newTab,
    );
  }

  function handleBrowserLinkClick(
    href: string,
    options: TimelineFileBrowserLinkOptions = {},
  ): boolean {
    if (!browserEnabled) return false;
    const trimmed = href.trim();
    if (!trimmed || trimmed.startsWith("#")) return false;
    if (/^(mailto:|tel:|javascript:|data:)/i.test(trimmed)) return false;
    const external = /^https?:\/\//i.test(trimmed);
    if (external) {
      const existing = findBrowserTab(trimmed);
      if (existing) {
        activateBrowserTab(existing.id);
        return true;
      }
      return false;
    }
    const newTab = Boolean(options.newTab || options.metaKey || options.ctrlKey);
    if (!newTab) {
      const existing = findBrowserTab(trimmed);
      if (existing) {
        activateBrowserTab(existing.id);
        return true;
      }
    }
    void openBrowserHref(trimmed, options);
    return true;
  }

  function closeBrowserTab(id: string) {
    const index = browserTabs.findIndex((tab) => tab.id === id);
    if (index < 0) return;
    const remaining = browserTabs.filter((tab) => tab.id !== id);
    if (remaining.length === 0) {
      setBrowserTabs([]);
      setBrowserActiveId(null);
      setBrowserOpen(false);
      return;
    }
    setBrowserTabs(remaining);
    if (browserActiveId === id) {
      const fallback = remaining[Math.min(index, remaining.length - 1)] ?? remaining[0];
      setBrowserActiveId(fallback?.id ?? null);
    }
  }

  function closeBrowser() {
    setBrowserTabs([]);
    setBrowserActiveId(null);
    setBrowserOpen(false);
  }

  const fileBrowserController: TimelineFileBrowserController = {
    enabled: browserEnabled,
    open: browserOpen && browserTabs.length > 0,
    openDeliverable: openBrowserDeliverable,
    handleLinkClick: handleBrowserLinkClick,
    openHref: openBrowserHref,
    close: closeBrowser,
  };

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
      toolActivityFormatter:
        toolActivityFormatter ?? parent?.toolActivityFormatter,
      processDisplay:
        processDisplay ?? parent?.processDisplay ?? "detailed",
      classNames: { ...parent?.classNames, ...classNames },
      slots: { ...parent?.slots, ...slots },
      loadAttachment:
        loadAttachment ??
        parent?.loadAttachment ??
        (async () => new Blob()),
      onOpenAttachment: onOpenAttachment ?? parent?.onOpenAttachment,
      onRemoveAttachment: onRemoveAttachment ?? parent?.onRemoveAttachment,
      onOpenDeliverable: onOpenDeliverable ?? parent?.onOpenDeliverable,
      onOpenDeliverableExternal:
        onOpenDeliverableExternal ?? parent?.onOpenDeliverableExternal,
      onDownloadDeliverable:
        onDownloadDeliverable ?? parent?.onDownloadDeliverable,
      resolveDeliverableAppIcon:
        resolveDeliverableAppIcon ?? parent?.resolveDeliverableAppIcon,
      deliverableActions: deliverableActions ?? parent?.deliverableActions,
      fileBrowser: resolvedFileBrowser,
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
      toolActivityFormatter,
      classNames,
      slots,
      loadAttachment,
      onOpenAttachment,
      onRemoveAttachment,
      onOpenDeliverable,
      onOpenDeliverableExternal,
      onDownloadDeliverable,
      resolveDeliverableAppIcon,
      deliverableActions,
      resolvedFileBrowser,
    ],
  );
  const browserVisible =
    browserEnabled && browserOpen && browserTabs.length > 0;
  return (
    <TimelineConfigContext.Provider value={config}>
      <TimelineFileBrowserContext.Provider value={fileBrowserController}>
        <div
          className={cn(
            "hibo-timeline-theme",
            browserVisible ? "hibo-timeline-split-root" : "contents",
            resolvedTheme === "dark" && "dark",
          )}
          data-timeline-theme={resolvedTheme}
          data-file-browser-open={browserVisible ? "true" : undefined}
        >
          <div
            className={cn(
              browserVisible ? "hibo-timeline-split-content" : "contents",
            )}
          >
            {children}
          </div>
          {browserVisible ? (
            <div
              className="hibo-file-browser-pane"
              data-file-browser-pane="true"
            >
              {(() => {
                const FileBrowserComponent =
                  config.components.FileBrowser ?? DeliverableBrowser;
                return (
                  <FileBrowserComponent
                    open={browserVisible}
                    tabs={browserTabs}
                    activeTabId={browserActiveId}
                    labels={resolvedLabels}
                    sandbox={resolvedFileBrowser?.sandbox}
                    renderPreview={resolvedFileBrowser?.renderPreview}
                    onTabChange={(id) => {
                      setBrowserActiveId(id);
                    }}
                    onCloseTab={closeBrowserTab}
                    onClose={closeBrowser}
                    onOpenExternal={(tab) => openExternalUrl(tab.url)}
                  />
                );
              })()}
            </div>
          ) : null}
        </div>
      </TimelineFileBrowserContext.Provider>
    </TimelineConfigContext.Provider>
  );
}

export function useTimelineConfig(): TimelineConfig {
  return useContext(TimelineConfigContext) ?? defaultConfig;
}

export function useTimelineLabels(): TimelineLabels {
  return useTimelineConfig().labels;
}

export function useTimelineFileBrowser(): TimelineFileBrowserController {
  return useContext(TimelineFileBrowserContext);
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
