import { Injectable, Logger } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { ContextService } from '../context/context.service';
import { SupabaseService } from '../supabase/supabase.service';
import { PROJECT_SYSTEM_PROMPT } from '../prompts/prompts.constants';

const PROJECT_SCHEMA = {
  type: 'object',
  properties: {
    branch: { type: 'string', enum: ['new', 'existing'] },
    title: {
      type: 'string',
      description: 'A concise 2-5 word summary title for the project',
    },
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Planning', 'Writing', 'Reviewing'],
          },
        },
        required: ['title', 'description', 'category'],
        additionalProperties: false,
      },
    },
    gaps: {
      type: 'array',
      items: {
        type: 'object',
        properties: { description: { type: 'string' } },
        required: ['description'],
        additionalProperties: false,
      },
    },
  },
  required: ['branch', 'tasks', 'gaps'],
  additionalProperties: false,
};

@Injectable()
export class ProjectService {
  private readonly logger = new Logger(ProjectService.name);

  constructor(
    private readonly llm: LlmService,
    private readonly context: ContextService,
    private readonly supabase: SupabaseService,
  ) {}

  async proposeProject(body: {
    idea?: string;
    branch?: 'new' | 'existing';
    project_id?: string;
  }) {
    const db = this.supabase.db;
    const idea = body.idea ?? '';
    const branch = body.branch ?? 'new';

    // 1. Create project row if not provided or if provided but deleted
    let projectId = body.project_id;
    let needsCreation = !projectId;

    if (projectId) {
      const { data: existingProject } = await db
        .from('projects')
        .select('id')
        .eq('id', projectId)
        .single();
      if (!existingProject) {
        needsCreation = true;
      }
    }

    if (needsCreation) {
      const projectName = idea.slice(0, 60) || 'Untitled Project';

      const { data, error } = await db
        .from('projects')
        .insert({
          user_id: '00000000-0000-0000-0000-000000000001', // demo user (seed)
          name: projectName,
          state: 'active',
        })
        .select('id')
        .single();
      if (error || !data) {
        throw new Error(
          `Failed to create project: ${error?.message ?? 'unknown'}`,
        );
      }
      projectId = data.id as string;
    }

    // 2. Assemble context
    const ctx = await this.context.getProjectContext(projectId as string);
    const contextStr = this.context.formatContextForPrompt(ctx);

    // 3. Build user message
    const userMessage = `Branch: ${branch}\nIdea: ${idea}\nContext:\n${contextStr}`;

    // 4. Call LLM
    const llmResult = (await this.llm.chat(
      PROJECT_SYSTEM_PROMPT,
      userMessage,
      'project_response',
      PROJECT_SCHEMA,
    )) as {
      branch: string;
      title?: string;
      tasks: { title: string; description: string; category: string }[];
      gaps: { description: string }[];
    };

    // Validate: new branch must produce at least one task
    if (branch === 'new' && llmResult.tasks.length === 0) {
      throw new Error(
        'LLM returned no tasks for a new project. Please try again.',
      );
    }

    if (llmResult.title) {
      await db
        .from('projects')
        .update({ name: llmResult.title })
        .eq('id', projectId);
    }

    return {
      branch: llmResult.branch,
      title: llmResult.title,
      tasks: llmResult.tasks.map((t) => ({ ...t, project_id: projectId })),
      gaps: llmResult.gaps,
      project_id: projectId,
    };
  }

  async acceptProjectTasks(projectId: string, tasks: Record<string, any>[]) {
    const db = this.supabase.db;
    const insertedTasks: Record<string, any>[] = [];

    for (const t of tasks) {
      const { data: taskData, error: taskError } = await db
        .from('tasks')
        .insert({
          project_id: projectId,
          title: t.title,
          description: t.description ?? null,
          column: 'todo',
          created_by_command: 'project',
          category: t.category || 'Planning',
        })
        .select('id, title, description, column, created_by_command, category')
        .single();

      if (taskError || !taskData) {
        this.logger.error(
          `Failed to insert task "${t.title}": ${taskError?.message}`,
        );
        continue;
      }

      const task = taskData;
      insertedTasks.push(task);

      // Append task_history row (initial placement)
      await db.from('task_history').insert({
        task_id: task.id,
        from_column: null,
        to_column: 'todo',
      });
    }

    return {
      tasks: insertedTasks,
      project_id: projectId,
    };
  }
}
