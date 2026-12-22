import "streamdown/styles.css";
import "./styles/index.css";

export { Composer } from "./components/Composer/Composer.tsx";
export { EmptyState } from "./components/Conversation/EmptyState.tsx";
export { Markdown } from "./components/Conversation/Markdown.tsx";
export type { MarkdownProps } from "./components/Conversation/Markdown.tsx";
export { Timeline } from "./components/Timeline/Timeline.tsx";
export { TimelineChat } from "./components/Timeline/TimelineChat.tsx";
export { DeliverablesBlock } from "./components/Timeline/DeliverablesBlock.tsx";
export { DeliverableBrowser } from "./components/Timeline/DeliverableBrowser.tsx";
export {
  formatToolActivity,
  getLatestTimelineActivity,
  latestTextLine,
} from "./components/Timeline/activity.ts";
export type {
  TimelineLatestActivity,
  TimelineToolActivityFormatter,
} from "./components/Timeline/activity.ts";
export { resolveProcessPolicy } from "./core/process-display.ts";
export type {
  TimelineProcessDisplayMode,
  TimelineProcessPolicy,
  TimelineStepGrouping,
} from "./core/process-display.ts";
export {
  TimelineProvider,
  useTimelineConfig,
  useTimelineFileBrowser,
  useTimelineLabels,
} from "./components/Timeline/context.tsx";
export {
  useTimelineEntry,
  useTimelineModel,
  useTimelineStore,
} from "./components/Timeline/use-timeline.ts";

export {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "./components/base/message.tsx";
export {
  AttachmentDraftList,
} from "./components/base/attachment-draft-list.tsx";
export { CodeBlock } from "./components/base/code-block.tsx";
export { HtmlPreview } from "./components/base/html-preview.tsx";
export { ImageLightbox } from "./components/base/image-lightbox.tsx";
export { Shimmer } from "./components/base/shimmer.tsx";
export type {
  AttachmentDraftItem,
  AttachmentDraftListProps,
} from "./components/base/attachment-draft-list.tsx";
export type { HtmlPreviewProps } from "./components/base/html-preview.tsx";

export { createTimelineModel } from "./core/timeline.ts";
export { createTimelineStore } from "./core/timeline-store.ts";
export { resolveTimelineLabels, defaultTimelineLabels } from "./core/labels.ts";

export type { TimelineAdapter } from "./core/timeline-adapter.ts";
export type {
  TimelineAssistantEntry,
  TimelineAttachment,
  TimelineArtifact,
  TimelineBlock,
  TimelineBlockedInfo,
  TimelineCustomBlock,
  TimelineDeliverablesBlock,
  TimelineDeliverable,
  TimelineEntry,
  TimelineModel,
  TimelineSystemEntry,
  TimelineTextBlock,
  TimelineThinkingBlock,
  TimelineTool,
  TimelineToolsBlock,
  TimelineUserEntry,
} from "./core/timeline.ts";
export type {
  TimelineSnapshot,
  TimelineStore,
  TimelineStoreOptions,
} from "./core/timeline-store.ts";
export type {
  TimelineLabels,
  TimelineLocale,
} from "./core/labels.ts";
export type {
  TimelineBlockProps,
  TimelineClassNames,
  TimelineComponentProps,
  TimelineComponents,
  TimelineConfig,
  TimelineConfigProps,
  TimelineProcessBlock,
  TimelineRenderContext,
  TimelineSlots,
  TimelineTheme,
  TimelineToolRenderer,
  TimelineFileBrowserConfig,
  TimelineFileBrowserController,
  TimelineFileBrowserLinkOptions,
  TimelineFileBrowserResolvedLink,
  TimelineDeliverableAction,
} from "./components/Timeline/context.tsx";
export type {
  DeliverableBrowserPreviewProps,
  DeliverableBrowserProps,
  DeliverableBrowserTab,
} from "./components/Timeline/DeliverableBrowser.tsx";
export type {
  TimelineChatProps,
} from "./components/Timeline/TimelineChat.tsx";
export type { TimelineProps } from "./components/Timeline/Timeline.tsx";
export type {
  ComposerActionResult,
  ComposerAttachment,
  ComposerContextSelection,
  ComposerMenuGroup,
  ComposerMenuItem,
  ComposerMenuSource,
  ComposerModelOption,
  ComposerProps,
  ComposerSelectedContext,
  ComposerSendPayload,
  ComposerThinkingOption,
} from "./components/Composer/Composer.tsx";
export type { MessageRole } from "./components/base/message.tsx";
