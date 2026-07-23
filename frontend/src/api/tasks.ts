import client from './client';
import type { Task } from './types';

export const createTask = async (payload: {
  project_id: string;
  title: string;
  description?: string;
  category?: string;
  column?: string;
}): Promise<Task> => {
  const { data } = await client.post<Task>('/api/tasks', payload);
  return data;
};

export const updateTask = async (id: string, payload: Partial<Task>): Promise<Task> => {
  const { data } = await client.patch<Task>(`/api/tasks/${id}`, payload);
  return data;
};

export const moveTask = async (id: string, column: string, position?: number): Promise<void> => {
  await client.patch(`/api/tasks/${id}/column`, { column, position });
};

export const deleteTask = async (id: string): Promise<void> => {
  await client.delete(`/api/tasks/${id}`);
};
