import { Sparkles } from 'lucide-react';
import { useState } from 'react';
interface CommandBarProps {
  onCommandSelect: (command: string) => void;
}

export default function CommandBar({ onCommandSelect }: CommandBarProps) {
  return (
    <div className="w-full flex gap-3 overflow-x-auto pb-1 mt-2">
      <button
        onClick={() => onCommandSelect('/project')}
        className="flex flex-col items-start px-4 py-2 rounded-xl bg-brand-bg border border-brand-border hover:border-blue-400/50 hover:bg-blue-500/5 transition-colors text-left flex-1 min-w-[140px]"
      >
        <span className="text-blue-400 font-medium text-sm">/project</span>
        <span className="text-gray-500 text-xs mt-0.5">Plan or continue project</span>
      </button>

      <button
        onClick={() => onCommandSelect('/stuck')}
        className="flex flex-col items-start px-4 py-2 rounded-xl bg-brand-bg border border-brand-border hover:border-red-400/50 hover:bg-red-500/5 transition-colors text-left flex-1 min-w-[140px]"
      >
        <span className="text-red-400 font-medium text-sm">/stuck</span>
        <span className="text-gray-500 text-xs mt-0.5">Get unstuck</span>
      </button>

      <button
        onClick={() => onCommandSelect('/review')}
        className="flex flex-col items-start px-4 py-2 rounded-xl bg-brand-bg border border-brand-border hover:border-purple-400/50 hover:bg-purple-500/5 transition-colors text-left flex-1 min-w-[140px]"
      >
        <span className="text-purple-400 font-medium text-sm">/review</span>
        <span className="text-gray-500 text-xs mt-0.5">Get AI feedback</span>
      </button>

      <button
        onClick={() => onCommandSelect('/notify')}
        className="flex flex-col items-start px-4 py-2 rounded-xl bg-brand-bg border border-brand-border hover:border-green-400/50 hover:bg-green-500/5 transition-colors text-left flex-1 min-w-[140px]"
      >
        <span className="text-green-400 font-medium text-sm">/notify</span>
        <span className="text-gray-500 text-xs mt-0.5">Set reminders</span>
      </button>
    </div>
  );
}
