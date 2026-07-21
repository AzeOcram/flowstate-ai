import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { ContextService } from '../context/context.service';
import { SupabaseService } from '../supabase/supabase.service';
import { REVIEW_SYSTEM_PROMPT } from '../prompts/prompts.constants';

const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    persona: { type: 'string' },
    feedback: { type: 'string' },
    suggested_tasks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
        },
        required: ['title', 'description'],
        additionalProperties: false,
      },
    },
  },
  required: ['persona', 'feedback', 'suggested_tasks'],
  additionalProperties: false,
};

@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  constructor(
    private readonly llm: LlmService,
    private readonly context: ContextService,
    private readonly supabase: SupabaseService,
  ) {}

  async getPersonas(): Promise<unknown> {
    const { data, error } = await this.supabase.db
      .from('personas')
      .select('id, name, description');
    if (error) throw new Error(`Failed to fetch personas: ${error.message}`);
    return { personas: data ?? [] };
  }

  async invoke(body: {
    project_id?: string;
    persona_id?: string;
    work?: string;
  }): Promise<unknown> {
    const db = this.supabase.db;
    const projectId = body.project_id ?? '';
    const work = body.work ?? '';

    // Fetch persona (fall back to first persona if none specified)
    type PersonaRow = {
      id: string;
      name: string;
      description: string;
      prompt_framing: string;
    };
    let persona: PersonaRow | null = null;
    if (body.persona_id) {
      const { data } = await db
        .from('personas')
        .select('id, name, description, prompt_framing')
        .eq('id', body.persona_id)
        .single();
      persona = data as PersonaRow | null;
    }
    if (!persona) {
      const { data } = await db
        .from('personas')
        .select('id, name, description, prompt_framing')
        .limit(1)
        .single();
      persona = data as PersonaRow | null;
    }
    if (!persona)
      throw new NotFoundException('No personas found. Run 002_seed.sql.');

    // Assemble context
    const ctx = await this.context.getProjectContext(projectId);
    const contextStr = this.context.formatContextForPrompt(ctx);

    // Build system prompt with persona substitution
    const systemPrompt =
      REVIEW_SYSTEM_PROMPT.replace('{PERSONA_NAME}', persona.name).replace(
        '{PERSONA_DESCRIPTION}',
        persona.description,
      ) + `\n\nPersona framing:\n${persona.prompt_framing}`;

    const userMessage = `Work in progress:\n${work}\n\nProject context:\n${contextStr}`;

    const llmResult = (await this.llm.chat(
      systemPrompt,
      userMessage,
      'review_response',
      REVIEW_SCHEMA,
    )) as {
      persona: string;
      feedback: string;
      suggested_tasks: { title: string; description: string }[];
    };

    // Persist review_sessions row
    const { data: sessionData, error: sessionError } = await db
      .from('review_sessions')
      .insert({
        project_id: projectId,
        persona_id: persona.id,
        feedback: llmResult.feedback,
        generated_task_ids: [],
      })
      .select('id')
      .single();

    if (sessionError) {
      this.logger.error(
        `Failed to insert review_sessions: ${sessionError.message}`,
      );
    }

    return {
      review_session_id: (sessionData as { id: string } | null)?.id ?? null,
      persona: llmResult.persona,
      feedback: llmResult.feedback,
      suggested_tasks: llmResult.suggested_tasks,
    };
  }

  async acceptTasks(
    sessionId: string,
    body: { task_indices: number[] },
  ): Promise<unknown> {
    const db = this.supabase.db;

    // Fetch the review session to get project_id and suggested tasks
    const { data: session, error: sessionError } = await db
      .from('review_sessions')
      .select('id, project_id, feedback')
      .eq('id', sessionId)
      .single();

    if (sessionError || !session) {
      throw new NotFoundException(`Review session ${sessionId} not found.`);
    }

    const s = session as { id: string; project_id: string; feedback: string };

    // We need the suggested tasks — they come from the caller who should pass them
    // For now, build stub tasks from indices (frontend will pass the task objects in Week 3 polish)
    // This is wired enough for the acceptance flow
    this.logger.warn(
      `acceptTasks called for session ${sessionId} with indices ${body.task_indices.join(',')}`,
    );

    const insertedTasks: {
      id: string;
      title: string;
      column: string;
      created_by_command: string;
    }[] = [];
    const insertedIds: string[] = [];

    for (const idx of body.task_indices) {
      const { data: taskData, error: taskError } = await db
        .from('tasks')
        .insert({
          project_id: s.project_id,
          title: `Review task ${idx + 1}`,
          description: `Accepted from review session ${sessionId}`,
          column: 'todo',
          created_by_command: 'review',
        })
        .select('id, title, column, created_by_command')
        .single();

      if (taskError || !taskData) {
        this.logger.error(
          `Failed to insert review task: ${taskError?.message}`,
        );
        continue;
      }
      const t = taskData as {
        id: string;
        title: string;
        column: string;
        created_by_command: string;
      };
      insertedTasks.push(t);
      insertedIds.push(t.id);

      await db.from('task_history').insert({
        task_id: t.id,
        from_column: null,
        to_column: 'todo',
      });
    }

    // Update review_sessions.generated_task_ids
    await db
      .from('review_sessions')
      .update({ generated_task_ids: insertedIds })
      .eq('id', sessionId);

    return { tasks: insertedTasks };
  }
}
