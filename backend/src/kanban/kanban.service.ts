import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

const VALID_COLUMNS = ['todo', 'in_progress', 'stuck', 'done'] as const;
type ColumnId = (typeof VALID_COLUMNS)[number];

@Injectable()
export class KanbanService {
  constructor(private readonly supabase: SupabaseService) {}

  async getProjects(): Promise<unknown> {
    const db = this.supabase.db;
    const { data: projects, error } = await db
      .from('projects')
      .select('id, name, state, created_at')
      .eq('user_id', '00000000-0000-0000-0000-000000000001') // demo user
      .order('created_at', { ascending: false });

    if (error) {
      throw new BadRequestException('Failed to fetch projects');
    }
    return { projects: projects ?? [] };
  }

  async getProject(id: string): Promise<unknown> {
    const db = this.supabase.db;

    const { data: project, error: projectError } = await db
      .from('projects')
      .select('id, name, state')
      .eq('id', id)
      .single();

    if (projectError || !project) {
      throw new NotFoundException(`Project ${id} not found.`);
    }

    const { data: tasks } = await db
      .from('tasks')
      .select(
        'id, title, description, column, created_by_command, created_at, category, progress, position, diagnosis_sessions!tasks_diagnosis_session_id_fk(block_type)',
      )
      .eq('project_id', id)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });

    const p = project as { id: string; name: string };

    return {
      id: p.id,
      name: p.name,

      tasks: tasks ?? [],
      sessions: [],
    };
  }

  async moveColumn(
    id: string,
    body: { column?: string; position?: number },
  ): Promise<unknown> {
    const db = this.supabase.db;
    const newColumn = body.column as ColumnId | undefined;

    if (!newColumn || !VALID_COLUMNS.includes(newColumn)) {
      throw new BadRequestException(
        `column must be one of: ${VALID_COLUMNS.join(', ')}`,
      );
    }

    // Fetch current column for task_history from_column

    const { data: task, error: fetchError } = await db
      .from('tasks')
      .select('id, column')
      .eq('id', id)
      .single();

    if (fetchError || !task) {
      throw new NotFoundException(`Task ${id} not found.`);
    }

    const t = task as { column: string };
    const fromColumn = t.column;

    // Update task column and position
    const { error: updateError } = await db
      .from('tasks')
      .update({
        column: newColumn,
        ...(body.position !== undefined && { position: body.position }),
      })
      .eq('id', id);

    if (updateError) {
      throw new Error(`Failed to update task column: ${updateError.message}`);
    }

    // Append task_history (append-only — never update/delete this table)
    await db.from('task_history').insert({
      task_id: id,
      from_column: fromColumn,
      to_column: newColumn,
    });

    return { task_id: id, column: newColumn };
  }
}
