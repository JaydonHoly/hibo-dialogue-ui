export type SessionStatus = "idle" | "running" | "blocked" | "unknown";

export type TurnOutcome = "completed" | "canceled" | "failed";

export interface BlockedInfo {
  code: string;
  message: string;
  retryable: boolean;
}

export interface TurnEvent {
  seq: number | null;
  type: string;
  ts?: string;
  turn_id?: string | null;
  data?: Record<string, unknown>;
}
