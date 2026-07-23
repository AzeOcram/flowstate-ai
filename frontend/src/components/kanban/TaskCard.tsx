import { useState } from 'react';
import type { Task } from '../../api/types';
import { Calendar, User, CheckCircle2, Trash2, Edit2 } from 'lucide-react';
import EditTaskModal from '../ui/EditTaskModal';

interface Props {
  task: Task;
  onUpdateTask?: (id: string, payload: Partial<Task>) => void;
  onDeleteTask?: (id: string) => void;
}

export default function TaskCard({ task, onUpdateTask, onDeleteTask }: Props) {
  const [isEditingFull, setIsEditingFull] = useState(false);

  const categoryStr = task.category || 'General';
  const categoryColor =
    categoryStr === 'Writing'
      ? 'bg-purple-500'
      : categoryStr === 'Planning'
        ? 'bg-cyan-500'
        : categoryStr === 'Reviewing'
          ? 'bg-pink-500'
          : 'bg-gray-500';

  const stuckTag = task.diagnosis_sessions?.block_type || 'Unknown Block';
  const progress = task.progress || 0;

  const dateStr = task.created_at
    ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
        new Date(task.created_at),
      )
    : 'New';

  return (
    <div className="bg-brand-surface rounded-xl border border-brand-border p-4 shadow-sm hover:border-brand-primary/50 transition-colors group relative">
      {/* Actions (visible on hover) */}
      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
        <button
          onClick={() => setIsEditingFull(true)}
          className="text-gray-400 hover:text-brand-primary p-1 bg-brand-bg rounded-md"
        >
          <Edit2 size={12} />
        </button>
        <button
          onClick={() => onDeleteTask?.(task.id)}
          className="text-gray-400 hover:text-red-500 p-1 bg-brand-bg rounded-md"
        >
          <Trash2 size={12} />
        </button>
      </div>

      {/* Title */}
      <div className="flex items-start gap-2 mb-3 pr-12">
        {task.column === 'done' && (
          <CheckCircle2 size={18} className="text-green-500 flex-shrink-0 mt-0.5" />
        )}

        <h3
          className={`font-medium text-[15px] leading-snug ${task.column === 'done' ? 'text-gray-400 line-through' : 'text-gray-200'}`}
        >
          {task.title}
        </h3>
      </div>

      {/* Category Tag */}
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-2 h-2 rounded-full ${categoryColor}`}></div>
        <span className="text-xs text-gray-400">{categoryStr}</span>
      </div>

      {/* Description Preview */}
      {task.description && (
        <p className="text-xs text-gray-400 mb-4 line-clamp-2 leading-relaxed">
          {task.description}
        </p>
      )}

      {/* Progress Bar */}
      {(task.column === 'in_progress' || progress > 0) && (
        <div className="mb-4">
          <div className="flex justify-between text-xs text-gray-500 mb-1.5">
            <span>Progress</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 w-full bg-brand-bg rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-primary rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Conditional: Stuck Pill (Stuck) */}
      {task.column === 'stuck' && (
        <div className="mb-4">
          <span className="inline-block px-2.5 py-1 bg-red-900/30 text-red-400 text-[10px] font-semibold rounded-md border border-red-900/50">
            {stuckTag}
          </span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto">
        <div className="flex items-center gap-1.5 text-gray-500 text-xs">
          <Calendar size={12} />
          <span>{dateStr}</span>
        </div>
        <div className="w-6 h-6 rounded-full border border-brand-border bg-brand-bg flex items-center justify-center text-gray-400 group-hover:text-white transition-colors">
          <User size={12} />
        </div>
      </div>

      {isEditingFull && (
        <EditTaskModal
          task={task}
          onClose={() => setIsEditingFull(false)}
          onSubmit={async (id, payload) => {
            onUpdateTask?.(id, payload);
          }}
        />
      )}
    </div>
  );
}
