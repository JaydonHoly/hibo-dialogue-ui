export type TimelineLocale = "zh-CN" | "en";

export interface TimelineLabels {
  processTitle: string;
  processSummary: (thinkingCount: number, toolCount: number) => string;
  thinking: string;
  thinkingInProgress: string;
  thinkingProcess: string;
  thinkingDone: string;
  executing: string;
  executingTool: (name: string) => string;
  completed: string;
  completedWithFailures: (code?: string | null) => string;
  failed: (code?: string | null) => string;
  blocked: string;
  blockedWithCode: (code?: string | null) => string;
  canceled: string;
  failureDetail: (detail: string) => string;
  copy: string;
  copied: string;
  copyReply: string;
  copyMessage: string;
  runningElapsed: string;
  emptyTitle: string;
  emptyDescription: string;
  loading: string;
  loadingOlder: string;
  retry: string;
  cancel: string;
  deliverables: string;
  deliverablesCount: (count: number) => string;
  createdFile: string;
  modifiedFile: string;
  openDeliverable: (name: string) => string;
  noDeliverables: string;
  runningTool: (name: string) => string;
  unnamedSession: string;
  configureModel: string;
  model: string;
  thinkingDepth: string;
  send: string;
  stop: string;
  addAttachment: string;
  uploadFailed: string;
  noMatches: string;
  modelSettings: string;
  chooseModel: string;
  back: string;
  refreshModels: string;
  chooseContext: string;
  chooseTool: string;
  close: string;
  searching: string;
  placeholder: string;
  blockedPlaceholder: string;
  hostUnavailable: string;
  removeAttachment: (name: string) => string;
  openAttachment: (name: string) => string;
  viewImage: (name: string) => string;
  expandAll: string;
  collapse: string;
  toolRunning: string;
  toolDone: string;
  toolFailed: string;
  noOutput: string;
  browserTitle: string;
  browserTabs: string;
  browserBack: string;
  browserForward: string;
  browserReload: string;
  browserOpenExternal: string;
  browserClose: string;
  browserCloseTab: (name: string) => string;
  browserLoading: string;
  browserLoadFailed: string;
  browserRetry: string;
  browserAddress: string;
  openDetailView: string;
  closeDetailView: string;
  openWithDefaultApp: string;
  openDeliverableWithDefaultApp: (name: string) => string;
  moreDeliverableActions: (name: string) => string;
  download: string;
  downloadDeliverable: (name: string) => string;
  activitySeparator: string;
  activityAnalyzing: string;
  activityAnalyzed: string;
  activityReading: string;
  activityRead: string;
  activityWriting: string;
  activityWritten: string;
  activityEditing: string;
  activityEdited: string;
  activityDeleting: string;
  activityDeleted: string;
  activityCommandRunning: string;
  activityCommandDone: string;
  activitySearching: string;
  activitySearchDone: string;
  activityWebRunning: string;
  activityWebDone: string;
  activitySkillLoading: string;
  activitySkillLoaded: string;
  activityToolRunning: string;
  activityToolDone: string;
  activityGenerating: string;
  activityGenerated: string;
  activityFailed: string;
  historyThinking: string;
  historyThinkingRunning: string;
  toolExitCode: (code: number) => string;
  toolDuration: (ms: number) => string;
  toolTruncated: string;
  reasoningTitle: string;
  processSeparator: string;
  processSharedPrefix: string;
  processJoinTwo: (first: string, second: string) => string;
  processComma: string;
  processMore: (title: string) => string;
  activityWebFetching: string;
  activityWebFetchDone: string;
  activityQuestionsWaiting: string;
  activityQuestionsDone: string;
  activitySubagentsRunning: string;
  activitySubagentsDone: string;
  activityPlanRunning: string;
  activityPlanDone: string;
  toolTitleRunCommand: string;
  toolTitleReadFile: string;
  toolTitleWriteFile: string;
  toolTitleEditFile: string;
  toolTitleDeleteFile: string;
  toolTitleSearchCode: string;
  toolTitleWebSearch: string;
  toolTitleWebFetch: string;
  toolTitleLoadSkill: string;
  toolTitleQuestions: string;
  toolTitleCallTool: string;
  turnProcessCompleted: string;
  turnProcessCompletedIn: (duration: string) => string;
  turnProcessFailed: string;
  turnProcessStopped: string;
  durationSeconds: (seconds: number) => string;
  durationMinutes: (minutes: number, seconds: number) => string;
}

