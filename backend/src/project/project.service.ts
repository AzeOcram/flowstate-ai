import { Injectable } from '@nestjs/common';

@Injectable()
export class ProjectService {
  stub(_body: unknown) {
    return {
      branch: 'new',
      tasks: [],
      gaps: [],
    };
  }
}
