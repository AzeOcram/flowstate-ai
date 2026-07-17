import { useState } from 'react';
import { DragDropContext, type DropResult } from '@hello-pangea/dnd';
import KanbanColumn from './KanbanColumn';
import { apiMoveColumn } from '../../api/commands';
import type { Task } from '../../api/types';

type ColumnId = 'todo' | 'in_progress' | 'stuck' | 'done';

const COLUMNS: { id: ColumnId; title: string; accentClass: string }[] = [
  { id: 'todo', title: 'To Do', accentClass: 'bg-gray-200 text-gray-600' },
  { id: 'in_progress', title: 'In Progress', accentClass: 'bg-blue-100 text-blue-700' },
  { id: 'stuck', title: 'Stuck', accentClass: 'bg-red-100 text-red-700' },
  { id: 'done', title: 'Done', accentClass: 'bg-green-100 text-green-700' },
];

interface Props {
  /** Tasks injected from parent state; defaults to empty for the skeleton */
  initialTasks?: Task[];
}

export default function KanbanBoard({ initialTasks = [] }: Props) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);

  async function onDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result;

    // Dropped outside a column or in the same spot
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index)
      return;

    const newColumn = destination.droppableId as ColumnId;

    // Optimistic update
    setTasks((prev) => prev.map((t) => (t.id === draggableId ? { ...t, column: newColumn } : t)));

    try {
      await apiMoveColumn(draggableId, newColumn);
    } catch {
      // Revert on failure
      setTasks((prev) =>
        prev.map((t) =>
          t.id === draggableId ? { ...t, column: source.droppableId as ColumnId } : t,
        ),
      );
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Board header */}
      <div className="px-6 py-3 border-b border-gray-200 bg-white">
        <h2 className="text-base font-semibold text-gray-900">Project Board</h2>
        <p className="text-xs text-gray-400 mt-0.5">
          {tasks.length === 0
            ? 'No tasks yet — run /project to seed the board'
            : `${tasks.length} task${tasks.length !== 1 ? 's' : ''}`}
        </p>
      </div>

      {/* Columns */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex flex-1 gap-3 overflow-x-auto p-4">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              columnId={col.id}
              title={col.title}
              accentClass={col.accentClass}
              tasks={tasks.filter((t) => t.column === col.id)}
            />
          ))}
        </div>
      </DragDropContext>
    </div>
  );
}
