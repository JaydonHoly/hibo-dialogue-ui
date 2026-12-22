import type { TurnEvent } from "../types.ts";
import {
  applyTranscriptEvent,
  clearStreamingState,
  createTranscript,
  type Transcript,
  type TranscriptEntry,
} from "../core/transcript.ts";
import {
  hiboUserToTimeline,
  hiboTurnToTimeline,
  type TimelineEntry,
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
  /** Rebuild internal state from cached events while reusing a rendered model. */
  restore(events: TurnEvent[], model: TimelineModel): void;
  snapshot(): TimelineModel;
  dispose(): void;
}

function entryKey(entry: TimelineEntry): string {
  return `${entry.kind}:${entry.id}`;
}

function eventIds(event: TurnEvent): string[] {
  const ids: string[] = [];
  const data = event.data ?? {};
  if (typeof event.turn_id === "string" && event.turn_id) {
    ids.push(event.turn_id);
  }
  if (typeof data.turn_id === "string" && data.turn_id) {
    ids.push(data.turn_id);
  }
  if (typeof data.message_id === "string" && data.message_id) {
    ids.push(data.message_id);
  }
  const maybeMessageId = (event as TurnEvent & { message_id?: unknown }).message_id;
  if (typeof maybeMessageId === "string" && maybeMessageId) {
    ids.push(maybeMessageId);
  }
  return ids;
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
  const entryCache = new Map<string, TimelineEntry>();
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

  function materializeEntry(
    entry: TranscriptEntry,
    dirtyIds: ReadonlySet<string>,
    dirtyAll: boolean,
  ): TimelineEntry {
    const id = entry.kind === "user" ? entry.messageId : entry.turnId;
    const key = `${entry.kind}:${id}`;
    if (!dirtyAll && !dirtyIds.has(id)) {
      const cached = entryCache.get(key);
      if (cached) return cached;
    }
    let next: TimelineEntry;
    if (entry.kind === "user") {
      next = hiboUserToTimeline(entry);
    } else {
      const turn = hiboTurnToTimeline(entry);
      const items = deliverables.itemsFor(entry.turnId);
      next =
        items && items.length > 0
          ? {
              ...turn,
              blocks: [
                ...turn.blocks,
                {
                  kind: "deliverables",
                  id: `${entry.turnId}:deliverables`,
                  items,
                },
              ],
            }
          : turn;
    }
    entryCache.set(key, next);
    return next;
  }

  function materializeAll(dirtyIds: ReadonlySet<string>, dirtyAll: boolean): TimelineEntry[] {
    const entries = transcript.entries.map((entry) =>
      materializeEntry(entry, dirtyIds, dirtyAll),
    );
    if (entryCache.size > entries.length) {
      const liveKeys = new Set(entries.map(entryKey));
      for (const key of entryCache.keys()) {
        if (!liveKeys.has(key)) entryCache.delete(key);
      }
    }
    return entries;
  }

  function applyQueue() {
    if (queue.length === 0) return;
    const events = queue.splice(0, queue.length);
    const dirtyIds = new Set<string>();
    let dirtyAll = false;
    for (const event of events) {
      applyTranscriptEvent(transcript, event);
      const changedTurn = deliverables.push(event);
      if (changedTurn) dirtyIds.add(changedTurn);
      const ids = eventIds(event);
      if (ids.length === 0) dirtyAll = true;
      else for (const id of ids) dirtyIds.add(id);
    }
    const entries = materializeAll(dirtyIds, dirtyAll);
    store.setEntries(entries);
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
      entryCache.clear();
      store.setEntries([]);
      store.flush();
      options.onFlush?.();
    },
    clearStreaming() {
      clearStreamingState(transcript);
      entryCache.clear();
      const entries = materializeAll(new Set(), true);
      store.setEntries(entries);
      store.flush();
    },
    restore(events, model) {
      cancelScheduled();
      queue.length = 0;
      transcript.entries = [];
      deliverables.clear();
      entryCache.clear();
      for (const event of events) {
        applyTranscriptEvent(transcript, event);
        deliverables.push(event);
      }
      for (const entry of model.entries) {
        entryCache.set(entryKey(entry), entry);
      }
      store.setEntries(model.entries);
      store.flush();
      options.onFlush?.();
    },
    snapshot() {
      applyQueue();
      return store.getSnapshot().model;
    },
    dispose() {
      disposed = true;
      cancelScheduled();
      queue.length = 0;
      if (ownsStore) store.dispose();
    },
  };
}