const zhCN: TimelineLabels = {
  processTitle: "执行过程",
  processSummary: (thinkingCount, toolCount) =>
    [
      thinkingCount > 0 ? `${thinkingCount} 段思考` : null,
      toolCount > 0 ? `${toolCount} 个工具` : null,
    ]
      .filter(Boolean)
      .join(" · "),
  thinking: "思考",
  thinkingInProgress: "思考中…",
  thinkingProcess: "思考过程",
  thinkingDone: "思考完成",
  executing: "执行中",
  executingTool: (name) => `正在执行 ${name}`,
  completed: "执行完成",
  completedWithFailures: (code) =>
    code ? `执行完成 · 有失败（${code}）` : "执行完成 · 有失败",
  failed: (code) => (code ? `执行失败：${code}` : "执行失败"),
  blocked: "已阻塞",
  blockedWithCode: (code) => `已阻塞：${code || "blocked"}`,
  canceled: "已取消",
  failureDetail: (detail) => `失败：${detail}`,
  copy: "复制",
  copied: "已复制",
  copyReply: "复制回复",
  copyMessage: "复制内容",
  runningElapsed: "执行中",
  emptyTitle: "开始一段新对话",
  emptyDescription: "发送消息开始与 Agent 对话",
  loading: "正在加载对话…",
  loadingOlder: "正在加载历史消息",
  retry: "重试",
  cancel: "取消",
  deliverables: "交付物",
  deliverablesCount: (count) => `${count} 个文件`,
  createdFile: "新增",
  modifiedFile: "修改",
  openDeliverable: (name) => `打开交付物：${name}`,
  noDeliverables: "暂无交付物",
  runningTool: (name) => `正在执行 ${name}`,
  unnamedSession: "未命名会话",
  configureModel: "配置模型",
  model: "模型",
  thinkingDepth: "思考深度",
  send: "发送",
  stop: "停止",
  addAttachment: "添加附件",
  uploadFailed: "上传失败",
  noMatches: "无匹配结果",
  modelSettings: "模型设置…",
  chooseModel: "选择模型",
  back: "返回",
  refreshModels: "刷新模型列表",
  chooseContext: "选择上下文",
  chooseTool: "选择工具",
  close: "关闭",
  searching: "正在搜索…",
  placeholder: "发消息，或描述一个任务…",
  blockedPlaceholder: "当前回合已阻塞，可重试或取消",
  hostUnavailable: "Host 不可用",
  removeAttachment: (name) => `移除附件：${name}`,
  openAttachment: (name) => `打开附件：${name}`,
  viewImage: (name) => `查看图片：${name}`,
  expandAll: "展开全部",
  collapse: "折叠",
  toolRunning: "执行中",
  toolDone: "已完成",
  toolFailed: "失败",
  noOutput: "（无输出）",
  browserTitle: "交付物预览",
  browserTabs: "交付物标签页",
  browserBack: "后退",
  browserForward: "前进",
  browserReload: "刷新",
  browserOpenExternal: "在浏览器中打开",
  browserClose: "关闭查看区",
  browserCloseTab: (name) => `关闭标签页：${name}`,
  browserLoading: "正在加载…",
  browserLoadFailed: "预览加载失败",
  browserRetry: "重试",
  browserAddress: "预览地址",
  openDetailView: "查看详情",
  closeDetailView: "收起详情",
  openWithDefaultApp: "用默认应用打开",
  openDeliverableWithDefaultApp: (name) => `用默认应用打开：${name}`,
  moreDeliverableActions: (name) => `更多操作：${name}`,
  download: "下载",
  downloadDeliverable: (name) => `下载：${name}`,
  activitySeparator: "：",
  activityAnalyzing: "正在分析请求",
  activityAnalyzed: "已完成分析",
  activityReading: "正在读取文件",
  activityRead: "已读取文件",
  activityWriting: "正在写入文件",
  activityWritten: "已写入文件",
  activityEditing: "正在编辑文件",
  activityEdited: "修改了文件",
  activityDeleting: "正在删除文件",
  activityDeleted: "删除了文件",
  activityCommandRunning: "正在运行命令",
  activityCommandDone: "执行了命令",
  activitySearching: "正在搜索代码",
  activitySearchDone: "已搜索代码",
  activityWebRunning: "正在搜索网页",
  activityWebDone: "已搜索网页",
  activityWebFetching: "正在访问网页",
  activityWebFetchDone: "已访问网页",
  activityQuestionsWaiting: "等待你的操作",
  activityQuestionsDone: "向你提出了问题",
  activitySubagentsRunning: "正在协调子智能体",
  activitySubagentsDone: "已协调子智能体",
  activityPlanRunning: "正在更新计划",
  activityPlanDone: "更新了计划",
  activitySkillLoading: "正在加载技能",
  activitySkillLoaded: "已加载技能",
  activityToolRunning: "正在调用工具",
  activityToolDone: "已调用工具",
  activityGenerating: "正在生成回复",
  activityGenerated: "回复已生成",
  activityFailed: "执行失败",
  historyThinking: "已思考",
  historyThinkingRunning: "正在思考",
  toolExitCode: (code) => `退出码 ${code}`,
  toolDuration: (ms) => `${ms} ms`,
  toolTruncated: "输出已截断",
  reasoningTitle: "思考",
  processSeparator: " · ",
  processSharedPrefix: "已",
  processJoinTwo: (first, second) => `${first}并${second}`,
  processComma: "，",
  processMore: (title) => `${title}等`,
  toolTitleRunCommand: "运行命令",
  toolTitleReadFile: "读取文件",
  toolTitleWriteFile: "写入文件",
  toolTitleEditFile: "修改文件",
  toolTitleDeleteFile: "删除文件",
  toolTitleSearchCode: "搜索代码",
  toolTitleWebSearch: "搜索网页",
  toolTitleWebFetch: "访问网页",
  toolTitleLoadSkill: "加载技能",
  toolTitleQuestions: "向你提问",
  toolTitleCallTool: "调用工具",
  turnProcessCompleted: "已完成",
  turnProcessCompletedIn: (duration) => `已完成，用时 ${duration}`,
  turnProcessFailed: "处理失败",
  turnProcessStopped: "已停止",
  durationSeconds: (seconds) => `${seconds} 秒`,
  durationMinutes: (minutes, seconds) =>
    seconds > 0 ? `${minutes} 分 ${seconds} 秒` : `${minutes} 分`,
};

