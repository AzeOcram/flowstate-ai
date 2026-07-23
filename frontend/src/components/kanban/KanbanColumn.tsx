import {
  Droppable,
  Draggable,
  type DroppableProvided,
  type DroppableStateSnapshot,
  type DraggableProvided,
} from '@hello-pangea/dnd';
import TaskCard from './TaskCard';
import type { Task } from '../../api/types';

interface Props {
  columnId: string;
  title: string;
  subtext: string;
  tasks: Task[];
  config: { wrapper: string; header: string; pill: string; addBtn: string; hover: string };
  onUpdateTask?: (id: string, payload: Partial<Task>) => void;
  onDeleteTask?: (id: string) => void;
  onAddTask?: (column: string) => void;
}

export default function KanbanColumn({
  columnId,
  title,
  subtext,
  tasks,
  config,
  onUpdateTask,
  onDeleteTask,
  onAddTask,
}: Props) {
  return (
    <div
      className={`flex flex-col flex-shrink-0 w-[320px] rounded-2xl border ${config.wrapper} overflow-hidden h-full`}
    >
      {/* Column header */}
      <div className="px-5 pt-5 pb-3">
        <div className="flex items-center justify-between mb-2">
          <h2 className={`font-semibold text-lg ${config.header}`}>{title}</h2>
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${config.pill}`}>
            {tasks.length}
          </span>
        </div>
        <p className="text-sm text-gray-500 min-h-[40px] leading-relaxed">{subtext}</p>
      </div>

      {/* Drop zone */}
      <Droppable droppableId={columnId}>
        {(provided: DroppableProvided, snapshot: DroppableStateSnapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`flex-1 overflow-y-auto px-4 pb-4 space-y-4 transition-colors ${
              snapshot.isDraggingOver ? config.hover : ''
            }`}
          >
            {tasks.map((task, index) => (
              <Draggable key={task.id} draggableId={task.id} index={index}>
                {(dragProvided: DraggableProvided) => (
                  <div
                    ref={dragProvided.innerRef}
                    {...dragProvided.draggableProps}
                    {...dragProvided.dragHandleProps}
                  >
                    <TaskCard task={task} onUpdateTask={onUpdateTask} onDeleteTask={onDeleteTask} />
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}

            {/* Add Task Button */}
            <button
              onClick={() => onAddTask?.(columnId)}
              className={`w-full py-3 mt-4 rounded-xl border border-dashed flex items-center justify-center gap-2 text-sm font-medium transition-colors ${config.addBtn}`}
            >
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
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Add task
            </button>
          </div>
        )}
      </Droppable>
    </div>
  );
}
