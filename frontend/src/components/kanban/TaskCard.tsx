import type { Task } from '../../api/types';

interface Props {
  task: Task;
}

export default function TaskCard({ task }: Props) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 px-3 py-2.5 shadow-sm cursor-grab active:cursor-grabbing select-none">
      <p className="text-sm font-medium text-gray-800 leading-snug">{task.title}</p>
      {task.description && (
        <p className="text-xs text-gray-400 mt-1 leading-snug line-clamp-2">{task.description}</p>
      )}
      <span className="mt-2 inline-block text-[10px] font-medium uppercase tracking-wide text-indigo-500">
        /{task.created_by_command}
      </span>
    </div>
  );
}
