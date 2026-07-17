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
  tasks: Task[];
  accentClass: string;
}

export default function KanbanColumn({ columnId, title, tasks, accentClass }: Props) {
  return (
    <div className="flex flex-col min-w-0 flex-1">
      {/* Column header */}
      <div className={`flex items-center gap-2 px-3 py-2.5 rounded-t-xl ${accentClass}`}>
        <span className="text-xs font-semibold uppercase tracking-widest">{title}</span>
        <span className="ml-auto text-xs font-bold opacity-60">{tasks.length}</span>
      </div>

      {/* Drop zone */}
      <Droppable droppableId={columnId}>
        {(provided: DroppableProvided, snapshot: DroppableStateSnapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`flex-1 min-h-[120px] rounded-b-xl p-2 space-y-2 transition-colors ${
              snapshot.isDraggingOver ? 'bg-indigo-50' : 'bg-gray-100'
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
                    <TaskCard task={task} />
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  );
}
