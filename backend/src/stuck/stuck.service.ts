import { Injectable } from '@nestjs/common';

@Injectable()
export class StuckService {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  stub(_body: unknown) {
    return {
      diagnostic_questions: ['What specifically is blocking you right now?'],
    };
  }
}
