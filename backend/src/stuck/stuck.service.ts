import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { LlmService } from '../llm/llm.service';
import { ContextService } from '../context/context.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  STUCK_STAGE1_SYSTEM_PROMPT,
  STUCK_STAGE2_SYSTEM_PROMPT,
} from '../prompts/prompts.constants';

const VALID_BLOCK_TYPES = [
  'overwhelm',
  'boredom',
  'fear',
  'no_direction',
] as const;
type BlockType = (typeof VALID_BLOCK_TYPES)[number];

const STAGE1_SCHEMA = {
  type: 'object',
  properties: {
    diagnostic_questions: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['diagnostic_questions'],
  additionalProperties: false,
};

const STAGE2_SCHEMA = {
  type: 'object',
  properties: {
    block_type: { type: 'string', enum: [...VALID_BLOCK_TYPES] },
    response: { type: 'string' },
  },
  required: ['block_type', 'response'],
  additionalProperties: false,
};

interface Stage1Session {
  project_id: string;
  task_id?: string;
  questions_asked: string[];
  ttl: ReturnType<typeof setTimeout>;
}

@Injectable()
export class StuckService {
  private readonly logger = new Logger(StuckService.name);
  private readonly sessions = new Map<string, Stage1Session>();

  constructor(
    private readonly llm: LlmService,
    private readonly context: ContextService,
    private readonly supabase: SupabaseService,
  ) {}

  async stage1(body: {
    project_id?: string;
    task_id?: string;
  }): Promise<unknown> {
    const projectId = body.project_id ?? '';
    const taskId = body.task_id;

    // Assemble context
    const ctx = await this.context.getProjectContext(projectId);
    const contextStr = this.context.formatContextForPrompt(ctx);

    const userMessage = `The user is stuck.${taskId ? ` Task in question: ${taskId}.` : ''}\nProject context:\n${contextStr}`;

    const llmResult = (await this.llm.chat(
      STUCK_STAGE1_SYSTEM_PROMPT,
      userMessage,
      'stuck_stage1_response',
      STAGE1_SCHEMA,
    )) as { diagnostic_questions: string[] };

    // Store session with 10-minute TTL
    const token = randomUUID();
    const ttl = setTimeout(() => this.sessions.delete(token), 10 * 60 * 1000);
    this.sessions.set(token, {
      project_id: projectId,
      task_id: taskId,
      questions_asked: llmResult.diagnostic_questions,
      ttl,
    });

    return {
      stage: 1,
      diagnostic_questions: llmResult.diagnostic_questions,
      session_token: token,
    };
  }

  async stage2(body: {
    session_token: string;
    answers: string[];
  }): Promise<unknown> {
    const session = this.sessions.get(body.session_token);
    if (!session) {
      throw new NotFoundException(
        'Session token not found or expired. Please run /stuck again.',
      );
    }

    const db = this.supabase.db;

    // Clear session
    clearTimeout(session.ttl);
    this.sessions.delete(body.session_token);

    // Assemble context again for Stage 2
    const ctx = await this.context.getProjectContext(session.project_id);
    const contextStr = this.context.formatContextForPrompt(ctx);

    const answersStr = body.answers.join('; ');
    const systemPrompt = STUCK_STAGE2_SYSTEM_PROMPT.replace(
      '{BLOCK_TYPE}',
      'unknown (to be classified)',
    ).replace('{ANSWERS}', answersStr);

    const userMessage = `User answers to diagnostic questions: ${answersStr}\nProject context:\n${contextStr}`;

    const llmResult = (await this.llm.chat(
      systemPrompt,
      userMessage,
      'stuck_stage2_response',
      STAGE2_SCHEMA,
    )) as { block_type: string; response: string };

    // Validate block_type enum
    if (!VALID_BLOCK_TYPES.includes(llmResult.block_type as BlockType)) {
      throw new Error(`Invalid block_type from LLM: ${llmResult.block_type}`);
    }

    // Persist diagnosis_sessions row
    const { data, error } = await db
      .from('diagnosis_sessions')
      .insert({
        project_id: session.project_id,
        task_id: session.task_id ?? null,
        questions_asked: session.questions_asked,
        answers: body.answers,
        block_type: llmResult.block_type,
        response_given: llmResult.response,
      })
      .select('id')
      .single();

    if (error) {
      this.logger.error(
        `Failed to insert diagnosis_sessions: ${error.message}`,
      );
    }

    return {
      block_type: llmResult.block_type,
      response: llmResult.response,
      session_id: (data as { id: string } | null)?.id ?? null,
    };
  }
}
