import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export interface ProjectContext {
  tasks: {
    id: string;
    title: string;
    description: string | null;
    column: string;
    created_by_command: string;
    created_at: string;
  }[];
  taskHistory: {
    task_id: string;
    from_column: string | null;
    to_column: string;
    changed_at: string;
  }[];
  diagnosisSessions: {
    id: string;
    task_id: string | null;
    questions_asked: string[];
    answers: string[];
    block_type: string;
    response_given: string;
    created_at: string;
  }[];
  reviewSessions: {
    id: string;
    task_id: string | null;
    persona_id: string;
    feedback: string;
    created_at: string;
  }[];
  chatHistory: {
    role: string;
    text: string;
    metadata: any;
    created_at: string;
  }[];
}

@Injectable()
export class ContextService {
  constructor(private readonly supabase: SupabaseService) {}

  /**
   * Pull all project state from Supabase needed to assemble a prompt context.
   * task_history is capped at the 50 most recent entries to control token usage.
   */
  async getProjectContext(projectId: string): Promise<ProjectContext> {
    const db = this.supabase.db;

    const [tasksRes, historyRes, diagnosisRes, reviewRes, chatRes] =
      await Promise.all([
        db
          .from('tasks')
          .select(
            'id, title, description, column, created_by_command, created_at',
          )
          .eq('project_id', projectId)
          .order('created_at', { ascending: true }),

        db
          .from('task_history')
          .select('task_id, from_column, to_column, changed_at')
          .in(
            'task_id',
            // sub-select task IDs for this project; fall back to empty array if no tasks yet
            (
              await db.from('tasks').select('id').eq('project_id', projectId)
            ).data?.map((t: { id: string }) => t.id) ?? [],
          )
          .order('changed_at', { ascending: false })
          .limit(50),

        db
          .from('diagnosis_sessions')
          .select(
            'id, task_id, questions_asked, answers, block_type, response_given, created_at',
          )
          .eq('project_id', projectId)
          .order('created_at', { ascending: false }),

        db
          .from('review_sessions')
          .select('id, task_id, persona_id, feedback, created_at')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false }),

        db
          .from('chat_messages')
          .select('role, text, metadata, created_at')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

    return {
      tasks: tasksRes.data ?? [],
      taskHistory: historyRes.data ?? [],
      diagnosisSessions: diagnosisRes.data ?? [],
      reviewSessions: reviewRes.data ?? [],
      chatHistory: chatRes.data?.reverse() ?? [], // Reverse so oldest is first
    };
  }

  /**
   * Serialise the context into a compact string for injection into the user
   * message. Intentionally compact — do not pretty-print large sub-arrays.
   */
  formatContextForPrompt(ctx: ProjectContext): string {
    const lines: string[] = [];

    if (ctx.tasks.length > 0) {
      lines.push(
        `Current tasks (${ctx.tasks.length}): ` +
          ctx.tasks.map((t) => `[${t.column}] ${t.title}`).join(' | '),
      );
    }

    if (ctx.taskHistory.length > 0) {
      lines.push(
        `Recent task moves (${ctx.taskHistory.length}): ` +
          ctx.taskHistory
            .slice(0, 10)
            .map(
              (h) =>
                `${h.from_column ?? 'created'}→${h.to_column} at ${h.changed_at}`,
            )
            .join(', '),
      );
    }

    if (ctx.diagnosisSessions.length > 0) {
      const last = ctx.diagnosisSessions[0];
      lines.push(
        `Last stuck diagnosis: block_type=${last.block_type}, response="${last.response_given.slice(0, 120)}..."`,
      );
    }

    if (ctx.reviewSessions.length > 0) {
      lines.push(`Prior review sessions: ${ctx.reviewSessions.length}`);
    }

    if (ctx.chatHistory.length > 0) {
      lines.push(`\nRecent Chat Context:\n---`);
      ctx.chatHistory.forEach((msg) => {
        lines.push(`${msg.role.toUpperCase()}: ${msg.text}`);
        const meta = msg.metadata as Record<string, unknown> | undefined;
        if (meta?.suggestedTasks) {
          const tasks = meta.suggestedTasks as
            Record<string, unknown>[] | undefined;
          const suggested = Array.isArray(tasks)
            ? tasks
                .map((t) => `- ${(t.title as string) || 'Untitled'}`)
                .join('\n')
            : '';
          lines.push(`Tasks proposed:\n${suggested}`);
        }
      });
      lines.push(`---`);
    }

    return lines.length > 0 ? lines.join('\n') : 'No prior project context.';
  }
}
