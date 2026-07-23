import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class TasksService {
  constructor(private readonly supabase: SupabaseService) {}

  async createTask(body: {
    project_id: string;
    title: string;
    description?: string;
    column?: string;
    category?: string;
  }) {
    const db = this.supabase.db;
    const { data, error } = await db
      .from('tasks')
      .insert({
        project_id: body.project_id,
        title: body.title,
        description: body.description ?? null,
        column: body.column || 'todo',
        created_by_command: 'manual',
        category: body.category || 'General',
      })
      .select(
        'id, title, description, column, created_by_command, category, progress, position, created_at',
      )
      .single();

    if (error || !data) {
      throw new BadRequestException(`Failed to create task: ${error?.message}`);
    }

    await db.from('task_history').insert({
      task_id: data.id,
      from_column: null,
      to_column: data.column,
    });

    return data;
  }

  async updateTask(
    id: string,
    body: {
      title?: string;
      description?: string;
      category?: string;
      progress?: number;
    },
  ) {
    const db = this.supabase.db;
    const { data, error } = await db
      .from('tasks')
      .update({
        ...(body.title !== undefined && { title: body.title }),
        ...(body.description !== undefined && {
          description: body.description,
        }),
        ...(body.category !== undefined && { category: body.category }),
        ...(body.progress !== undefined && { progress: body.progress }),
      })
      .eq('id', id)
      .select(
        'id, title, description, column, created_by_command, category, progress, position, created_at',
      )
      .single();

    if (error || !data) {
      throw new BadRequestException(`Failed to update task: ${error?.message}`);
    }
    return data;
  }

  async deleteTask(id: string) {
    const db = this.supabase.db;
    const { error } = await db.from('tasks').delete().eq('id', id);
    if (error) {
      throw new BadRequestException(`Failed to delete task: ${error.message}`);
    }
    return { success: true };
  }
}
