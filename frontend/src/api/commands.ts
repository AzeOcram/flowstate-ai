import client from './client';
import type {
  Task,
  MoveColumnResponse,
  NotifyResponse,
  PersonasResponse,
  ProjectStateResponse,
  ReviewResponse,
  StuckStage2Response,
} from './types';

export const apiStuckRespond = (body: {
  session_token: string;
  answers: string[];
}): Promise<StuckStage2Response> => client.post('/api/stuck/respond', body).then((r) => r.data);

export const apiInvokeReview = (body: {
  project_id?: string;
  persona_id?: string;
  work?: string;
}): Promise<ReviewResponse> => client.post('/api/review', body).then((r) => r.data);

export const apiScheduleNotify = (body: {
  task_id?: string;
  scheduled_time?: string;
}): Promise<NotifyResponse> => client.post('/api/notify', body).then((r) => r.data);

export const apiMoveColumn = (
  taskId: string,
  column: string,
  position?: number,
): Promise<MoveColumnResponse> =>
  client.patch(`/api/tasks/${taskId}/column`, { column, position }).then((r) => r.data);

export const apiGetProject = (projectId: string): Promise<ProjectStateResponse> =>
  client.get(`/api/projects/${projectId}`).then((r) => r.data);

export const apiGetPersonas = (): Promise<PersonasResponse> =>
  client.get('/api/personas').then((r) => r.data);

export const apiAcceptReviewTasks = (
  sessionId: string,
  body: { suggested_tasks: { title: string; description: string }[] },
): Promise<{ tasks: Task[] }> =>
  client.post(`/api/review/${sessionId}/accept-tasks`, body).then((r) => r.data);

export const apiGetChatHistory = (projectId?: string): Promise<Record<string, unknown>[]> =>
  client.get(`/api/chat${projectId ? `?project_id=${projectId}` : ''}`).then((r) => r.data);

export const apiAcceptProjectTasks = (body: {
  project_id: string;
  tasks: Record<string, unknown>[];
}): Promise<Record<string, unknown>> =>
  client.post('/api/project/accept', body).then((r) => r.data);

export const apiClearHistory = (projectId?: string): Promise<{ success: boolean }> =>
  client.delete(`/api/chat${projectId ? `?project_id=${projectId}` : ''}`).then((r) => r.data);
