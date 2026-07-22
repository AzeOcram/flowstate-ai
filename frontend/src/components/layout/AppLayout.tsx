import { useState, useRef } from 'react';
import ChatPanel, { type ChatPanelRef } from '../chat/ChatPanel';
import KanbanBoard from '../kanban/KanbanBoard';
import Sidebar from './Sidebar';
import CommandBar from '../chat/CommandBar';
import type { Task } from '../../api/types';
import { Search, Bell, Sun, ChevronDown, Filter, ArrowUpDown, Plus } from 'lucide-react';

interface Props {
  projectId: string | null;
  tasks: Task[];
  onTasksChange: (tasks: Task[]) => void;
  onProjectCreated: (id: string) => void;
  onNewProject: () => void;
}

export default function AppLayout({
  projectId,
  tasks,
  onTasksChange,
  onProjectCreated,
  onNewProject,
}: Props) {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const chatPanelRef = useRef<ChatPanelRef>(null);

  const handleCommand = (command: string) => {
    setIsChatOpen(true);
    // Use a tiny timeout to allow the drawer to open and mount before sending command
    setTimeout(() => {
      chatPanelRef.current?.executeCommand(command);
    }, 50);
  };

  return (
    <div className="flex h-screen bg-brand-bg overflow-hidden font-sans text-gray-200">
      {/* Left Sidebar */}
      <Sidebar onNewProject={onNewProject} onOpenChat={() => setIsChatOpen(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden">
        {/* Top Header */}
        <header className="h-20 px-8 flex items-center justify-between border-b border-brand-border bg-brand-bg/50 backdrop-blur-sm z-10">
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full bg-brand-primary"></div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-white tracking-tight">Novel Rewrite</h1>
                <ChevronDown
                  size={18}
                  className="text-gray-500 cursor-pointer hover:text-white transition-colors"
                />
              </div>
              <p className="text-xs text-gray-400 mt-0.5">Last updated just now</p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {/* Search */}
            <div className="relative flex items-center">
              <Search size={16} className="absolute left-3 text-gray-500" />
              <input
                type="text"
                placeholder="Search tasks..."
                className="w-64 pl-9 pr-12 py-2 bg-brand-surface border border-brand-border rounded-xl text-sm focus:outline-none focus:border-brand-primary transition-colors placeholder-gray-500 text-white"
              />
              <div className="absolute right-3 flex items-center gap-1 opacity-60">
                <kbd className="font-sans text-xs bg-brand-border px-1.5 py-0.5 rounded text-gray-400">
                  ⌘
                </kbd>
                <kbd className="font-sans text-xs bg-brand-border px-1.5 py-0.5 rounded text-gray-400">
                  K
                </kbd>
              </div>
            </div>

            {/* Icons */}
            <button className="w-10 h-10 rounded-full border border-brand-border bg-brand-surface flex items-center justify-center hover:bg-brand-surface-hover transition-colors text-gray-400">
              <Bell size={18} />
            </button>
            <button className="w-10 h-10 rounded-full border border-brand-border bg-brand-surface flex items-center justify-center hover:bg-brand-surface-hover transition-colors text-gray-400">
              <Sun size={18} />
            </button>
            <button className="w-10 h-10 rounded-full bg-[#1e263d] flex items-center justify-center font-medium text-[#8c9eff] hover:opacity-90 transition-opacity border border-brand-border">
              R
            </button>
          </div>
        </header>

        {/* Sub Header (Toolbar) */}
        <div className="px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-4 bg-brand-surface p-1 rounded-xl border border-brand-border">
            <button className="px-4 py-1.5 bg-brand-border text-white text-sm font-medium rounded-lg flex items-center gap-2">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="9" y1="3" x2="9" y2="21"></line>
              </svg>
              Board
            </button>
            <button className="px-4 py-1.5 text-gray-400 text-sm font-medium rounded-lg hover:text-white transition-colors flex items-center gap-2">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
              Timeline
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button className="px-4 py-2 border border-brand-border rounded-xl text-sm font-medium text-gray-300 hover:bg-brand-surface-hover transition-colors flex items-center gap-2">
              <Filter size={16} />
              Filter
            </button>
            <button className="px-4 py-2 border border-brand-border rounded-xl text-sm font-medium text-gray-300 hover:bg-brand-surface-hover transition-colors flex items-center gap-2">
              <ArrowUpDown size={16} />
              Sort
            </button>
            <button className="px-4 py-2 bg-brand-primary hover:bg-brand-primary-hover text-white rounded-xl text-sm font-medium transition-colors flex items-center gap-2">
              <Plus size={16} />
              New Task
            </button>
          </div>
        </div>

        {/* Kanban Board */}
        <div className="flex-1 overflow-hidden px-2 pb-4">
          <KanbanBoard tasks={tasks} onTasksChange={onTasksChange} />
        </div>

        {/* Bottom Command Bar */}
        <CommandBar onCommand={handleCommand} />

        {/* Slide-in Chat Drawer */}
        <ChatPanel
          ref={chatPanelRef}
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          projectId={projectId}
          onProjectCreated={onProjectCreated}
          onTasksChange={onTasksChange}
          onNewProject={onNewProject}
        />

        {/* Overlay when chat is open on smaller screens (optional, but good practice) */}
        {isChatOpen && (
          <div
            className="absolute inset-0 bg-black/20 backdrop-blur-[1px] z-40 lg:hidden"
            onClick={() => setIsChatOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
