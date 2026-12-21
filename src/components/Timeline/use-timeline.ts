import { useSyncExternalStore } from "react";
import type { TimelineEntry, TimelineModel } from "../../core/timeline.ts";
import type {
  TimelineSnapshot,
  TimelineStore,
} from "../../core/timeline-store.ts";

export function useTimelineStore(store: TimelineStore): TimelineSnapshot {
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
}

export function useTimelineModel(store: TimelineStore): TimelineModel {
  return useTimelineStore(store).model;
}

export function useTimelineEntry(
  store: TimelineStore,
  entryId: string,
): TimelineEntry | null {
  return useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().model.entries.find((entry) => entry.id === entryId) ?? null,
    () =>
      store.getSnapshot().model.entries.find((entry) => entry.id === entryId) ?? null,
  );
}
