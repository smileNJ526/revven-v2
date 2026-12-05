// Shared types for the v2 Avatar Video tool.

export type TalkingStyle = "stable" | "expressive";

// Shape persisted to localStorage so an in-flight generation can be resumed
// after a reload (mirrors the v1 "avatar-video-pending" payload).
export interface PendingVideoStorage {
  requestId: string;
  startedAt: number;
  responseUrl: string | null;
  statusUrl: string | null;
}
