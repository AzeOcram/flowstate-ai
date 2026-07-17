import { Injectable } from '@nestjs/common';

@Injectable()
export class ProjectService {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  stub(_body: unknown) {
    return {
      branch: 'new',
      tasks: [],
      gaps: [],
    };
  }
}
