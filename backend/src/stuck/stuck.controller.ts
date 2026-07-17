import { Body, Controller, Post } from '@nestjs/common';
import { StuckService } from './stuck.service';

@Controller('api/stuck')
export class StuckController {
  constructor(private readonly stuckService: StuckService) {}

  @Post()
  invoke(@Body() body: { project_id?: string; task_id?: string }) {
    return this.stuckService.stub(body);
  }
}
