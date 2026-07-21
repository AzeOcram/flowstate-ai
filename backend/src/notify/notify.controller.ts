import { Body, Controller, Post } from '@nestjs/common';
import { NotifyService } from './notify.service';

@Controller('api/notify')
export class NotifyController {
  constructor(private readonly notifyService: NotifyService) {}

  @Post()
  schedule(@Body() body: { task_id?: string; scheduled_time?: string }) {
    return this.notifyService.schedule(body);
  }
}
