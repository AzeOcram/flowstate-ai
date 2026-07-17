import { useState } from 'react';
import {
  apiInvokeProject,
  apiInvokeStuck,
  apiInvokeReview,
  apiScheduleNotify,
} from '../../api/commands';

type Role = 'user' | 'assistant';

interface Message {
  id: number;
  role: Role;
  text: string;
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

async function dispatchCommand(command: Command, rest: string): Promise<string> {
  switch (command) {
    case '/project': {
      const data = await apiInvokeProject({ idea: rest, branch: 'new' });
      return `**[/project]** Branch: ${data.branch} · Tasks: ${data.tasks.length} · Gaps: ${data.gaps.length}\n${JSON.stringify(data, null, 2)}`;
    }
    case '/stuck': {
      const data = await apiInvokeStuck({});
      return `**[/stuck]** ${data.diagnostic_questions.join('\n')}`;
    }
    case '/review': {
      const data = await apiInvokeReview({});
      return `**[/review]** Persona: ${data.persona}\n${data.feedback}`;
    }
    case '/notify': {
      const data = await apiScheduleNotify({ scheduled_time: rest });
      return `**[/notify]** Reminder scheduled · status: ${data.delivery_status}`;
    }
  }
}

export default function ChatPanel() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: 'assistant',
      text: 'Welcome to FlowState AI! Try a command:\n`/project` · `/stuck` · `/review` · `/notify`',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  let nextId = messages.length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    const userMsg: Message = { id: nextId++, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const { command, rest } = parseCommand(text);

    try {
      let reply: string;
      if (command) {
        reply = await dispatchCommand(command, rest);
      } else {
        reply =
          'Use a slash command to get started:\n`/project <idea>` · `/stuck` · `/review` · `/notify <time>`';
      }
      setMessages((prev) => [...prev, { id: nextId++, role: 'assistant', text: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId++,
          role: 'assistant',
          text: '⚠️ Something went wrong — is the backend running?',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-white">
        <h1 className="text-base font-semibold text-gray-900">FlowState AI</h1>
        <p className="text-xs text-gray-400 mt-0.5">Your project co-pilot</p>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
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
