import { useRef, useState } from 'react';
import { streamCommand } from '../../api/streamCommand';
import { apiScheduleNotify, apiStuckRespond } from '../../api/commands';
import type { Task, ProjectResponse, StuckStage1Response, ReviewResponse } from '../../api/types';

type Role = 'user' | 'assistant';

interface Message {
  id: number;
  role: Role;
  text: string;
  /** Quick-reply buttons to show under this message */
  quickReplies?: string[];
  /** Session token waiting for quick-reply answer */
  stuckSessionToken?: string;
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
  onProjectCreated: (id: string) => void;
  onTasksChange: (tasks: Task[]) => void;
  onNewProject: () => void;
}

export default function ChatPanel({
  projectId,
  onProjectCreated,
  onTasksChange,
  onNewProject,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: 'assistant',
      text: 'Welcome to FlowState AI! Try a command:\n`/project` · `/stuck` · `/review` · `/notify`',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const nextIdRef = useRef(1);

  function addMessage(msg: Omit<Message, 'id'>) {
    const id = nextIdRef.current++;
    setMessages((prev) => [...prev, { id, ...msg }]);
    return id;
  }

  function updateMessage(id: number, updates: Partial<Message>) {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    addMessage({ role: 'user', text });
    setInput('');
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
      });
      setLoading(false);
      return;
    }

    try {
      await dispatchCommand(command, rest);
    } finally {
      setLoading(false);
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
            });
          }
        });
        break;
      }

      case '/review': {
        // For now, prompt for work text; full persona picker handled in Sub-Task 5
        const thinkingId = addMessage({ role: 'assistant', text: '⏳ Generating feedback…' });
        await streamCommand(
          '/api/review',
          { project_id: projectId ?? undefined, work: rest },
          (event) => {
            if (event.type === 'thinking') {
              updateMessage(thinkingId, {
                text: `⏳ ${(event.payload as { message: string }).message}`,
              });
            } else if (event.type === 'result') {
              const data = event.payload as ReviewResponse;
              updateMessage(thinkingId, {
                text:
                  `**[${data.persona}]** ${data.feedback}` +
                  (data.suggested_tasks.length > 0
                    ? `\n\n💡 Suggested tasks:\n${data.suggested_tasks.map((t) => `• ${t.title}`).join('\n')}`
                    : ''),
              });
            } else if (event.type === 'error') {
              updateMessage(thinkingId, {
                text: `⚠️ ${(event.payload as { message: string }).message}`,
              });
            }
          },
        );
        break;
      }

      case '/notify': {
        try {
          const data = await apiScheduleNotify({
            task_id: projectId ?? undefined,
            scheduled_time: rest,
          });
          addMessage({
            role: 'assistant',
            text: `⏰ Reminder set for ${data.scheduled_time} · status: ${data.delivery_status}`,
          });
        } catch {
          addMessage({ role: 'assistant', text: '⚠️ Failed to schedule reminder.' });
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
      addMessage({ role: 'assistant', text: '⚠️ Failed to get diagnosis response.' });
    } finally {
      setLoading(false);
    }
    // Remove quick-reply buttons from the question message
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id ? { ...m, quickReplies: undefined, stuckSessionToken: undefined } : m,
      ),
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-white flex items-center justify-between">
        <div>
          <h1 className="text-base font-semibold text-gray-900">FlowState AI</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            {projectId ? `Project active` : 'No project — run /project to start'}
          </p>
        </div>
        {projectId && (
          <button
            onClick={onNewProject}
            className="text-xs text-gray-400 hover:text-red-500 transition-colors"
          >
            New project
          </button>
        )}
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((msg) => (
          <div key={msg.id}>
            <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>
            </div>
            {/* Quick-reply buttons for /stuck diagnostic questions */}
            {msg.quickReplies && msg.quickReplies.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2 pl-1">
                {msg.quickReplies.map((r) => (
                  <button
                    key={r}
                    onClick={() => handleQuickReply(msg, r)}
                    disabled={loading}
                    className="rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 transition-colors"
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm text-gray-400">
              Thinking…
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="px-4 py-3 border-t border-gray-200 bg-white">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="/project · /stuck · /review · /notify"
            disabled={loading}
            className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 bg-gray-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors"
          >
            Send
          </button>
        </div>
        <p className="mt-1.5 text-xs text-gray-400">
          Commands: /project · /stuck · /review · /notify
        </p>
      </form>
    </div>
  );
}
