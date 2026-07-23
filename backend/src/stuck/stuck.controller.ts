import { Body, Controller, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { StuckService } from './stuck.service';
import { pipeSseToResponse } from '../shared/sse.util';

@Controller('api/stuck')
export class StuckController {
  constructor(private readonly stuckService: StuckService) {}

  /** Stage 1: ask diagnostic questions */
  @Post()
  invoke(
    @Body() body: { project_id?: string; task_id?: string },
    @Res() res: Response,
  ) {
    return pipeSseToResponse(res, 'Diagnosing your block…', () =>
      this.stuckService.stage1(body),
    );
  }

  /** Stage 2: user answers received — classify and respond */
  @Post('respond')
  respond(@Body() body: { session_token: string; answers: string[] }) {
    return this.stuckService.stage2(body);
  }
}
