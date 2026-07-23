import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { KanbanService } from './kanban.service';

@Controller('api')
export class KanbanController {
  constructor(private readonly kanbanService: KanbanService) {}

  /** GET /api/projects — fetch all projects for the logged in user */
  @Get('projects')
  getProjects() {
    return this.kanbanService.getProjects();
  }

  /** GET /api/projects/:id — fetch full project state for board hydration */
  @Get('projects/:id')
  getProject(@Param('id') id: string) {
    return this.kanbanService.getProject(id);
  }

  /** PATCH /api/tasks/:id/column — move a task, writes task_history */
  @Patch('tasks/:id/column')
  moveColumn(
    @Param('id') id: string,
    @Body() body: { column?: string; position?: number },
  ) {
    return this.kanbanService.moveColumn(id, body);
  }
}
