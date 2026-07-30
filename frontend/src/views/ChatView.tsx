import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { streamCommand } from '../api/streamCommand';
import {
  apiScheduleNotify,
  apiStuckRespond,
  apiGetPersonas,
  apiAcceptReviewTasks,
  apiGetChatHistory,
  apiAcceptProjectTasks,
  apiClearHistory,
} from '../api/commands';
import type { StuckStage1Response, ReviewResponse } from '../api/types';
import { Sparkles, Send, Trash2, Eraser } from 'lucide-react';
import CommandBar from '../components/chat/CommandBar';
import { getProjects, deleteProject, type ProjectSummary } from '../api/projects';

type Role = 'user' | 'assistant' | 'system';

interface Message {
  id: string | number;
  role: Role;
  text: string;
  isError?: boolean;
  quickReplies?: string[];
  stuckSessionToken?: string;
  reviewSessionId?: string;
  reviewPersonas?: { id: string; name: string; description: string }[];
  reviewWork?: string;
  suggestedTasks?: { title: string; description: string; category?: string }[];
  isProjectProposal?: boolean;
}

interface StreamPayload {
  message?: string;
  project_id?: string;
  type?: string;
  title?: string;
  tasks?: { title: string; description: string; category?: string }[];
  metadata?: {
    suggestedTasks?: { title: string; description: string; category?: string }[];
    [key: string]: unknown;
  };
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

const COMMANDS_INFO = [
  { cmd: '/project', color: 'text-blue-400', desc: 'Plan or continue project' },
  { cmd: '/stuck', color: 'text-red-400', desc: 'Get unstuck' },
  { cmd: '/review', color: 'text-purple-400', desc: 'Get AI feedback' },
  { cmd: '/notify', color: 'text-green-400', desc: 'Set reminders' },
];

export default function ChatView() {
  const navigate = useNavigate();
  const location = useLocation();
  const [projectId, setProjectId] = useState<string | null>(() => {
    const state = location.state as { projectId?: string; newProject?: boolean } | null;
    if (state?.newProject) {
      localStorage.removeItem('flowstate_project_id');
      return null;
    }
    if (state?.projectId) {
      localStorage.setItem('flowstate_project_id', state.projectId);
      return state.projectId;
    }
    return localStorage.getItem('flowstate_project_id');
  });
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // When true, the history-fetch effect skips its API call and clears this flag.
  const skipNextHistoryFetch = useRef(false);

  function resetToNewProject() {
    localStorage.removeItem('flowstate_project_id');
    skipNextHistoryFetch.current = true;
    setProjectId(null);
    setMessages([
      {
        id: 'initial',
        role: 'assistant',
        text: 'Hello! Are you thinking of a new project? Just let me know what you want to build!',
      },
    ]);
  }

  // Re-apply navigation state when the user navigates to /chat while already on it.
  // Use location.key so this fires on every navigation, even repeated ones with the same state shape.
  useEffect(() => {
    const state = location.state as { projectId?: string; newProject?: boolean } | null;
    if (state?.newProject) {
      resetToNewProject();
    } else if (state?.projectId) {
      localStorage.setItem('flowstate_project_id', state.projectId);
      setProjectId(state.projectId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const fetchProjects = () => {
    getProjects().then(setProjects).catch(console.error);
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleDeleteProject = async () => {
    if (!projectId) return;
    const p = projects.find((p) => p.id === projectId);
    if (!p) return;
    if (
      !window.confirm(
        `Are you sure you want to delete the project "${p.name}"? This action cannot be undone.`,
      )
    )
      return;

    setLoading(true);
    try {
      await deleteProject(projectId);
      setProjectId(null);
      localStorage.removeItem('flowstate_project_id');
      fetchProjects();
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: `✅ Project deleted successfully.`,
      });
    } catch {
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: '⚠️ Failed to delete project.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm(`Are you sure you want to clear the chat history for this view?`)) return;
    setLoading(true);
    try {
      await apiClearHistory(projectId || undefined);
      setMessages([
        {
          id: 'initial',
          role: 'assistant',
          text: 'History cleared. What would you like to build?',
        },
      ]);
    } catch {
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: '⚠️ Failed to clear history.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (skipNextHistoryFetch.current) {
      skipNextHistoryFetch.current = false;
      return;
    }
    setLoading(true);
    apiGetChatHistory(projectId || undefined)
      .then((history) => {
        if (history && history.length > 0) {
          setMessages(
            history.map((h) => ({
              id: h.id as string | number,
              role: h.role as Role,
              text: h.text as string,
              isError: h.is_error as boolean | undefined,
              ...((h.metadata as Record<string, unknown>) || {}),
            })),
          );
        } else {
          setMessages([
            {
              id: 'initial',
              role: 'assistant',
              text: 'Hello! Are you thinking of a new project? Just let me know what you want to build!',
            },
          ]);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [projectId]);

  function addMessage(msg: Message) {
    setMessages((prev) => [...prev, msg]);
    return msg.id;
  }

  function updateMessage(id: string | number, updates: Partial<Message>) {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)));
  }

  async function handleDirectCommand(text: string) {
    if (!text || loading) return;
    const msgId = crypto.randomUUID();
    addMessage({ id: msgId, role: 'user', text });
    setLoading(true);

    const { command, rest } = parseCommand(text);

    if (command) {
      if (command !== '/project' && !projectId) {
        addMessage({
          id: crypto.randomUUID(),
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
        addMessage({
          id: crypto.randomUUID(),
          role: 'assistant',
          text: '⚠️ An unexpected error occurred.',
          isError: true,
        });
      } finally {
        setLoading(false);
      }
      return;
    }

    // Freeform text goes to the generic LLM chat endpoint
    const thinkingId = crypto.randomUUID();
    addMessage({ id: thinkingId, role: 'assistant', text: '⏳ Thinking…' });

    await streamCommand('/api/chat', { text, project_id: projectId ?? undefined }, (event) => {
      if (event.type === 'thinking') {
        updateMessage(thinkingId, { text: `⏳ ${(event.payload as StreamPayload).message}` });
      } else if (event.type === 'result') {
        const data = event.payload as StreamPayload;
        if (data.project_id && !projectId) {
          setProjectId(data.project_id);
          localStorage.setItem('flowstate_project_id', data.project_id);
          window.dispatchEvent(new CustomEvent('projectCreated'));
        }

        if (data.type === 'project' && data.metadata?.suggestedTasks) {
          updateMessage(thinkingId, {
            text: data.message,
            suggestedTasks: data.metadata.suggestedTasks,
            isProjectProposal: true,
          });
        } else {
          updateMessage(thinkingId, {
            text: data.message,
            ...data.metadata,
          } as Partial<Message>);
        }
      } else if (event.type === 'error') {
        updateMessage(thinkingId, {
          text: `⚠️ ${(event.payload as StreamPayload).message}`,
          isError: true,
        });
      }
    });
    setLoading(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (text) {
      setInput('');
      setShowAutocomplete(false);
      await handleDirectCommand(text);
    }
  }

  const handleCommandBarSelect = (cmd: string) => {
    setInput(cmd + ' ');
    inputRef.current?.focus();
    setShowAutocomplete(false);
  };

  async function dispatchCommand(command: Command, rest: string) {
    switch (command) {
      case '/project': {
        const thinkingId = crypto.randomUUID();
        addMessage({ id: thinkingId, role: 'assistant', text: '⏳ Planning your project…' });
        await streamCommand(
          '/api/project',
          {
            idea: rest,
            branch: projectId ? 'existing' : 'new',
            project_id: projectId ?? undefined,
          },
          (event) => {
            if (event.type === 'thinking') {
              updateMessage(thinkingId, {
                text: `⏳ ${(event.payload as { message: string }).message}`,
              });
            } else if (event.type === 'result') {
              const data = event.payload as StreamPayload;
              updateMessage(thinkingId, {
                text: `I've planned out some tasks for: **${data.title || 'Your New Project'}**. Are these tasks good for you?`,
                suggestedTasks: data.tasks,
                isProjectProposal: true,
              });
              if (data.project_id && !projectId) {
                setProjectId(data.project_id);
                localStorage.setItem('flowstate_project_id', data.project_id);
                window.dispatchEvent(new CustomEvent('projectCreated'));
              }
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
        const thinkingId = crypto.randomUUID();
        addMessage({ id: thinkingId, role: 'assistant', text: '⏳ Diagnosing your block…' });
        await streamCommand('/api/stuck', { project_id: projectId ?? undefined }, (event) => {
          if (event.type === 'thinking') {
            updateMessage(thinkingId, {
              text: `⏳ ${(event.payload as { message: string }).message}`,
            });
          } else if (event.type === 'result') {
            const data = event.payload as StuckStage1Response;
            updateMessage(thinkingId, {
              text: 'What are you in the mood for?',
              quickReplies: data.diagnostic_questions,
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
        const thinkingId = crypto.randomUUID();
        addMessage({ id: thinkingId, role: 'assistant', text: '⏳ Fetching personas…' });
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
          addMessage({
            id: crypto.randomUUID(),
            role: 'assistant',
            text: `⏰ Reminder set for ${data.scheduled_time}`,
          });
        } catch {
          addMessage({
            id: crypto.randomUUID(),
            role: 'assistant',
            text: '⚠️ Failed to schedule reminder.',
            isError: true,
          });
        }
        break;
      }
    }
  }

  async function handleQuickReply(msg: Message, answer: string) {
    if (!msg.stuckSessionToken) return;
    addMessage({ id: crypto.randomUUID(), role: 'user', text: answer });
    setLoading(true);
    try {
      const data = await apiStuckRespond({
        session_token: msg.stuckSessionToken,
        answers: [answer],
      });
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: `**Block type: ${data.block_type}**\n\n${data.response}`,
      });
    } catch (e: unknown) {
      console.error(e);
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: '⚠️ Failed to start diagnosis.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
    updateMessage(msg.id, { quickReplies: undefined, stuckSessionToken: undefined });
  }

  async function handlePersonaSelect(msg: Message, personaId: string) {
    if (!msg.reviewPersonas || !msg.reviewWork) return;
    const persona = msg.reviewPersonas.find((p) => p.id === personaId);
    addMessage({
      id: crypto.randomUUID(),
      role: 'user',
      text: `Please review as: ${persona?.name}`,
    });
    setLoading(true);
    updateMessage(msg.id, { reviewPersonas: undefined });

    const thinkingId = crypto.randomUUID();
    addMessage({ id: thinkingId, role: 'assistant', text: '⏳ Generating feedback…' });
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
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: `✅ Accepted tasks and added them to your project.`,
      });
      setTimeout(() => {
        navigate(`/board/${projectId}`);
      }, 1500);
    } catch {
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: '⚠️ Failed to accept tasks.',
        isError: true,
      });
    } finally {
      setLoading(false);
      updateMessage(msg.id, { suggestedTasks: undefined });
    }
  }

  async function handleAcceptProjectTasks(msg: Message) {
    if (!msg.suggestedTasks || !projectId) return;
    setLoading(true);
    try {
      await apiAcceptProjectTasks({
        project_id: projectId,
        tasks: msg.suggestedTasks as Record<string, unknown>[],
      });
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: `✅ Awesome! The tasks have been added to your Kanban board.`,
      });
      setTimeout(() => {
        navigate(`/board/${projectId}`);
      }, 1500);
    } catch {
      addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        text: '⚠️ Failed to save project tasks.',
        isError: true,
      });
    } finally {
      setLoading(false);
      updateMessage(msg.id, { suggestedTasks: undefined });
    }
  }

  return (
    <div className="flex flex-col h-full bg-brand-bg text-white">
      {/* Header */}
      <div className="flex-shrink-0 h-16 border-b border-brand-border flex items-center justify-between px-6 bg-brand-surface">
        <div className="flex items-center">
          <Sparkles className="text-brand-primary mr-3" />
          <h1 className="text-lg font-semibold tracking-wide">AI Assistant</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-gray-400">Working on:</span>
          <select
            value={projectId || 'new'}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'new') {
                resetToNewProject();
              } else {
                setProjectId(val);
                localStorage.setItem('flowstate_project_id', val);
              }
            }}
            className="bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-sm text-gray-200 focus:outline-none focus:border-brand-primary w-48 max-w-full"
          >
            <option value="new">✨ New Project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            onClick={handleClearHistory}
            title="Clear Chat History"
            disabled={loading}
            className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <Eraser size={18} />
          </button>
          {projectId && (
            <button
              onClick={handleDeleteProject}
              title="Delete Project"
              disabled={loading}
              className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-6 lg:px-48 py-8 space-y-6" ref={scrollRef}>
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl p-4 text-[15px] whitespace-pre-wrap leading-relaxed shadow-md ${
                msg.role === 'user'
                  ? 'bg-brand-primary text-white rounded-br-sm'
                  : msg.isError
                    ? 'bg-red-500/10 border border-red-500/20 text-red-200 rounded-bl-sm'
                    : 'bg-transparent text-gray-200'
              }`}
            >
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-2 mb-2 text-brand-primary">
                  <Sparkles size={16} />
                  <span className="font-semibold text-sm">FlowState</span>
                </div>
              )}
              {msg.text}

              {/* Claude-like Options Modal (Quick Replies) */}
              {msg.quickReplies && msg.quickReplies.length > 0 && (
                <div className="mt-4 bg-[#2b2d31] rounded-xl border border-gray-700/50 overflow-hidden shadow-lg w-full min-w-[300px]">
                  <div className="px-4 py-3 border-b border-gray-700/50 bg-[#1e1f22]/50">
                    <h4 className="text-sm font-semibold text-gray-200">
                      What are you in the mood for?
                    </h4>
                  </div>
                  <div className="p-2 space-y-1">
                    {msg.quickReplies.map((r, i) => (
                      <button
                        key={i}
                        onClick={() => handleQuickReply(msg, r)}
                        disabled={loading}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/5 disabled:opacity-50 transition-colors text-left group"
                      >
                        <span className="flex-shrink-0 w-6 h-6 rounded-md bg-white/10 flex items-center justify-center text-xs font-medium text-gray-400 group-hover:text-white transition-colors">
                          {i + 1}
                        </span>
                        <span className="text-sm text-gray-300 group-hover:text-white transition-colors">
                          {r}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Claude-like Options Modal (Review Personas) */}
              {msg.reviewPersonas && msg.reviewPersonas.length > 0 && (
                <div className="mt-4 bg-[#2b2d31] rounded-xl border border-gray-700/50 overflow-hidden shadow-lg w-full min-w-[350px]">
                  <div className="px-4 py-3 border-b border-gray-700/50 bg-[#1e1f22]/50">
                    <h4 className="text-sm font-semibold text-gray-200">Select a Reviewer</h4>
                  </div>
                  <div className="p-2 space-y-1">
                    {msg.reviewPersonas.map((p, i) => (
                      <button
                        key={p.id}
                        onClick={() => handlePersonaSelect(msg, p.id)}
                        disabled={loading}
                        className="w-full flex flex-col gap-1 px-3 py-3 rounded-lg hover:bg-white/5 disabled:opacity-50 transition-colors text-left group"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex-shrink-0 w-6 h-6 rounded-md bg-brand-primary/20 flex items-center justify-center text-xs font-bold text-brand-primary group-hover:text-white transition-colors">
                            {i + 1}
                          </span>
                          <span className="font-semibold text-gray-200 group-hover:text-white transition-colors">
                            {p.name}
                          </span>
                        </div>
                        <span className="text-xs text-gray-400 ml-9">{p.description}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Review / Project Tasks */}
              {msg.suggestedTasks && msg.suggestedTasks.length > 0 && (
                <div className="mt-4 bg-[#2b2d31] rounded-xl border border-gray-700/50 overflow-hidden shadow-lg w-full min-w-[400px]">
                  <div className="px-4 py-3 border-b border-gray-700/50 bg-[#1e1f22]/50 flex justify-between items-center">
                    <h4 className="text-sm font-semibold text-gray-200">Proposed Tasks</h4>
                    <span className="text-xs px-2 py-1 bg-white/10 rounded text-gray-300">
                      {msg.suggestedTasks.length} tasks
                    </span>
                  </div>
                  <div className="p-2 max-h-72 overflow-y-auto space-y-1">
                    {msg.suggestedTasks.map((t, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col px-3 py-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
                      >
                        <div className="font-medium text-gray-200 text-sm flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-brand-primary"></div>
                          {t.title}
                        </div>
                        {t.description && (
                          <div className="text-[13px] text-gray-400 ml-3.5 mt-1">
                            {t.description}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="p-3 border-t border-gray-700/50 bg-[#1e1f22]/50 flex justify-end gap-2">
                    <button
                      onClick={() =>
                        msg.isProjectProposal || !msg.reviewSessionId
                          ? handleAcceptProjectTasks(msg)
                          : handleAcceptTasks(msg)
                      }
                      disabled={loading}
                      className="px-5 py-2.5 bg-brand-primary text-white rounded-lg text-sm font-medium hover:bg-brand-primary-hover transition-all shadow-lg hover:shadow-brand-primary/20"
                    >
                      Accept & Add to Board
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Input Area */}
      <div className="flex-shrink-0 bg-brand-surface border-t border-brand-border px-6 lg:px-48 py-4 pb-8 relative">
        {/* Autocomplete Popover */}
        {showAutocomplete && (
          <div className="absolute bottom-full left-6 lg:left-48 mb-2 w-64 bg-[#2b2d31] border border-gray-700/50 rounded-xl shadow-2xl p-2 z-50">
            <div className="px-2 py-1 mb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Slash Commands
            </div>
            {COMMANDS_INFO.map((c) => (
              <button
                key={c.cmd}
                onClick={() => {
                  setInput(c.cmd + ' ');
                  setShowAutocomplete(false);
                  inputRef.current?.focus();
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 flex items-center justify-between group transition-colors"
              >
                <span className={`font-bold ${c.color}`}>{c.cmd}</span>
                <span className="text-xs text-gray-500 group-hover:text-gray-400">{c.desc}</span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-3">
          <div className="relative flex-1 rounded-xl border border-brand-border bg-[#2b2d31] shadow-inner transition-colors focus-within:border-brand-primary">
            {/* Rich Text Overlay */}
            <div className="absolute inset-0 px-5 py-4 text-[15px] pointer-events-none whitespace-pre overflow-hidden font-sans flex items-center">
              {(() => {
                const matchedCmd = COMMANDS_INFO.find((c) => input.startsWith(c.cmd));
                if (matchedCmd) {
                  return (
                    <>
                      <span className={`${matchedCmd.color}`}>
                        {input.slice(0, matchedCmd.cmd.length)}
                      </span>
                      <span className="text-white">{input.slice(matchedCmd.cmd.length)}</span>
                    </>
                  );
                }
                return (
                  <span className="text-white">
                    {input || (
                      <span className="text-gray-500">
                        Ask a question, describe an idea, or type a slash command...
                      </span>
                    )}
                  </span>
                );
              })()}
            </div>

            {/* Actual Input */}
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => {
                const val = e.target.value;
                setInput(val);
                if (
                  val === '/' ||
                  (val.startsWith('/') && !COMMANDS_INFO.some((c) => val.startsWith(c.cmd)))
                ) {
                  setShowAutocomplete(true);
                } else {
                  setShowAutocomplete(false);
                }
              }}
              disabled={loading}
              className="w-full h-full bg-transparent font-sans px-5 py-4 text-[15px] text-transparent caret-white focus:outline-none disabled:opacity-50 relative z-10"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-xl bg-brand-primary px-6 py-4 font-medium text-white hover:bg-brand-primary-hover disabled:opacity-40 transition-colors flex items-center justify-center flex-shrink-0 shadow-lg hover:shadow-brand-primary/20"
          >
            <Send size={20} />
          </button>
        </form>
        <div className="mt-4 flex justify-center">
          <CommandBar onCommandSelect={handleCommandBarSelect} />
        </div>
      </div>
    </div>
  );
}
