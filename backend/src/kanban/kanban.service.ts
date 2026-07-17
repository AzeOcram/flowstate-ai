import { Injectable } from '@nestjs/common';

@Injectable()
export class KanbanService {
  stubGetProject(id: string) {
    return {
      id,
      name: 'stub project',
      tasks: [],
      sessions: [],
    };
  }

  stubMoveColumn(id: string, body: { column?: string }) {
    return {
      task_id: id,
      column: body.column ?? 'in_progress',
    };
  }
}
