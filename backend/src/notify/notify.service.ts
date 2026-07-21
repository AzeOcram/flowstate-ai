import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class NotifyService {
  private readonly logger = new Logger(NotifyService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async schedule(body: {
    task_id?: string;
    scheduled_time?: string;
  }): Promise<unknown> {
    const db = this.supabase.db;
    const taskId = body.task_id;
    const scheduledTime = body.scheduled_time;

    // Validate task_id
    if (!taskId) {
      throw new BadRequestException('task_id is required.');
    }
    const { data: task, error: taskError } = await db
      .from('tasks')
      .select('id')
      .eq('id', taskId)
      .single();
    if (taskError || !task) {
      throw new NotFoundException(`Task ${taskId} not found.`);
    }

    // Validate scheduled_time is in the future
    if (!scheduledTime) {
      throw new BadRequestException('scheduled_time is required (ISO 8601).');
    }
    const scheduledDate = new Date(scheduledTime);
    if (isNaN(scheduledDate.getTime())) {
      throw new BadRequestException(
        'scheduled_time is not a valid ISO 8601 date.',
      );
    }
    const now = new Date();
    if (scheduledDate <= now) {
      throw new BadRequestException('scheduled_time must be in the future.');
    }

    // Insert reminder row
    const { data: reminder, error: reminderError } = await db
      .from('reminders')
      .insert({
        task_id: taskId,
        scheduled_time: scheduledDate.toISOString(),
        delivery_status: 'pending',
      })
      .select('id, scheduled_time, delivery_status')
      .single();

    if (reminderError || !reminder) {
      throw new Error(
        `Failed to create reminder: ${reminderError?.message ?? 'unknown'}`,
      );
    }

    const r = reminder as {
      id: string;
      scheduled_time: string;
      delivery_status: string;
    };
    const delayMs = scheduledDate.getTime() - now.getTime();

    // Schedule in-process delivery (MVP — no persistent job queue)
    setTimeout(() => {
      this.logger.log(`⏰ Delivering reminder ${r.id} for task ${taskId}`);
      void db
        .from('reminders')
        .update({ delivery_status: 'delivered' })
        .eq('id', r.id)
        .then(({ error }) => {
          if (error) {
            this.logger.error(
              `Failed to mark reminder ${r.id} delivered: ${error.message}`,
            );
          } else {
            this.logger.log(`Reminder ${r.id} marked delivered.`);
          }
        });
    }, delayMs);

    return {
      reminder_id: r.id,
      scheduled_time: r.scheduled_time,
      delivery_status: r.delivery_status,
    };
  }
}
