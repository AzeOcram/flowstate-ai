import ChatPanel from '../chat/ChatPanel';
import KanbanBoard from '../kanban/KanbanBoard';
import type { Task } from '../../api/types';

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
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Left — Chat panel */}
      <div className="w-[420px] min-w-[320px] flex-shrink-0 border-r border-gray-200 flex flex-col">
        <ChatPanel
          projectId={projectId}
          onProjectCreated={onProjectCreated}
          onTasksChange={onTasksChange}
          onNewProject={onNewProject}
        />
      </div>

      {/* Right — Kanban board */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <KanbanBoard tasks={tasks} onTasksChange={onTasksChange} />
      </div>
    </div>
  );
}
