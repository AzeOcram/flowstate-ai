import { Body, Controller, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ProjectService } from './project.service';
import { pipeSseToResponse } from '../shared/sse.util';

@Controller('api/project')
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  invoke(
    @Body()
    body: {
      idea?: string;
      branch?: 'new' | 'existing';
      project_id?: string;
    },
    @Res() res: Response,
  ) {
    return pipeSseToResponse(res, 'Planning your project…', () =>
      this.projectService.proposeProject(body),
    );
  }

  @Post('accept')
  async accept(
    @Body()
    body: {
      project_id: string;
      tasks: Record<string, unknown>[];
    },
  ) {
    return this.projectService.acceptProjectTasks(body.project_id, body.tasks);
  }
}
