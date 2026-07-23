// ---------------------------------------------------------------------------
// Shared response types — mirror SRS Section 5.4 JSON schemas exactly.
// ---------------------------------------------------------------------------

export interface ProjectResponse {
  branch: 'new' | 'existing';
  tasks: Task[];
  gaps: { description: string }[];
  project_id: string;
}

export interface StuckStage1Response {
  stage: 1;
  diagnostic_questions: string[];
  session_token: string;
}

export interface StuckStage2Response {
  block_type: 'overwhelm' | 'boredom' | 'fear' | 'no_direction';
  response: string;
  session_id: string;
}

export interface ReviewResponse {
  review_session_id: string;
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
  category?: string;
  progress?: number;
  position?: number;
  diagnosis_sessions?: { block_type: string };
  created_at?: string;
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

export interface PersonasResponse {
  personas: { id: string; name: string; description: string }[];
}
