import { Body, Controller, Post } from '@nestjs/common';
import { ProjectService } from './project.service';

@Controller('api/project')
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  invoke(@Body() body: { idea?: string; branch?: 'new' | 'existing' }) {
    return this.projectService.stub(body);
  }
}