const en: TimelineLabels = {
  processTitle: "Process",
  processSummary: (thinkingCount, toolCount) =>
    [
      thinkingCount > 0
        ? `${thinkingCount} thinking${thinkingCount === 1 ? "" : "s"}`
        : null,
      toolCount > 0 ? `${toolCount} tool${toolCount === 1 ? "" : "s"}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
  thinking: "Thinking",
  thinkingInProgress: "Thinking…",
  thinkingProcess: "Thinking process",
  thinkingDone: "Thinking complete",
  executing: "Running",
  executingTool: (name) => `Running ${name}`,
  completed: "Completed",
  completedWithFailures: (code) =>
    code ? `Completed with failures (${code})` : "Completed with failures",
  failed: (code) => (code ? `Failed: ${code}` : "Failed"),
  blocked: "Blocked",
  blockedWithCode: (code) => `Blocked: ${code || "blocked"}`,
  canceled: "Canceled",
  failureDetail: (detail) => `Failed: ${detail}`,
  copy: "Copy",
  copied: "Copied",
  copyReply: "Copy reply",
  copyMessage: "Copy content",
  runningElapsed: "Running",
  emptyTitle: "Start a conversation",
  emptyDescription: "Send a message to start chatting with the agent",
  loading: "Loading conversation…",
  loadingOlder: "Loading history",
  retry: "Retry",
  cancel: "Cancel",
  deliverables: "Deliverables",
  deliverablesCount: (count) => `${count} file${count === 1 ? "" : "s"}`,
  createdFile: "Created",
  modifiedFile: "Modified",
  openDeliverable: (name) => `Open deliverable: ${name}`,
  noDeliverables: "No deliverables",
  runningTool: (name) => `Running ${name}`,
  unnamedSession: "Untitled session",
  configureModel: "Configure model",
  model: "Model",
  thinkingDepth: "Thinking depth",
  send: "Send",
  stop: "Stop",
  addAttachment: "Add attachment",
  uploadFailed: "Upload failed",
  noMatches: "No matches",
  modelSettings: "Model settings…",
  chooseModel: "Choose model",
  back: "Back",
  refreshModels: "Refresh models",
  chooseContext: "Choose context",
  chooseTool: "Choose tool",
  close: "Close",
  searching: "Searching…",
  placeholder: "Send a message, or describe a task…",
  blockedPlaceholder: "This turn is blocked. Retry or cancel.",
  hostUnavailable: "Host unavailable",
  removeAttachment: (name) => `Remove attachment: ${name}`,
  openAttachment: (name) => `Open attachment: ${name}`,
  viewImage: (name) => `View image: ${name}`,
  expandAll: "Expand all",
  collapse: "Collapse",
  toolRunning: "Running",
  toolDone: "Done",
  toolFailed: "Failed",
  noOutput: "(No output)",
  browserTitle: "Deliverable preview",
  browserTabs: "Deliverable tabs",
  browserBack: "Back",
  browserForward: "Forward",
  browserReload: "Reload",
  browserOpenExternal: "Open in browser",
  browserClose: "Close viewer",
  browserCloseTab: (name) => `Close tab: ${name}`,
  browserLoading: "Loading…",
  browserLoadFailed: "Preview failed to load",
  browserRetry: "Retry",
  browserAddress: "Preview address",
  openDetailView: "View details",
  closeDetailView: "Hide details",
  openWithDefaultApp: "Open with default app",
  openDeliverableWithDefaultApp: (name) => `Open ${name} with default app`,
  moreDeliverableActions: (name) => `More actions: ${name}`,
  download: "Download",
  downloadDeliverable: (name) => `Download ${name}`,
  activitySeparator: ": ",
  activityAnalyzing: "Analyzing request",
  activityAnalyzed: "Analysis completed",
  activityReading: "Reading files",
  activityRead: "Read files",
  activityWriting: "Writing files",
  activityWritten: "Wrote files",
  activityEditing: "Editing files",
  activityEdited: "Edited files",
  activityDeleting: "Deleting files",
  activityDeleted: "Deleted files",
  activityCommandRunning: "Running commands",
  activityCommandDone: "Ran commands",
  activitySearching: "Searching code",
  activitySearchDone: "Searched code",
  activityWebRunning: "Searching the web",
  activityWebDone: "Searched the web",
  activityWebFetching: "Visiting web pages",
  activityWebFetchDone: "Visited web pages",
  activityQuestionsWaiting: "Waiting for your action",
  activityQuestionsDone: "Asked questions",
  activitySubagentsRunning: "Coordinating subagents",
  activitySubagentsDone: "Coordinated subagents",
  activityPlanRunning: "Updating the plan",
  activityPlanDone: "Updated the plan",
  activitySkillLoading: "Loading skill",
  activitySkillLoaded: "Loaded skill",
  activityToolRunning: "Calling tools",
  activityToolDone: "Called tools",
  activityGenerating: "Generating reply",
  activityGenerated: "Reply ready",
  activityFailed: "Failed",
  historyThinking: "Thought",
  historyThinkingRunning: "Thinking",
  toolExitCode: (code) => `Exit code ${code}`,
  toolDuration: (ms) => `${ms} ms`,
  toolTruncated: "Output truncated",
  reasoningTitle: "Think",
  processSeparator: " · ",
  processSharedPrefix: "",
  processJoinTwo: (first, second) => `${first} and ${second}`,
  processComma: ", ",
  processMore: (title) => `${title}, etc.`,
  toolTitleRunCommand: "Run command",
  toolTitleReadFile: "Read file",
  toolTitleWriteFile: "Write file",
  toolTitleEditFile: "Edit file",
  toolTitleDeleteFile: "Delete file",
  toolTitleSearchCode: "Search code",
  toolTitleWebSearch: "Search web",
  toolTitleWebFetch: "Visit web page",
  toolTitleLoadSkill: "Load skill",
  toolTitleQuestions: "Ask user",
  toolTitleCallTool: "Call tool",
  turnProcessCompleted: "Completed",
  turnProcessCompletedIn: (duration) => `Completed in ${duration}`,
  turnProcessFailed: "Failed",
  turnProcessStopped: "Stopped",
  durationSeconds: (seconds) => `${seconds}s`,
  durationMinutes: (minutes, seconds) =>
    seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`,
};

export function resolveTimelineLabels(
  locale: TimelineLocale = "zh-CN",
  overrides?: Partial<TimelineLabels>,
): TimelineLabels {
  return { ...(locale === "en" ? en : zhCN), ...overrides };
}

export function defaultTimelineLabels(): TimelineLabels {
  return zhCN;
}
