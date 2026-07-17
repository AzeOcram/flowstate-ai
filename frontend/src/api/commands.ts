import client from './client';
import type {
  MoveColumnResponse,
  NotifyResponse,
  ProjectResponse,
  ProjectStateResponse,
  ReviewResponse,
  StuckResponse,
} from './types';

export const apiInvokeProject = (body: {
  idea?: string;
  branch?: 'new' | 'existing';
}): Promise<ProjectResponse> => client.post('/api/project', body).then((r) => r.data);

export const apiInvokeStuck = (body: {
  project_id?: string;
  task_id?: string;
}): Promise<StuckResponse> => client.post('/api/stuck', body).then((r) => r.data);

export const apiInvokeReview = (body: {
  project_id?: string;
  persona_id?: string;
  work?: string;
}): Promise<ReviewResponse> => client.post('/api/review', body).then((r) => r.data);

export const apiScheduleNotify = (body: {
  task_id?: string;
  scheduled_time?: string;
}): Promise<NotifyResponse> => client.post('/api/notify', body).then((r) => r.data);

export const apiMoveColumn = (taskId: string, column: string): Promise<MoveColumnResponse> =>
  client.patch(`/api/tasks/${taskId}/column`, { column }).then((r) => r.data);

export const apiGetProject = (projectId: string): Promise<ProjectStateResponse> =>
  client.get(`/api/projects/${projectId}`).then((r) => r.data);
