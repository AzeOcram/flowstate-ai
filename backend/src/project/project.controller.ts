import { Body, Controller, Post, Sse } from '@nestjs/common';
import { Observable } from 'rxjs';
import { ProjectService } from './project.service';
import { sseWrap } from '../shared/sse.util';

@Controller('api/project')
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Sse()
  @Post()
  invoke(
    @Body()
    body: {
      idea?: string;
      branch?: 'new' | 'existing';
      project_id?: string;
    },
  ): Observable<MessageEvent> {
    return sseWrap('Planning your project…', () =>
      this.projectService.invoke(body),
    );
  }
}
