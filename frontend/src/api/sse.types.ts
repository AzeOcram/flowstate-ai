/**
 * Mirror of the backend's shared/sse.types.ts.
 * Keep in sync when adding new event types.
 */
export type SseEventType = 'thinking' | 'result' | 'error';

export interface SseEvent<T = unknown> {
  type: SseEventType;
  payload: T;
}
