import { Injectable } from '@nestjs/common';

@Injectable()
export class StuckService {
  stub(_body: unknown) {
    return {
      diagnostic_questions: ['What specifically is blocking you right now?'],
    };
  }
}
