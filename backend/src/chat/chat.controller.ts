import {
  Controller,
  Post,
  Body,
  Res,
  Get,
  Query,
  Delete,
} from '@nestjs/common';
import type { Response } from 'express';
import { ChatService } from './chat.service';
import { pipeSseToResponse } from '../shared/sse.util';

@Controller('api/chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get()
  async getHistory(@Query('project_id') projectId?: string) {
    return this.chatService.getHistory(projectId);
  }

  @Post()
  invoke(
    @Body()
    body: {
      text: string;
      project_id?: string;
    },
    @Res() res: Response,
  ) {
    return pipeSseToResponse(res, 'Analyzing your request...', () =>
      this.chatService.processMessage(body),
    );
  }

  @Delete()
  async clearHistory(@Query('project_id') projectId?: string) {
    return this.chatService.clearHistory(projectId);
  }
}
