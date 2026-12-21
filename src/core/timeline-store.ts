import type { TimelineEntry, TimelineModel } from "./timeline.ts";

export interface TimelineSnapshot {
  model: TimelineModel;
  version: number;
}

export interface TimelineStoreOptions {
  batching?: boolean | { frame?: boolean; maxDelayMs?: number };
}

export interface TimelineStore {
  getSnapshot(): TimelineSnapshot;
  subscribe(listener: () => void): () => void;
  setEntries(entries: TimelineEntry[]): void;
  updateEntry(id: string, updater: (entry: TimelineEntry) => TimelineEntry): void;
  removeEntry(id: string): void;
  clear(): void;
  flush(): void;
  dispose(): void;
}

export function createTimelineStore(
  initialEntries: TimelineEntry[] = [],
  options: TimelineStoreOptions = {},
): TimelineStore {
  const batching = options.batching ?? true;
  const frameBatching =
    batching === true ? true : batching === false ? false : batching.frame !== false;
  const maxDelayMs =
    typeof batching === "object" && typeof batching.maxDelayMs === "number"
      ? Math.max(0, batching.maxDelayMs)
      : 50;

  let snapshot: TimelineSnapshot = {
    model: { entries: initialEntries, revision: 0 },
    version: 0,
  };
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let frame: number | null = null;
  let dirty = false;
  let disposed = false;

  function notifyNow() {
    if (disposed || !dirty) return;
    dirty = false;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (frame !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(frame);
      frame = null;
    }
    for (const listener of [...listeners]) listener();
  }

  function scheduleNotify() {
    if (disposed) return;
    dirty = true;
    if (!frameBatching) {
      notifyNow();
      return;
    }
    if (frame !== null || timer !== null) return;
    if (typeof requestAnimationFrame === "function") {
      frame = requestAnimationFrame(() => {
        frame = null;
        notifyNow();
      });
      if (maxDelayMs > 0) {
        timer = setTimeout(() => {
          timer = null;
          if (frame !== null && typeof cancelAnimationFrame === "function") {
            cancelAnimationFrame(frame);
            frame = null;
          }
          notifyNow();
        }, maxDelayMs);
      }
    } else {
      timer = setTimeout(notifyNow, 16);
    }
  }

  function setModel(
    entries: TimelineEntry[],
    revision = snapshot.model.revision + 1,
  ) {
    snapshot = {
      model: { entries, revision },
      version: snapshot.version + 1,
    };
    scheduleNotify();
  }

  return {
    getSnapshot() {
      return snapshot;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setEntries(entries) {
      setModel(entries);
    },
    updateEntry(id, updater) {
      let changed = false;
      const entries = snapshot.model.entries.map((entry) => {
        if (entry.id !== id) return entry;
        const next = updater(entry);
        if (next === entry) return entry;
        changed = true;
        return { ...next, revision: (next.revision ?? entry.revision ?? 0) + 1 };
      });
      if (!changed) return;
      setModel(entries);
    },
    removeEntry(id) {
      const entries = snapshot.model.entries.filter((entry) => entry.id !== id);
      if (entries.length === snapshot.model.entries.length) return;
      setModel(entries);
    },
    clear() {
      if (snapshot.model.entries.length === 0) return;
      setModel([]);
    },
    flush() {
      notifyNow();
    },
    dispose() {
      disposed = true;
      listeners.clear();
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (frame !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(frame);
        frame = null;
      }
    },
  };
}
