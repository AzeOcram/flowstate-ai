import { Observable } from 'rxjs';
import { SseEvent } from './sse.types';
import { LlmError } from '../llm/llm.service';

/**
 * Wraps an async command handler so it:
 *  1. Immediately emits a `thinking` event (signals loading to the UI)
 *  2. Awaits the handler and emits a `result` event on success
 *  3. Catches any error (LlmError, DB error, etc.) and emits an `error` event
 *
 * Controllers return this Observable directly from an @Sse() handler.
 *
 * Usage:
 *   @Sse() @Post()
 *   invoke(@Body() body: Dto): Observable<MessageEvent> {
 *     return sseWrap('Analysing your project…', () => this.service.run(body));
 *   }
 */
export function sseWrap<T>(
  thinkingMessage: string,
  handler: () => Promise<T>,
): Observable<MessageEvent> {
  return new Observable<MessageEvent>((subscriber) => {
    const emit = (event: SseEvent) => {
      subscriber.next({ data: event } as MessageEvent);
    };

    emit({ type: 'thinking', payload: { message: thinkingMessage } });

    handler()
      .then((result) => {
        emit({ type: 'result', payload: result });
        subscriber.complete();
      })
      .catch((err: unknown) => {
        const message =
          err instanceof LlmError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'An unexpected error occurred. Please try again.';
        emit({ type: 'error', payload: { message } });
        subscriber.complete();
      });
  });
}
