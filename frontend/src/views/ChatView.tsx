import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { streamCommand } from '../api/streamCommand';
import {
  apiScheduleNotify,
  apiStuckRespond,
  apiGetPersonas,
  apiAcceptReviewTasks,
} from '../api/commands';
import type { Task, ProjectResponse, StuckStage1Response, ReviewResponse } from '../api/types';
import { Sparkles, Send } from 'lucide-react';
import CommandBar from '../components/chat/CommandBar';

type Role = 'user' | 'assistant';

interface Message {
  id: number;
  role: Role;
  text: string;
  isError?: boolean;
  quickReplies?: string[];
  stuckSessionToken?: string;
  reviewSessionId?: string;
  reviewPersonas?: { id: string; name: string }[];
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

export default function ChatView() {
  const navigate = useNavigate();
  const projectId = localStorage.getItem('flowstate_project_id');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: 'assistant',
      text: 'Welcome to FlowState AI! Try a command from the bottom bar to get started.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const nextIdRef = useRef(1);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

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
        text: '⚠️ Run `/project <idea>` first or select a project from the sidebar.',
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
              if (data.project_id) {
                localStorage.setItem('flowstate_project_id', data.project_id);
                window.dispatchEvent(new CustomEvent('projectCreated'));
              }
              updateMessage(thinkingId, {
                text: `✅ Project created! **${data.tasks.length} tasks** generated.\n\nRedirecting to your board...`,
              });
              setTimeout(() => {
                navigate(`/board/${data.project_id || projectId}`);
              }, 2000);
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
            updateMessage(thinkingId, {
              text: data.diagnostic_questions.join('\n'),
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
            task_id: projectId ?? undefined,
            scheduled_time: rest,
          });
          addMessage({ role: 'assistant', text: `⏰ Reminder set for ${data.scheduled_time}` });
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
      await apiAcceptReviewTasks(msg.reviewSessionId, { suggested_tasks: msg.suggestedTasks });
      addMessage({ role: 'assistant', text: `✅ Accepted tasks and added them to your project.` });
      setTimeout(() => {
        navigate(`/board/${projectId}`);
      }, 1500);
    } catch {
      addMessage({ role: 'assistant', text: '⚠️ Failed to accept tasks.', isError: true });
    } finally {
      setLoading(false);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, suggestedTasks: undefined } : m)),
      );
    }
  }

  return (
    <div className="flex flex-col h-full bg-brand-bg text-white">
      {/* Header */}
      <div className="flex-shrink-0 h-16 border-b border-brand-border flex items-center px-6 bg-brand-surface">
        <Sparkles className="text-brand-primary mr-3" />
        <h1 className="text-lg font-semibold tracking-wide">AI Assistant</h1>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-6 lg:px-48 py-8 space-y-6" ref={scrollRef}>
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl p-4 text-sm whitespace-pre-wrap leading-relaxed shadow-md ${
                msg.role === 'user'
                  ? 'bg-brand-primary text-white rounded-br-sm'
                  : msg.isError
                    ? 'bg-red-500/10 border border-red-500/20 text-red-200 rounded-bl-sm'
                    : 'bg-brand-surface-hover border border-brand-border text-gray-200 rounded-bl-sm'
              }`}
            >
              {msg.text}

              {/* Quick Replies */}
              {msg.quickReplies && msg.quickReplies.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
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

              {/* Review Personas */}
              {msg.reviewPersonas && msg.reviewPersonas.length > 0 && (
                <div className="flex flex-col gap-2 mt-4">
                  {msg.reviewPersonas.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handlePersonaSelect(msg, p.id)}
                      disabled={loading}
                      className="text-left rounded-lg border border-brand-primary/30 bg-brand-primary/10 px-4 py-3 text-brand-primary hover:bg-brand-primary/20 disabled:opacity-50 transition-colors"
                    >
                      <span className="font-semibold block">{p.name}</span>
                      <span className="text-gray-400 font-normal mt-1 block text-xs">
                        {p.description}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Review Tasks */}
              {msg.suggestedTasks && msg.suggestedTasks.length > 0 && (
                <div className="mt-4">
                  <div className="bg-brand-bg rounded-xl border border-brand-border p-4 space-y-2 mb-4">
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
                    className="w-full py-2.5 bg-green-500/20 text-green-400 border border-green-500/30 rounded-xl font-medium hover:bg-green-500/30 transition-colors text-sm"
                  >
                    Accept Tasks to Board
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Input Area */}
      <div className="flex-shrink-0 bg-brand-surface border-t border-brand-border px-6 lg:px-48 py-4 pb-8">
        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a slash command or message..."
            disabled={loading}
            className="flex-1 rounded-xl border border-brand-border bg-brand-bg px-5 py-4 text-[15px] text-white focus:outline-none focus:border-brand-primary disabled:opacity-50 transition-colors shadow-inner"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-xl bg-brand-primary px-6 py-4 font-medium text-white hover:bg-brand-primary-hover disabled:opacity-40 transition-colors flex items-center justify-center"
          >
            <Send size={20} />
          </button>
        </form>
        <div className="mt-4 flex justify-center">
          <CommandBar onCommandSelect={handleDirectCommand} disabled={loading} />
        </div>
      </div>
    </div>
  );
}
