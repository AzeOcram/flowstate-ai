import { Sparkles } from 'lucide-react';
import { useState } from 'react';

interface CommandBarProps {
  onCommand: (command: string) => void;
}

export default function CommandBar({ onCommand }: CommandBarProps) {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onCommand(input.trim());
      setInput('');
    }
  };

  const handleChipClick = (cmd: string) => {
    onCommand(cmd);
  };

  return (
    <div className="mx-6 mb-6 mt-4 bg-brand-surface rounded-2xl border border-brand-border p-4 shadow-xl">
      <div className="flex items-center gap-6">
        {/* Left Side Input */}
        <form onSubmit={handleSubmit} className="flex-1 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#1a1936] to-[#0d101b] border border-[#23213a] flex items-center justify-center flex-shrink-0 shadow-inner">
            <Sparkles
              size={20}
              className="text-pink-400 drop-shadow-[0_0_8px_rgba(244,114,182,0.8)]"
            />
          </div>
          <div className="flex-1">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="What would you like to work on today?"
              className="w-full bg-transparent text-gray-200 font-semibold placeholder-gray-200 focus:outline-none text-lg"
            />
            <p className="text-sm text-gray-500 mt-1">
              Ask FlowState AI anything about your project...
            </p>
          </div>
        </form>

        {/* Vertical Divider */}
        <div className="w-px h-12 bg-brand-border" />

        {/* Right Side Chips */}
        <div className="flex gap-3 overflow-x-auto pb-1">
          <button
            onClick={() => handleChipClick('/project')}
            className="flex flex-col items-start px-4 py-2 rounded-xl bg-brand-bg border border-brand-border hover:border-brand-primary transition-colors text-left min-w-[140px]"
          >
            <span className="text-blue-400 font-medium text-sm">/project</span>
            <span className="text-gray-500 text-xs mt-0.5">
              Plan or continue
              <br />
              your project
            </span>
          </button>

          <button
            onClick={() => handleChipClick('/stuck')}
            className="flex flex-col items-start px-4 py-2 rounded-xl bg-brand-bg border border-brand-border hover:border-red-400 transition-colors text-left min-w-[140px]"
          >
            <span className="text-red-400 font-medium text-sm">/stuck</span>
            <span className="text-gray-500 text-xs mt-0.5">
              Get unstuck with
              <br />
              diagnostics
            </span>
          </button>

          <button
            onClick={() => handleChipClick('/review')}
            className="flex flex-col items-start px-4 py-2 rounded-xl bg-brand-bg border border-brand-border hover:border-purple-400 transition-colors text-left min-w-[140px]"
          >
            <span className="text-purple-400 font-medium text-sm">/review</span>
            <span className="text-gray-500 text-xs mt-0.5">
              Get AI feedback on
              <br />
              your work
            </span>
          </button>

          <button
            onClick={() => handleChipClick('/notify')}
            className="flex flex-col items-start px-4 py-2 rounded-xl bg-brand-bg border border-brand-border hover:border-green-400 transition-colors text-left min-w-[140px]"
          >
            <span className="text-green-400 font-medium text-sm">/notify</span>
            <span className="text-gray-500 text-xs mt-0.5">
              Set reminders for
              <br />
              your tasks
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
