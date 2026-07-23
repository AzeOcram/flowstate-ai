import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ReviewService } from './review.service';
import { pipeSseToResponse } from '../shared/sse.util';

@Controller('api')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  /** List all personas for the persona-selector UI */
  @Get('personas')
  getPersonas() {
    return this.reviewService.getPersonas();
  }

  /** Invoke /review — streams feedback via SSE */
  @Post('review')
  invoke(
    @Body() body: { project_id?: string; persona_id?: string; work?: string },
    @Res() res: Response,
  ) {
    return pipeSseToResponse(res, 'Generating feedback…', () =>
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
