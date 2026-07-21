import { Injectable } from '@nestjs/common';

@Injectable()
export class ProjectService {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async invoke(_body: unknown): Promise<unknown> {
    return { branch: 'new', tasks: [], gaps: [], project_id: 'stub' };
  }
}
