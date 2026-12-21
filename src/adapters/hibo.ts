import type { TurnEvent } from "../types.ts";
import {
  applyTranscriptEvent,
  clearStreamingState,
  createTranscript,
  type Transcript,
} from "../core/transcript.ts";
import {
  hiboTranscriptToTimeline,
  type TimelineModel,
} from "../core/timeline.ts";
import {
  createTimelineStore,
  type TimelineStore,
  type TimelineStoreOptions,
} from "../core/timeline-store.ts";
import { createHiboDeliverableTracker } from "./hibo-deliverables.ts";
import type { TimelineAdapter } from "../core/timeline-adapter.ts";

export interface HiboAdapterOptions {
  store?: TimelineStore;
  batching?: TimelineStoreOptions["batching"];
  onFlush?: () => void;
}

export interface HiboAdapter extends TimelineAdapter<TurnEvent> {
  readonly store: TimelineStore;
  push(event: TurnEvent): void;
  pushMany(events: TurnEvent[]): void;
  flush(): void;
  reset(): void;
  clearStreaming(): void;
  snapshot(): TimelineModel;
  dispose(): void;
}

export function createHiboAdapter(options: HiboAdapterOptions = {}): HiboAdapter {
  const transcript: Transcript = createTranscript();
  const deliverables = createHiboDeliverableTracker();
  const ownsStore = !options.store;
  const store =
    options.store ??
    createTimelineStore([], {
      batching: options.batching ?? { frame: true, maxDelayMs: 50 },
    });
  const queue: TurnEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let frame: number | null = null;
  let scheduled = false;
  let disposed = false;

  function cancelScheduled() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (frame !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(frame);
      frame = null;
    }
    scheduled = false;
  }

  function buildModel(): TimelineModel {
    return deliverables.attach(hiboTranscriptToTimeline(transcript));
  }

  function applyQueue() {
    if (queue.length === 0) return;
    const events = queue.splice(0, queue.length);
    for (const event of events) {
      applyTranscriptEvent(transcript, event);
      deliverables.push(event);
    }
    store.setEntries(buildModel().entries);
    options.onFlush?.();
  }

  function schedule() {
    if (disposed) return;
    if (!scheduled) {
      scheduled = true;
      if (typeof requestAnimationFrame === "function") {
        frame = requestAnimationFrame(() => {
          frame = null;
          scheduled = false;
          applyQueue();
        });
      } else {
        timer = setTimeout(() => {
          timer = null;
          scheduled = false;
          applyQueue();
        }, 16);
      }
    }
  }

  function flush() {
    cancelScheduled();
    applyQueue();
    store.flush();
  }

  return {
    store,
    push(event) {
      if (disposed) return;
      queue.push(event);
      schedule();
    },
    pushMany(events) {
      if (disposed) return;
      queue.push(...events);
      schedule();
    },
    flush,
    reset() {
      cancelScheduled();
      queue.length = 0;
      transcript.entries = [];
      deliverables.clear();
      store.setEntries([]);
      store.flush();
      options.onFlush?.();
    },
    clearStreaming() {
      clearStreamingState(transcript);
      store.setEntries(buildModel().entries);
      store.flush();
    },
    snapshot() {
      applyQueue();
      return buildModel();
    },
    dispose() {
      disposed = true;
      cancelScheduled();
      queue.length = 0;
      if (ownsStore) store.dispose();
    },
  };
}
