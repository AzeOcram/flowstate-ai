import { Injectable, Logger } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { SupabaseService } from '../supabase/supabase.service';
import { ProjectService } from '../project/project.service';

const INTENT_SCHEMA = {
  type: 'object',
  properties: {
    intent: {
      type: 'string',
      enum: ['greeting', 'project', 'stuck', 'review', 'notify', 'general'],
      description: 'The classified intent of the user message',
    },
    idea: {
      type: 'string',
      description: 'If intent is project, extract the project idea here',
    },
    reply: {
      type: 'string',
      description:
        'If intent is greeting or general, provide a conversational reply here',
    },
  },
  required: ['intent'],
  additionalProperties: false,
};

const INTENT_PROMPT = `You are FlowState AI, an agentic coding assistant and project manager. 
Classify the user's input into one of these intents:
- 'greeting': User says hi/hello. (Provide a welcoming reply asking if they want to start a project)
- 'project': User wants to create a new project, feature, or describes an idea to build.
- 'stuck': User is stuck, overwhelmed, or has a bug.
- 'review': User wants feedback on their code or work.
- 'notify': User wants to set a reminder.
- 'general': Any other question or conversation. (Provide a helpful reply)
`;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly llm: LlmService,
    private readonly supabase: SupabaseService,
    private readonly projectService: ProjectService,
  ) {}

  async getHistory(projectId?: string) {
    let query = this.supabase.db
      .from('chat_messages')
      .select('*')
      .order('created_at', { ascending: true });
    if (projectId) {
      query = query.eq('project_id', projectId);
    } else {
      query = query.is('project_id', null);
    }
    const { data } = await query;
    return (data || []) as Record<string, any>[];
  }

  async processMessage(body: { text: string; project_id?: string }) {
    const { text, project_id: projectId } = body;

    // 1. Save user message
    await this.supabase.db.from('chat_messages').insert({
      project_id: projectId || null,
      role: 'user',
      text,
    });

    // 2. Classify intent
    const classification = (await this.llm.chat(
      INTENT_PROMPT,
      text,
      'intent_classification',
      INTENT_SCHEMA,
    )) as { intent: string; idea?: string; reply?: string };

    const responsePayload: Record<string, any> = {
      type: classification.intent,
    };
    let assistantMessageText = '';
    let metadata: Record<string, any> = {};

    switch (classification.intent) {
      case 'greeting':
      case 'general':
        assistantMessageText =
          classification.reply || 'Hello! How can I help you today?';
        responsePayload.message = assistantMessageText;
        break;

      case 'project': {
        // Generate proposed tasks without saving to DB yet
        const projectResult = await this.projectService.proposeProject({
          idea: classification.idea || text,
          project_id: projectId,
          branch: projectId ? 'existing' : 'new',
        });
        assistantMessageText = `I've planned out some tasks for: **${projectResult.title || 'Your New Project'}**. Are these tasks good for you?`;
        metadata = {
          suggestedTasks: projectResult.tasks,
          projectTitle: projectResult.title,
          projectGaps: projectResult.gaps,
          project_id: projectResult.project_id,
          isProjectProposal: true,
        };
        responsePayload.message = assistantMessageText;
        responsePayload.tasks = projectResult.tasks;
        responsePayload.project_id = projectResult.project_id;
        break;
      }

      case 'stuck':
        responsePayload.message =
          "Let's figure out what's blocking you. I'm going to start a diagnosis session.";
        responsePayload.action = 'TRIGGER_STUCK';
        break;

      case 'review':
        responsePayload.message =
          'You want some feedback! Let me fetch the available personas for you.';
        responsePayload.action = 'TRIGGER_REVIEW';
        break;

      case 'notify':
        responsePayload.message =
          'To set a reminder, please use the /notify command with a specific time.';
        responsePayload.action = 'TRIGGER_NOTIFY';
        break;

      default:
        assistantMessageText = `I see you want to use the ${classification.intent} feature!`;
        responsePayload.message = assistantMessageText;
        break;
    }

    // 3. Save assistant message
    const { data: aiMsg } = await this.supabase.db
      .from('chat_messages')
      .insert({
        project_id: projectId || null,
        role: 'assistant',
        text: assistantMessageText || responsePayload.message,
        metadata,
      })
      .select('id')
      .single();

    responsePayload.messageId = (aiMsg as Record<string, unknown> | null)
      ?.id as string | undefined;
    responsePayload.metadata = metadata;

    return responsePayload;
  }

  async clearHistory(projectId?: string) {
    let query = this.supabase.db.from('chat_messages').delete();
    if (projectId) {
      query = query.eq('project_id', projectId);
    } else {
      query = query.is('project_id', null);
    }
    const { error } = await query;
    if (error) {
      this.logger.error(`Failed to clear history: ${error.message}`);
      throw new Error('Failed to clear history');
    }
    return { success: true };
  }
}
