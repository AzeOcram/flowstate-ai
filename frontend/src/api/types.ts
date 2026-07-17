// ---------------------------------------------------------------------------
// Shared response types — mirror SRS Section 5.4 JSON schemas exactly.
// These types are intentionally minimal (stub-safe). Week 2 will expand them.
// ---------------------------------------------------------------------------

export interface ProjectResponse {
  branch: 'new' | 'existing';
  tasks: { title: string; description: string }[];
  gaps: { description: string }[];
}

export interface StuckResponse {
  diagnostic_questions: string[];
}

export interface StuckStage2Response {
  block_type: 'overwhelm' | 'boredom' | 'fear' | 'no_direction';
  response: string;
}

export interface ReviewResponse {
  persona: string;
  feedback: string;
  suggested_tasks: { title: string; description: string }[];
}

export interface NotifyResponse {
  reminder_id: string;
  scheduled_time: string;
  delivery_status: 'pending' | 'delivered' | 'failed';
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  column: 'todo' | 'in_progress' | 'stuck' | 'done';
  created_by_command: 'project' | 'review' | 'manual';
}

export interface ProjectStateResponse {
  id: string;
  name: string;
  tasks: Task[];
  sessions: unknown[];
}

export interface MoveColumnResponse {
  task_id: string;
  column: string;
}
