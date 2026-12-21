import type { TurnEvent } from "../types.ts";
import { applyTranscriptEvent, type Transcript } from "./transcript.ts";

export interface TranscriptBatcher {
  /** 入队事件，按动画帧合并应用 */
  push: (event: TurnEvent) => void;
  /** 立即应用队列并触发 onFlush */
  flush: () => void;
  /** 取消未执行帧并清空队列 */
  dispose: () => void;
}

/**
 * 宿主事件合批器：把高频的 model.delta / tool.output.delta 合并到每个动画帧一次应用，
 * 避免每个 SSE 事件都触发一次 React 更新时间轴。
 */
export function createTranscriptBatcher(
  transcript: Transcript,
  onFlush: () => void,
): TranscriptBatcher {
  const queue: TurnEvent[] = [];
  let handle: number | null = null;
  let disposed = false;

  const cancelScheduled = () => {
    if (handle === null) return;
    if (typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(handle);
    } else {
      clearTimeout(handle);
    }
    handle = null;
  };

  const flush = () => {
    cancelScheduled();
    if (queue.length === 0) return;
    const events = queue.splice(0, queue.length);
    for (const event of events) applyTranscriptEvent(transcript, event);
    onFlush();
  };

  return {
    push(event) {
      if (disposed) return;
      queue.push(event);
      if (handle !== null) return;
      if (typeof requestAnimationFrame === "function") {
        handle = requestAnimationFrame(flush);
      } else {
        handle = setTimeout(flush, 16) as unknown as number;
      }
    },
    flush,
    dispose() {
      disposed = true;
      cancelScheduled();
      queue.length = 0;
    },
  };
}
