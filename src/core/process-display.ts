export type TimelineProcessDisplayMode =
  | "compact"
  | "standard"
  | "detailed"
  | "verbose";

export type TimelineStepGrouping = "collapsed" | "history" | "none";

export interface TimelineProcessPolicy {
  readonly mode: TimelineProcessDisplayMode;
  readonly foldCompletedTurns: boolean;
  readonly stepGrouping: TimelineStepGrouping;
  readonly liveProcessDetail: boolean;
  readonly settledReasoningPreview: boolean;
}

const POLICIES: Readonly<Record<TimelineProcessDisplayMode, TimelineProcessPolicy>> = {
  compact: {
    mode: "compact",
    foldCompletedTurns: true,
    stepGrouping: "collapsed",
    liveProcessDetail: false,
    settledReasoningPreview: false,
  },
  standard: {
    mode: "standard",
    foldCompletedTurns: true,
    stepGrouping: "collapsed",
    liveProcessDetail: true,
    settledReasoningPreview: true,
  },
  detailed: {
    mode: "detailed",
    foldCompletedTurns: true,
    stepGrouping: "history",
    liveProcessDetail: true,
    settledReasoningPreview: true,
  },
  verbose: {
    mode: "verbose",
    foldCompletedTurns: false,
    stepGrouping: "none",
    liveProcessDetail: false,
    settledReasoningPreview: true,
  },
};

export function resolveProcessPolicy(
  mode: TimelineProcessDisplayMode = "detailed",
): TimelineProcessPolicy {
  return POLICIES[mode] ?? POLICIES.detailed;
}
