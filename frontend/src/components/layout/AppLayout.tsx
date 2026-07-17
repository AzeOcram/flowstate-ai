import ChatPanel from '../chat/ChatPanel';
import KanbanBoard from '../kanban/KanbanBoard';

export default function AppLayout() {
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Left — Chat panel */}
      <div className="w-[420px] min-w-[320px] flex-shrink-0 border-r border-gray-200 flex flex-col">
        <ChatPanel />
      </div>

      {/* Right — Kanban board */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <KanbanBoard />
      </div>
    </div>
  );
}
