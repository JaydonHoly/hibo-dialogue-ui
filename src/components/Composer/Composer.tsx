import { useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  FileIcon,
  PlusIcon,
  RefreshCwIcon,
  SettingsIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";

export interface ComposerAttachment {
  id: string;
  name: string;
  size?: number;
  uploading?: boolean;
  error?: string | null;
}

export interface ComposerModelOption {
  id: string;
  label?: string;
}

export interface ComposerThinkingOption {
  value: string;
  label: string;
}

export interface ComposerActionResult {
  ok: boolean;
  error?: string;
}

export interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop?: () => void;
  running?: boolean;
  blocked?: boolean;
  hostAvailable?: boolean;
  submitting?: boolean;
  loadingSession?: boolean;
  disabled?: boolean;
  placeholder?: string;
  focusSignal?: number;
  attachments?: ComposerAttachment[];
  onAttachFiles?: (files: File[]) => void;
  onRemoveAttachment?: (id: string) => void;
  accept?: string;
  model?: string | null;
  modelConfigured?: boolean;
  onDiscoverModels?: () => Promise<{
    ok: boolean;
    models: ComposerModelOption[];
    error?: string;
  }>;
  onSwitchModel?: (model: string) => Promise<ComposerActionResult> | ComposerActionResult;
  thinking?: string | null;
  thinkingOptions?: ComposerThinkingOption[];
  onSwitchThinking?: (thinking: string) => Promise<ComposerActionResult> | ComposerActionResult;
  onOpenSettings?: () => void;
  className?: string;
}

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  running = false,
  blocked = false,
  hostAvailable = true,
  submitting = false,
  loadingSession = false,
  disabled = false,
  placeholder,
  focusSignal = 0,
  attachments = [],
  onAttachFiles,
  onRemoveAttachment,
  accept,
  model,
  modelConfigured = true,
  onDiscoverModels,
  onSwitchModel,
  thinking,
  thinkingOptions = [],
  onSwitchThinking,
  onOpenSettings,
  className,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menusRef = useRef<HTMLDivElement | null>(null);
  const discoverSeq = useRef(0);
  const [menu, setMenu] = useState<"model" | "thinking" | null>(null);
  const [models, setModels] = useState<ComposerModelOption[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [switchingModel, setSwitchingModel] = useState<string | null>(null);
  const [switchingThinking, setSwitchingThinking] = useState<string | null>(null);
  const [menuError, setMenuError] = useState<string | null>(null);

  const uploading = attachments.some((item) => item.uploading);
  const hasError = attachments.some((item) => item.error);
  const hasInput = value.trim().length > 0;
  const hasPayload = hasInput;
  const stops = running && !hasPayload;
  const disabledBase = disabled || blocked || !hostAvailable;
  const sendDisabled = stops
    ? disabledBase
    : disabledBase || submitting || loadingSession || uploading || hasError || !hasPayload;
  const placeholderText = blocked
    ? "当前回合已阻塞，可重试或取消"
    : !hostAvailable
      ? "Host 不可用"
      : placeholder ?? "发消息，或描述一个任务…";
  const modelLabel = modelConfigured && model ? model : "配置模型";
  const thinkingLabel =
    thinkingOptions.find((option) => option.value === thinking)?.label ?? "关闭";
  const modelChoices = models.map((option) => option.id);
  const disabledSendStyle = sendDisabled
    ? {
        backgroundColor: "color-mix(in srgb, var(--blue) 14%, transparent)",
        color: "color-mix(in srgb, var(--blue) 55%, transparent)",
        boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--blue) 18%, transparent)",
      }
    : undefined;
  if (model && !modelChoices.includes(model)) modelChoices.unshift(model);
  const busySwitching = switchingModel !== null || switchingThinking !== null;

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, [value]);

  useEffect(() => {
    if (focusSignal > 0) textareaRef.current?.focus();
  }, [focusSignal]);

  useEffect(() => {
    if (!menu) return;
    function onPointerDown(event: PointerEvent) {
      if (!(event.target instanceof Element)) return;
      if (!menusRef.current?.contains(event.target)) setMenu(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenu(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menu]);

  async function loadModels() {
    if (!onDiscoverModels) {
      setModels([]);
      setModelsLoading(false);
      setModelsError("当前宿主未提供模型列表");
      return;
    }
    const seq = ++discoverSeq.current;
    setModelsLoading(true);
    setModelsError(null);
    setMenuError(null);
    try {
      const result = await onDiscoverModels();
      if (seq !== discoverSeq.current) return;
      setModelsLoading(false);
      if (result.ok) {
        setModels(result.models);
      } else {
        setModels([]);
        setModelsError(result.error ?? "获取模型列表失败");
      }
    } catch (error) {
      if (seq !== discoverSeq.current) return;
      setModelsLoading(false);
      setModels([]);
      setModelsError(error instanceof Error ? error.message : "获取模型列表失败");
    }
  }

  function toggleMenu(next: "model" | "thinking") {
    if (next === "model" && (!modelConfigured || !model)) {
      onOpenSettings?.();
      return;
    }
    const opening = menu !== next;
    setMenu(opening ? next : null);
    setMenuError(null);
    if (opening && next === "model") {
      setModelsLoading(!onDiscoverModels);
      void loadModels();
    }
  }

  async function selectModel(id: string) {
    if (!onSwitchModel || busySwitching) return;
    if (id === model) {
      setMenu(null);
      return;
    }
    setSwitchingModel(id);
    setMenuError(null);
    try {
      const result = await onSwitchModel(id);
      if (result.ok) {
        setMenu(null);
      } else {
        setMenuError(result.error ?? "切换模型失败");
      }
    } catch (error) {
      setMenuError(error instanceof Error ? error.message : "切换模型失败");
    } finally {
      setSwitchingModel(null);
    }
  }

  async function selectThinking(level: string) {
    if (!onSwitchThinking || busySwitching) return;
    if (level === thinking) {
      setMenu(null);
      return;
    }
    setSwitchingThinking(level);
    setMenuError(null);
    try {
      const result = await onSwitchThinking(level);
      if (result.ok) {
        setMenu(null);
      } else {
        setMenuError(result.error ?? "切换思考深度失败");
      }
    } catch (error) {
      setMenuError(error instanceof Error ? error.message : "切换思考深度失败");
    } finally {
      setSwitchingThinking(null);
    }
  }

  function submitFromKeyboard() {
    if (stops || sendDisabled) return;
    onSend();
  }

  return (
    <div className={cn("mx-auto w-full max-w-[760px]", className)}>
      {onAttachFiles ? (
        <input
          ref={fileInputRef}
          className="hidden"
          type="file"
          multiple
          accept={accept}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (files.length > 0) onAttachFiles(files);
          }}
        />
      ) : null}
      <div
        className={cn(
          "rounded-2xl border border-border/60 bg-background px-2 pb-1.5 pt-2 transition-colors focus-within:border-border hover:border-border/80",
          disabledBase && "opacity-70",
        )}
      >
        {attachments.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1 px-1.5 pb-1">
            {attachments.map((item) => (
              <span
                className={cn(
                  "inline-flex h-5 max-w-full items-center gap-1 rounded-md bg-muted/40 pl-1.5 pr-0.5 text-[10.5px] text-muted-foreground/85",
                  item.error && "bg-destructive/10 text-destructive",
                )}
                key={item.id}
                title={item.error || item.name}
              >
                {item.uploading ? (
                  <Spinner className="size-3 shrink-0" />
                ) : (
                  <FileIcon className="size-3 shrink-0" />
                )}
                <span className="max-w-[160px] truncate">{item.name}</span>
                {item.size !== undefined && item.size > 0 && !item.uploading && !item.error ? (
                  <span className="text-[10px] text-muted-foreground/70">
                    {formatSize(item.size)}
                  </span>
                ) : null}
                {onRemoveAttachment ? (
                  <button
                    className="grid size-3.5 shrink-0 place-items-center rounded text-muted-foreground/55 transition-colors hover:bg-background/70 hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    type="button"
                    aria-label={`移除附件：${item.name}`}
                    title={`移除附件：${item.name}`}
                    onClick={() => onRemoveAttachment(item.id)}
                  >
                    <XIcon className="size-2.5" />
                  </button>
                ) : null}
              </span>
            ))}
          </div>
        ) : null}
        <textarea
          ref={textareaRef}
          rows={1}
          className="block min-h-6 max-h-40 w-full resize-none bg-transparent px-1.5 py-0.5 text-[14px] leading-6 tracking-[0.003em] text-foreground outline-none placeholder:font-light placeholder:text-muted-foreground/55 disabled:cursor-not-allowed"
          placeholder={placeholderText}
          aria-label="消息输入框"
          value={value}
          disabled={disabledBase}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submitFromKeyboard();
            }
          }}
        />
        <div className="mt-0.5 flex items-center gap-0.5">
          {onAttachFiles ? (
            <button
              className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground/65 transition-colors hover:bg-muted/60 hover:text-foreground/80 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              type="button"
              aria-label="添加附件"
              title="添加附件"
              disabled={disabledBase || loadingSession}
              onClick={() => fileInputRef.current?.click()}
            >
              <PlusIcon className="size-3.5" />
            </button>
          ) : null}
          <span className="flex-1" />
          <div ref={menusRef} className="flex min-w-0 items-center justify-end gap-0">
            <div className="relative">
              <button
                className={cn(
                  "flex h-6 max-w-[200px] items-center gap-0.5 rounded-md px-1.5 text-[11px] text-muted-foreground/70 transition-colors hover:bg-muted/60 hover:text-foreground/80 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  menu === "model" ? "bg-muted/60 text-foreground/75" : undefined,
                )}
                type="button"
                aria-haspopup="menu"
                aria-expanded={menu === "model"}
                title={modelConfigured && model ? `当前模型：${model}` : "配置模型"}
                disabled={busySwitching}
                onClick={() => toggleMenu("model")}
              >
                <span className="truncate text-muted-foreground/85">{modelLabel}</span>
                <ChevronDownIcon
                  className={cn(
                    "size-3 shrink-0 opacity-45 transition-transform",
                    menu === "model" && "rotate-180",
                  )}
                />
              </button>
              {menu === "model" ? (
                <div
                  className="absolute bottom-full right-0 z-50 mb-2 w-64 rounded-xl border border-border/70 bg-popover p-1 text-popover-foreground shadow-lg shadow-black/5"
                  role="menu"
                >
                  <div className="flex items-center justify-between px-2 py-1">
                    <span className="text-[11px] text-muted-foreground">选择模型</span>
                    <button
                      className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
                      type="button"
                      aria-label="刷新模型列表"
                      title="刷新模型列表"
                      disabled={modelsLoading || switchingModel !== null}
                      onClick={() => void loadModels()}
                    >
                      <RefreshCwIcon
                        className={cn("size-3", modelsLoading && "animate-spin")}
                      />
                    </button>
                  </div>
                  {menuError ? (
                    <div className="mx-1 mb-1 rounded-md bg-destructive/10 px-2 py-1 text-[11px] text-destructive">
                      {menuError}
                    </div>
                  ) : null}
                  <div className="max-h-60 overflow-y-auto">
                    {modelsLoading ? (
                      <div className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground">
                        <Spinner className="size-3" />
                        正在获取模型…
                      </div>
                    ) : modelsError ? (
                      <div className="px-2 py-2 text-xs text-destructive">
                        <div>{modelsError}</div>
                        <button
                          className="mt-1 text-muted-foreground underline-offset-2 hover:underline"
                          type="button"
                          onClick={() => void loadModels()}
                        >
                          重试
                        </button>
                      </div>
                    ) : modelChoices.length === 0 ? (
                      <div className="px-2 py-3 text-xs text-muted-foreground">暂无可用模型</div>
                    ) : (
                      modelChoices.map((id) => (
                        <button
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted disabled:opacity-50"
                          type="button"
                          role="menuitemradio"
                          aria-checked={id === model}
                          key={id}
                          disabled={switchingModel !== null}
                          onClick={() => void selectModel(id)}
                        >
                          <span className="min-w-0 flex-1 truncate">{id}</span>
                          {switchingModel === id ? (
                            <Spinner className="size-3" />
                          ) : id === model ? (
                            <CheckIcon className="size-3.5" />
                          ) : null}
                        </button>
                      ))
                    )}
                  </div>
                  {onOpenSettings ? (
                    <>
                      <div className="my-1 h-px bg-border/60" />
                      <button
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenu(null);
                          onOpenSettings();
                        }}
                      >
                        <SettingsIcon className="size-3.5" />
                        模型设置…
                      </button>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="relative">
              <button
                className={cn(
                  "flex h-6 items-center gap-0.5 rounded-md px-1.5 text-[11px] text-muted-foreground/70 transition-colors hover:bg-muted/60 hover:text-foreground/80 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  menu === "thinking" ? "bg-muted/60 text-foreground/75" : undefined,
                )}
                type="button"
                aria-haspopup="menu"
                aria-expanded={menu === "thinking"}
                title={`思考深度：${thinkingLabel}`}
                disabled={busySwitching}
                onClick={() => toggleMenu("thinking")}
              >
                <span className="text-muted-foreground/85">{thinkingLabel}</span>
                <ChevronDownIcon
                  className={cn(
                    "size-3 shrink-0 opacity-45 transition-transform",
                    menu === "thinking" && "rotate-180",
                  )}
                />
              </button>
              {menu === "thinking" ? (
                <div
                  className="absolute bottom-full right-0 z-50 mb-2 w-44 rounded-xl border border-border/70 bg-popover p-1 text-popover-foreground shadow-lg shadow-black/5"
                  role="menu"
                >
                  <div className="px-2 py-1 text-[11px] text-muted-foreground">思考深度</div>
                  {menuError ? (
                    <div className="mx-1 mb-1 rounded-md bg-destructive/10 px-2 py-1 text-[11px] text-destructive">
                      {menuError}
                    </div>
                  ) : null}
                  {thinkingOptions.map((option) => (
                    <button
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted disabled:opacity-50"
                      type="button"
                      role="menuitemradio"
                      aria-checked={option.value === thinking}
                      key={option.value}
                      disabled={busySwitching}
                      onClick={() => void selectThinking(option.value)}
                    >
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                      {switchingThinking === option.value ? (
                        <Spinner className="size-3" />
                      ) : option.value === thinking ? (
                        <CheckIcon className="size-3.5" />
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <button
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              sendDisabled
                ? undefined
                : "bg-[var(--blue)] text-white hover:bg-[var(--blue-strong)]",
              disabledBase && "opacity-50",
            )}
            style={disabledSendStyle}
            type="button"
            aria-label={stops ? "停止" : "发送"}
            title={stops ? "停止" : running ? "插话（Enter）" : "发送（Enter）"}
            disabled={sendDisabled}
            onClick={() => {
              if (stops) onStop?.();
              else if (!sendDisabled) onSend();
            }}
          >
            {stops ? (
              <SquareIcon
                className={cn("size-2.5", !sendDisabled && "text-white")}
              />
            ) : (
              <ArrowUpIcon
                className={cn("size-3.5", !sendDisabled && "text-white")}
                strokeWidth={2.25}
              />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
