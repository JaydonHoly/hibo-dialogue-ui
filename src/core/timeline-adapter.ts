import type { TimelineModel } from "./timeline.ts";
import type { TimelineStore } from "./timeline-store.ts";

/**
 * Generic contract for protocol adapters that feed a TimelineStore.
 * Hosts can implement this for any event protocol without depending on hibo.
 */
export interface TimelineAdapter<Event = unknown> {
  readonly store?: TimelineStore;
  push(event: Event): void;
  pushMany?(events: Event[]): void;
  flush(): void;
  reset(): void;
  dispose(): void;
  snapshot?(): TimelineModel;
}
