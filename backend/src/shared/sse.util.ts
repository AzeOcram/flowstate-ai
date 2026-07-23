import { Response } from 'express';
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
 *   @Post()
 *   invoke(@Body() body: Dto, @Res() res: Response) {
 *     return pipeSseToResponse(res, 'Analysing your project…', () => this.service.run(body));
 *   }
 */
export function pipeSseToResponse<T>(
  res: Response,
  thinkingMessage: string,
  handler: () => Promise<T>,
) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const emit = (event: SseEvent) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  emit({ type: 'thinking', payload: { message: thinkingMessage } });

  handler()
    .then((result) => {
      emit({ type: 'result', payload: result });
      res.end();
    })
    .catch((err: unknown) => {
      const message =
        err instanceof LlmError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'An unexpected error occurred. Please try again.';
      emit({ type: 'error', payload: { message } });
      res.end();
    });
}
