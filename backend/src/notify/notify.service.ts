import { Injectable } from '@nestjs/common';

@Injectable()
export class NotifyService {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  stub(_body: unknown) {
    return {
      reminder_id: 'stub-uuid',
      scheduled_time: '2026-01-01T00:00:00Z',
      delivery_status: 'pending',
    };
  }
}
