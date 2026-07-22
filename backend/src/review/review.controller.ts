import { Body, Controller, Get, Param, Post, Sse } from '@nestjs/common';
import { Observable } from 'rxjs';
import { ReviewService } from './review.service';
import { sseWrap } from '../shared/sse.util';

@Controller('api')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  /** List all personas for the persona-selector UI */
  @Get('personas')
  getPersonas() {
    return this.reviewService.getPersonas();
  }

  /** Invoke /review — streams feedback via SSE */
  @Sse('review')
  @Post('review')
  invoke(
    @Body() body: { project_id?: string; persona_id?: string; work?: string },
  ): Observable<MessageEvent> {
    return sseWrap('Generating feedback…', () =>
      this.reviewService.invoke(body),
    );
  }

  /** Convert suggested tasks to the board */
  @Post('review/:session_id/accept-tasks')
  acceptTasks(
    @Param('session_id') sessionId: string,
    @Body() body: { suggested_tasks: { title: string; description: string }[] },
  ) {
    return this.reviewService.acceptTasks(sessionId, body);
  }
}
