/**
 * Shared SSE event envelope — every streamed response uses this shape.
 * The frontend discriminates on `type` to handle each case.
 */
export type SseEventType = 'thinking' | 'result' | 'error';

export interface SseEvent<T = unknown> {
  type: SseEventType;
  payload: T;
}

export interface ThinkingPayload {
  message: string;
}

export interface ErrorPayload {
  message: string;
}
