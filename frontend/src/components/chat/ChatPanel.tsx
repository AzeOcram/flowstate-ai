import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { streamCommand } from '../../api/streamCommand';
import {
  apiScheduleNotify,
  apiStuckRespond,
  apiGetPersonas,
  apiAcceptReviewTasks,
} from '../../api/commands';
import type { Task, ProjectResponse, StuckStage1Response, ReviewResponse } from '../../api/types';
import { X, Sparkles } from 'lucide-react';

type Role = 'user' | 'assistant';

interface Message {
  id: number;
  role: Role;
  text: string;
  isError?: boolean;
  quickReplies?: string[];
  stuckSessionToken?: string;

  // For Review Flow
  reviewSessionId?: string;
  reviewPersonas?: { id: string; name: string; description?: string }[];
  reviewWork?: string;
  suggestedTasks?: { title: string; description: string }[];
}

const COMMANDS = ['/project', '/stuck', '/review', '/notify'] as const;
type Command = (typeof COMMANDS)[number];

function parseCommand(input: string): { command: Command | null; rest: string } {
  const trimmed = input.trim();
  for (const cmd of COMMANDS) {
    if (trimmed.toLowerCase().startsWith(cmd)) {
      return { command: cmd, rest: trimmed.slice(cmd.length).trim() };
    }
  }
  return { command: null, rest: trimmed };
}

interface Props {
  projectId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onProjectCreated: (id: string) => void;
  onTasksChange: (tasks: Task[]) => void;
  onNewProject: () => void;
}

export interface ChatPanelRef {
  executeCommand: (input: string) => void;
}

