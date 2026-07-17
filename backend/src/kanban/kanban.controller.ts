import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { KanbanService } from './kanban.service';

@Controller('api')
export class KanbanController {
  constructor(private readonly kanbanService: KanbanService) {}

  /** GET /api/projects/:id — fetch full project state for board/chat hydration */
  @Get('projects/:id')
  getProject(@Param('id') id: string) {
    return this.kanbanService.stubGetProject(id);
  }

  /** PATCH /api/tasks/:id/column — move a task between kanban columns */
  @Patch('tasks/:id/column')
  moveColumn(@Param('id') id: string, @Body() body: { column?: string }) {
    return this.kanbanService.stubMoveColumn(id, body);
  }
}
