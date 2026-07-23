import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { Task } from '../../api/types';

interface Props {
  task: Task | null;
  onClose: () => void;
  onSubmit: (id: string, payload: Partial<Task>) => Promise<void>;
}

export default function EditTaskModal({ task, onClose, onSubmit }: Props) {
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Planning');
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setCategory(task.category || 'Planning');
      setProgress(task.progress || 0);
    }
  }, [task]);

  if (!task) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await onSubmit(task.id, { title, description, category, progress });
    setLoading(false);
    onClose();
  };

  const handleEditClick = () => {
    setMode('edit');
  };

  const handleCancelEdit = () => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setCategory(task.category || 'Planning');
      setProgress(task.progress || 0);
    }
    setMode('view');
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="bg-brand-surface border border-brand-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-brand-border flex items-center justify-between shrink-0">
          <h2 className="text-lg font-semibold text-white">
            {mode === 'view' ? 'Task Details' : 'Edit Task'}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {mode === 'view' ? (
          <div className="p-6 space-y-6 overflow-y-auto flex-1">
            <div>
              <h3 className="text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">
                Title
              </h3>
              <p className="text-white text-base font-medium">{task.title}</p>
            </div>

            <div>
              <h3 className="text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">
                Description
              </h3>
              <p className="text-gray-300 text-sm whitespace-pre-wrap">
                {task.description || (
                  <span className="text-gray-500 italic">No description provided.</span>
                )}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">
                Category
              </h3>
              <span className="inline-block px-3 py-1 bg-brand-bg border border-brand-border rounded-lg text-sm text-gray-300">
                {task.category || 'General'}
              </span>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">
                <h3>Progress</h3>
                <span>{task.progress || 0}%</span>
              </div>
              <div className="h-2 w-full bg-brand-bg rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-primary rounded-full transition-all duration-300"
                  style={{ width: `${task.progress || 0}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-brand-bg border border-brand-border rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
                placeholder="Task title..."
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-brand-bg border border-brand-border rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors min-h-[100px] resize-none"
                placeholder="Details about the task..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-brand-bg border border-brand-border rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors appearance-none"
              >
                <option value="Planning">Planning</option>
                <option value="Writing">Writing</option>
                <option value="Reviewing">Reviewing</option>
                <option value="General">General</option>
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">
                <label>Progress</label>
                <span>{progress}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full accent-brand-primary h-2 bg-brand-bg rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </form>
        )}

        <div className="p-6 pt-4 border-t border-brand-border flex gap-3 shrink-0">
          {mode === 'view' ? (
            <button
              type="button"
              onClick={handleEditClick}
              className="w-full bg-brand-primary hover:bg-brand-primary/90 text-white font-medium py-2.5 rounded-lg transition-colors text-sm shadow-lg shadow-brand-primary/20"
            >
              Edit Task
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCancelEdit}
                className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading || !title.trim()}
                className="flex-1 bg-brand-primary hover:bg-brand-primary/90 text-white font-medium py-2.5 rounded-lg transition-colors disabled:opacity-50 text-sm shadow-lg shadow-brand-primary/20"
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