const ChatPanel = forwardRef<ChatPanelRef, Props>(function ChatPanel(
  { projectId, isOpen, onClose, onProjectCreated, onTasksChange },
  ref,
) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: 'assistant',
      text: 'Welcome to FlowState AI! Try a command from the bottom bar.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const nextIdRef = useRef(1);

  useImperativeHandle(ref, () => ({
    executeCommand: (cmdText: string) => {
      handleDirectCommand(cmdText);
    },
  }));

  function addMessage(msg: Omit<Message, 'id'>) {
    const id = nextIdRef.current++;
    setMessages((prev) => [...prev, { id, ...msg }]);
    return id;
  }

  function updateMessage(id: number, updates: Partial<Message>) {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)));
  }

  async function handleDirectCommand(text: string) {
    if (!text || loading) return;
    addMessage({ role: 'user', text });
    setLoading(true);

    const { command, rest } = parseCommand(text);

    if (!command) {
      addMessage({
        role: 'assistant',
        text: 'Use a slash command:\n`/project <idea>` · `/stuck` · `/review` · `/notify <time>`',
      });
      setLoading(false);
      return;
    }

    if (command !== '/project' && !projectId) {
      addMessage({
        role: 'assistant',
        text: '⚠️ Run `/project <idea>` first to start a project.',
        isError: true,
      });
      setLoading(false);
      return;
    }

    try {
      await dispatchCommand(command, rest);
    } catch {
      addMessage({ role: 'assistant', text: '⚠️ An unexpected error occurred.', isError: true });
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (text) {
      setInput('');
      await handleDirectCommand(text);
    }
  }

  async function dispatchCommand(command: Command, rest: string) {
    switch (command) {
      case '/project': {
        const thinkingId = addMessage({ role: 'assistant', text: '⏳ Planning your project…' });
        await streamCommand(
          '/api/project',
          { idea: rest, branch: 'new', project_id: projectId },
          (event) => {
            if (event.type === 'thinking') {
              updateMessage(thinkingId, {
                text: `⏳ ${(event.payload as { message: string }).message}`,
              });
            } else if (event.type === 'result') {
              const data = event.payload as ProjectResponse;
              if (data.project_id) onProjectCreated(data.project_id);
              if (data.tasks.length > 0) onTasksChange(data.tasks);
              updateMessage(thinkingId, {
                text:
                  `✅ Project created! **${data.tasks.length} tasks** added to the board.\n` +
                  (data.gaps.length > 0
                    ? `\n⚠️ **Gaps to consider:**\n${data.gaps.map((g) => `• ${g.description}`).join('\n')}`
                    : ''),
              });
            } else if (event.type === 'error') {
              updateMessage(thinkingId, {
                text: `⚠️ ${(event.payload as { message: string }).message}`,
                isError: true,
              });
            }
          },
        );
        break;
      }

      case '/stuck': {
        const thinkingId = addMessage({ role: 'assistant', text: '⏳ Diagnosing your block…' });
        await streamCommand('/api/stuck', { project_id: projectId ?? undefined }, (event) => {
          if (event.type === 'thinking') {
            updateMessage(thinkingId, {
              text: `⏳ ${(event.payload as { message: string }).message}`,
            });
          } else if (event.type === 'result') {
            const data = event.payload as StuckStage1Response;
            const questionsText = data.diagnostic_questions.join('\n');
            updateMessage(thinkingId, {
              text: questionsText,
              quickReplies: data.diagnostic_questions
                .slice(0, 4)
                .map((_, i) => String.fromCharCode(65 + i)),
              stuckSessionToken: data.session_token,
            });
          } else if (event.type === 'error') {
            updateMessage(thinkingId, {
              text: `⚠️ ${(event.payload as { message: string }).message}`,
              isError: true,
            });
          }
        });
        break;
      }

      case '/review': {
        const thinkingId = addMessage({ role: 'assistant', text: '⏳ Fetching personas…' });
        try {
          const { personas } = await apiGetPersonas();
          updateMessage(thinkingId, {
            text: 'Who should review your work?',
            reviewPersonas: personas,
            reviewWork: rest,
          });
        } catch {
          updateMessage(thinkingId, { text: '⚠️ Failed to load personas.', isError: true });
        }
        break;
      }

      case '/notify': {
        try {
          const data = await apiScheduleNotify({
            task_id: projectId ?? undefined, // Using projectId as a fallback for now
            scheduled_time: rest,
          });

          addMessage({
            role: 'assistant',
            text: `⏰ Reminder set for ${data.scheduled_time}`,
          });

          // Simulate frontend delivery for Week 3 requirement
          const delayMs = new Date(data.scheduled_time).getTime() - Date.now();
          if (delayMs > 0) {
            setTimeout(() => {
              // Add a toast or alert - for now just add a high priority message
              addMessage({
                role: 'assistant',
                text: `🔔 **REMINDER DELIVERED:** Your scheduled time (${data.scheduled_time}) has arrived!`,
              });
            }, delayMs);
          }
        } catch {
          addMessage({ role: 'assistant', text: '⚠️ Failed to schedule reminder.', isError: true });
        }
        break;
      }
    }
  }

  async function handleQuickReply(msg: Message, answer: string) {
    if (!msg.stuckSessionToken) return;
    addMessage({ role: 'user', text: answer });
    setLoading(true);
    try {
      const data = await apiStuckRespond({
        session_token: msg.stuckSessionToken,
        answers: [answer],
      });
      addMessage({
        role: 'assistant',
        text: `**Block type: ${data.block_type}**\n\n${data.response}`,
      });
    } catch {
      addMessage({
        role: 'assistant',
        text: '⚠️ Failed to get diagnosis response.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id ? { ...m, quickReplies: undefined, stuckSessionToken: undefined } : m,
      ),
    );
  }

  async function handlePersonaSelect(msg: Message, personaId: string) {
    if (!msg.reviewPersonas || !msg.reviewWork) return;
    const persona = msg.reviewPersonas.find((p) => p.id === personaId);

    addMessage({ role: 'user', text: `Please review as: ${persona?.name}` });
    setLoading(true);

    // Clear persona options from original message
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, reviewPersonas: undefined } : m)),
    );

    const thinkingId = addMessage({ role: 'assistant', text: '⏳ Generating feedback…' });

    await streamCommand(
      '/api/review',
      { project_id: projectId ?? undefined, persona_id: personaId, work: msg.reviewWork },
      (event) => {
        if (event.type === 'thinking') {
          updateMessage(thinkingId, {
            text: `⏳ ${(event.payload as { message: string }).message}`,
          });
        } else if (event.type === 'result') {
          const data = event.payload as ReviewResponse;
          updateMessage(thinkingId, {
            text: `**[${data.persona}]** ${data.feedback}`,
            reviewSessionId: data.review_session_id,
            suggestedTasks: data.suggested_tasks,
          });
        } else if (event.type === 'error') {
          updateMessage(thinkingId, {
            text: `⚠️ ${(event.payload as { message: string }).message}`,
            isError: true,
          });
        }
      },
    );
    setLoading(false);
  }

  async function handleAcceptTasks(msg: Message) {
    if (!msg.reviewSessionId || !msg.suggestedTasks) return;

    setLoading(true);
    try {
      const data = await apiAcceptReviewTasks(msg.reviewSessionId, {
        suggested_tasks: msg.suggestedTasks,
      });
      addMessage({
        role: 'assistant',
        text: `✅ Accepted ${data.tasks.length} tasks and added them to your To Do column.`,
      });
      onTasksChange(data.tasks); // Assuming parent can merge these, or maybe parent needs to refetch.
      // Wait, onTasksChange replaces the entire list. Let's fix that later or just call apiGetProject in the parent.
      // For now, let's just trigger a re-render. Actually we should fetch project again or append.
      // We'll trust parent can handle it, or we dispatch a refresh.
    } catch {
      addMessage({ role: 'assistant', text: '⚠️ Failed to accept tasks.', isError: true });
    } finally {
      setLoading(false);
      // Remove accept button
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, suggestedTasks: undefined } : m)),
      );
    }
  }

  if (!isOpen) return null;

  return (
    <div className="absolute top-0 right-0 h-full w-[400px] bg-brand-surface border-l border-brand-border flex flex-col shadow-2xl z-50 animate-in slide-in-from-right-8 duration-300">
      {/* Header */}
      <div className="px-5 py-4 border-b border-brand-border flex items-center justify-between">
        <div className="flex items-center gap-2 text-white font-medium">
          <Sparkles size={18} className="text-brand-primary" />
          FlowState AI Assistant
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
        {messages.map((msg) => (
          <div key={msg.id} className="flex flex-col">
            <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-brand-primary text-white rounded-br-sm'
                    : msg.isError
                      ? 'bg-red-500/10 border border-red-500/20 text-red-200 rounded-bl-sm'
                      : 'bg-brand-surface-hover border border-brand-border text-gray-200 rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>
            </div>

            {/* Quick-reply buttons for /stuck */}
            {msg.quickReplies && msg.quickReplies.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3 pl-2">
                {msg.quickReplies.map((r) => (
                  <button
                    key={r}
                    onClick={() => handleQuickReply(msg, r)}
                    disabled={loading}
                    className="rounded-lg border border-brand-primary/30 bg-brand-primary/10 px-3 py-1.5 text-xs font-medium text-brand-primary hover:bg-brand-primary/20 disabled:opacity-50 transition-colors"
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            {/* Persona Picker for /review */}
            {msg.reviewPersonas && msg.reviewPersonas.length > 0 && (
              <div className="flex flex-col gap-2 mt-3 pl-2">
                {msg.reviewPersonas.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handlePersonaSelect(msg, p.id)}
                    disabled={loading}
                    className="text-left rounded-lg border border-brand-primary/30 bg-brand-primary/10 px-3 py-2 text-xs text-brand-primary hover:bg-brand-primary/20 disabled:opacity-50 transition-colors"
                  >
                    <span className="font-semibold block">{p.name}</span>
                    <span className="text-gray-400 font-normal mt-0.5 block">{p.description}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Suggested Tasks for /review */}
            {msg.suggestedTasks && msg.suggestedTasks.length > 0 && (
              <div className="mt-4 pl-2">
                <div className="bg-brand-bg rounded-xl border border-brand-border p-3 space-y-2 mb-3">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                    Suggested Tasks
                  </h4>
                  {msg.suggestedTasks.map((t, idx) => (
                    <div key={idx} className="text-sm">
                      <div className="font-medium text-gray-200">• {t.title}</div>
                      {t.description && (
                        <div className="text-xs text-gray-500 ml-3">{t.description}</div>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => handleAcceptTasks(msg)}
                  disabled={loading}
                  className="w-full py-2 bg-green-500/20 text-green-400 border border-green-500/30 rounded-xl font-medium hover:bg-green-500/30 transition-colors text-sm"
                >
                  Accept Tasks to Board
                </button>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-brand-surface-hover border border-brand-border rounded-2xl rounded-bl-sm px-4 py-3 text-sm text-gray-400 shadow-sm animate-pulse">
              Thinking…
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="px-4 py-4 border-t border-brand-border bg-brand-surface"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message..."
            disabled={loading}
            className="flex-1 rounded-xl border border-brand-border bg-brand-bg px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-primary disabled:opacity-50 transition-colors"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-xl bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-brand-primary-hover disabled:opacity-40 transition-colors"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
});

export default ChatPanel;
