import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import KanbanBoard from '../components/kanban/KanbanBoard';
import { getProject } from '../api/projects';
import { createTask, updateTask, deleteTask } from '../api/tasks';
import type { Task } from '../api/types';
import { Search, Plus, Sparkles, Send, Trash2 } from 'lucide-react';
import NewTaskModal from '../components/ui/NewTaskModal';
import { deleteProject } from '../api/projects';

export default function BoardView() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);
  const [newTaskDefaultColumn, setNewTaskDefaultColumn] = useState('todo');
  const [filterText, setFilterText] = useState('');
  const [sortBy, setSortBy] = useState<'manual' | 'date' | 'progress'>('manual');

  useEffect(() => {
    if (projectId) {
      setLoading(true);
      getProject(projectId)
        .then((data) => setTasks(data.tasks))
        .catch((err) => console.error(err))
        .finally(() => setLoading(false));
    } else {
      setTasks([]);
    }
  }, [projectId]);

  const handleCreateTask = async (payload: {
    title: string;
    description: string;
    category: string;
  }) => {
    if (!projectId) return;
    try {
      const newTask = await createTask({
        project_id: projectId,
        column: newTaskDefaultColumn,
        ...payload,
      });
      setTasks((prev) => [...prev, newTask]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenNewTask = (column: string = 'todo') => {
    setNewTaskDefaultColumn(column);
    setIsNewTaskModalOpen(true);
  };

  const handleUpdateTask = async (id: string, payload: Partial<Task>) => {
    try {
      const updatedTask = await updateTask(id, payload);
      setTasks((prev) => prev.map((t) => (t.id === id ? updatedTask : t)));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTask = async (id: string) => {
    try {
      await deleteTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteProject = async () => {
    if (!projectId) return;
    const confirmed = window.confirm(
      'Are you sure you want to delete this project? All tasks will be permanently removed.',
    );
    if (!confirmed) return;

    try {
      await deleteProject(projectId);

      const currentStored = localStorage.getItem('flowstate_project_id');
      if (currentStored === projectId) {
        localStorage.removeItem('flowstate_project_id');
      }

      window.dispatchEvent(new CustomEvent('projectCreated'));
      navigate('/board');
    } catch (err) {
      console.error(err);
      alert('Failed to delete project. Please try again.');
    }
  };

  const filteredTasks = tasks
    .filter((t) => t.title.toLowerCase().includes(filterText.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === 'manual') {
        return (a.position ?? 0) - (b.position ?? 0);
      }
      if (sortBy === 'progress') {
        return (b.progress || 0) - (a.progress || 0);
      }
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });

  if (loading) {
    return <div className="p-8 text-gray-400">Loading board...</div>;
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#0B0F19] text-gray-100 overflow-hidden">
      {/* Top Navbar */}
      <div className="h-14 border-b border-brand-border bg-brand-surface/50 backdrop-blur-md flex items-center justify-between px-6 shrink-0">
        {projectId ? (
          <>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                  size={14}
                />
                <input
                  type="text"
                  placeholder="Filter tasks..."
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  className="bg-brand-bg border border-brand-border rounded-lg pl-9 pr-4 py-1.5 text-sm text-white focus:outline-none focus:border-brand-primary w-64 transition-colors"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as unknown as 'manual' | 'date' | 'progress')
                }
                className="bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-sm text-gray-300 focus:outline-none focus:border-brand-primary"
              >
                <option value="manual">Sort by Manual</option>
                <option value="date">Sort by Date</option>
                <option value="progress">Sort by Progress</option>
              </select>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleDeleteProject}
                className="text-gray-400 hover:text-red-500 hover:bg-red-500/10 p-2 rounded-lg transition-colors flex items-center justify-center"
                title="Delete Project"
              >
                <Trash2 size={16} />
              </button>
              <button
                onClick={() => handleOpenNewTask('todo')}
                className="bg-brand-primary hover:bg-brand-primary/90 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-lg shadow-brand-primary/20"
              >
                <Plus size={16} />
                New Task
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center">
            <span className="text-gray-400 font-medium text-sm">FlowState Board</span>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-hidden">
        {!projectId ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8">
            <div className="w-16 h-16 bg-brand-surface rounded-full flex items-center justify-center mb-6">
              <Sparkles className="text-brand-primary" size={32} />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Welcome to FlowState AI</h2>
            <p className="text-gray-400 max-w-md">
              You don't have a project selected. Start by chatting with the AI below to generate a
              new project board and populate it with tasks!
            </p>
          </div>
        ) : (
          <KanbanBoard
            tasks={filteredTasks}
            onTasksChange={setTasks}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onAddTask={handleOpenNewTask}
          />
        )}
      </div>

      {/* Sticky AI Chat Bar at the Bottom */}
      <div className="shrink-0 bg-brand-surface border-t border-brand-border p-4 px-6 relative z-10 shadow-[0_-10px_40px_rgba(0,0,0,0.3)]">
        <div
          onClick={() => navigate('/chat', { state: { projectId } })}
          className="max-w-4xl mx-auto flex items-center bg-brand-bg border border-brand-border rounded-xl px-5 py-3.5 cursor-pointer hover:border-brand-primary/50 transition-colors group"
        >
          <Sparkles
            className="text-brand-primary mr-3 group-hover:scale-110 transition-transform"
            size={20}
          />
          <div className="flex-1 text-gray-400 text-sm group-hover:text-gray-300 transition-colors">
            Ask AI to generate a project, unblock you, or review your work...
          </div>
          <div className="w-8 h-8 rounded-lg bg-brand-primary/10 flex items-center justify-center text-brand-primary group-hover:bg-brand-primary group-hover:text-white transition-colors">
            <Send size={14} />
          </div>
        </div>
      </div>

      <NewTaskModal
        isOpen={isNewTaskModalOpen}
        onClose={() => setIsNewTaskModalOpen(false)}
        onSubmit={handleCreateTask}
      />
    </div>
  );
}
