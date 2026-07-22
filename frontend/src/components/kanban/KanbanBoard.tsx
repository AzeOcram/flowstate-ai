import { DragDropContext, type DropResult } from '@hello-pangea/dnd';
import KanbanColumn from './KanbanColumn';
import { apiMoveColumn } from '../../api/commands';
import type { Task } from '../../api/types';

type ColumnId = 'todo' | 'in_progress' | 'stuck' | 'done';

const COLUMNS: {
  id: ColumnId;
  title: string;
  subtext: string;
  config: { wrapper: string; header: string; pill: string; addBtn: string; hover: string };
}[] = [
  {
    id: 'todo',
    title: 'To Do',
    subtext: 'Plan and organize tasks to get started.',
    config: {
      wrapper: 'bg-[#131724] border-[#1e2740]',
      header: 'text-blue-200',
      pill: 'bg-blue-900/30 text-blue-300',
      addBtn: 'border-[#1e2740] hover:bg-[#1a2035] text-blue-400',
      hover: 'bg-[#161a29]',
    },
  },
  {
    id: 'in_progress',
    title: 'In Progress',
    subtext: "Tasks you're currently working on.",
    config: {
      wrapper: 'bg-[#151a2a] border-blue-900/50',
      header: 'text-blue-300',
      pill: 'bg-blue-900/40 text-blue-300',
      addBtn: 'border-blue-900/50 hover:bg-[#1c223a] text-blue-400',
      hover: 'bg-[#181e30]',
    },
  },
  {
    id: 'stuck',
    title: 'Stuck',
    subtext: "Tasks you're blocked on. Let's figure it out.",
    config: {
      wrapper: 'bg-[#181315] border-red-900/40',
      header: 'text-red-300',
      pill: 'bg-red-900/40 text-red-300',
      addBtn: 'border-red-900/40 hover:bg-[#201518] text-red-400',
      hover: 'bg-[#1a1518]',
    },
  },
  {
    id: 'done',
    title: 'Completed',
    subtext: 'Nice work! Completed tasks live here.',
    config: {
      wrapper: 'bg-[#111917] border-green-900/40',
      header: 'text-green-300',
      pill: 'bg-green-900/40 text-green-300',
      addBtn: 'border-green-900/40 hover:bg-[#15201c] text-green-400',
      hover: 'bg-[#141d1a]',
    },
  },
];

interface Props {
  tasks: Task[];
  onTasksChange: (tasks: Task[]) => void;
}

export default function KanbanBoard({ tasks, onTasksChange }: Props) {
  async function onDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result;

    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index)
      return;

    const newColumn = destination.droppableId as ColumnId;

    // Optimistic update
    onTasksChange(tasks.map((t) => (t.id === draggableId ? { ...t, column: newColumn } : t)));

    try {
      await apiMoveColumn(draggableId, newColumn);
    } catch {
      // Revert on failure
      onTasksChange(
        tasks.map((t) =>
          t.id === draggableId ? { ...t, column: source.droppableId as ColumnId } : t,
        ),
      );
    }
  }

  return (
    <div className="h-full flex flex-col">
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex flex-1 gap-5 overflow-x-auto p-4 items-start h-full pb-8">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              columnId={col.id}
              title={col.title}
              subtext={col.subtext}
              config={col.config}
              tasks={tasks.filter((t) => t.column === col.id)}
            />
          ))}
        </div>
      </DragDropContext>
    </div>
  );
}
