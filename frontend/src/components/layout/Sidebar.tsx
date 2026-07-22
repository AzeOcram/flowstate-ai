import {
  LayoutGrid,
  Folder,
  MessageSquare,
  Settings,
  Plus,
  Sparkles,
  ChevronDown,
} from 'lucide-react';

interface SidebarProps {
  onNewProject: () => void;
  onOpenChat: () => void;
}

export default function Sidebar({ onNewProject, onOpenChat }: SidebarProps) {
  return (
    <div className="w-[260px] flex-shrink-0 bg-brand-surface border-r border-brand-border flex flex-col h-full overflow-hidden text-gray-300">
      {/* Header / Logo */}
      <div className="px-5 py-6 flex items-center gap-3 font-semibold text-white text-lg">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <svg
            className="w-5 h-5 text-white"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        FlowState AI
      </div>

      {/* Main Nav */}
      <div className="px-3 py-2 space-y-1">
        <button className="w-full flex items-center gap-3 px-3 py-2.5 bg-brand-surface-hover text-white rounded-xl font-medium transition-colors">
          <LayoutGrid size={18} />
          Board
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors">
          <Folder size={18} />
          Projects
        </button>
        <button
          onClick={onOpenChat}
          className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors"
        >
          <MessageSquare size={18} />
          Chat
        </button>
        {/* Analytics removed per user request */}
        <button className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors">
          <Settings size={18} />
          Settings
        </button>
      </div>

      {/* Recent Projects */}
      <div className="px-5 mt-6 mb-2 flex items-center justify-between text-xs font-semibold text-gray-500 uppercase tracking-wider">
        Recent Projects
        <button onClick={onNewProject} className="hover:text-white transition-colors">
          <Plus size={16} />
        </button>
      </div>
      <div className="px-3 space-y-1 flex-1 overflow-y-auto">
        <button className="w-full flex items-center gap-3 px-3 py-2 bg-brand-surface-hover text-white rounded-xl font-medium transition-colors">
          <div className="w-2 h-2 rounded-full bg-brand-primary shadow-[0_0_8px_rgba(82,93,249,0.6)]"></div>
          Novel Rewrite
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-2 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors">
          <div className="w-2 h-2 rounded-full bg-cyan-400"></div>
          Capstone Website
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-2 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors">
          <div className="w-2 h-2 rounded-full bg-orange-400"></div>
          Brand Redesign
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-2 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors">
          <div className="w-2 h-2 rounded-full bg-green-400"></div>
          Game Design Doc
        </button>
      </div>

      {/* Promo Box */}
      <div className="p-4 mx-3 mb-4 rounded-2xl bg-gradient-to-b from-[#1a1f33] to-[#121626] border border-[#2c334d]">
        <div className="w-8 h-8 rounded-full bg-[#2a3047] flex items-center justify-center mb-3 text-brand-primary">
          <Sparkles size={16} fill="currentColor" />
        </div>
        <h3 className="font-semibold text-white mb-1">Stuck?</h3>
        <p className="text-xs text-gray-400 mb-4 leading-relaxed">
          Let FlowState AI help you get unstuck.
        </p>
        <button
          onClick={onOpenChat}
          className="w-full py-2.5 bg-brand-primary hover:bg-brand-primary-hover text-white rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
        >
          Chat with AI
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </button>
      </div>

      {/* Profile */}
      <div className="p-4 border-t border-brand-border flex items-center justify-between cursor-pointer hover:bg-brand-surface-hover transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#1e263d] text-[#8c9eff] flex items-center justify-center font-medium shadow-inner">
            R
          </div>
          <span className="font-medium text-sm text-gray-200">Raymond</span>
        </div>
        <ChevronDown size={16} className="text-gray-500" />
      </div>
    </div>
  );
}
