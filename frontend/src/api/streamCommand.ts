import type { SseEvent } from './sse.types';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/**
 * POST to an SSE endpoint and call `onEvent` for each parsed event.
 * Uses fetch + ReadableStream because EventSource only supports GET.
 *
 * The server emits newline-delimited `data: <json>\n\n` lines.
 */
export async function streamCommand(
  endpoint: string,
  body: unknown,
  onEvent: (event: SseEvent) => void,
): Promise<void> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok || !response.body) {
    onEvent({
      type: 'error',
      payload: { message: `HTTP ${response.status}: ${response.statusText}` },
    });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const raw = trimmed.slice('data:'.length).trim();
      if (!raw) continue;
      try {
        const event = JSON.parse(raw) as SseEvent;
        onEvent(event);
      } catch {
        // ignore malformed lines
      }
    }
  }
}
