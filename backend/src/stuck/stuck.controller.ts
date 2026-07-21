import { Body, Controller, Post, Sse } from '@nestjs/common';
import { Observable } from 'rxjs';
import { StuckService } from './stuck.service';
import { sseWrap } from '../shared/sse.util';

@Controller('api/stuck')
export class StuckController {
  constructor(private readonly stuckService: StuckService) {}

  /** Stage 1: ask diagnostic questions */
  @Sse()
  @Post()
  invoke(
    @Body() body: { project_id?: string; task_id?: string },
  ): Observable<MessageEvent> {
    return sseWrap('Diagnosing your block…', () =>
      this.stuckService.stage1(body),
    );
  }

  /** Stage 2: user answers received — classify and respond */
  @Post('respond')
  respond(@Body() body: { session_token: string; answers: string[] }) {
    return this.stuckService.stage2(body);
  }
}
