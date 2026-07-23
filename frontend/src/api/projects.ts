import client from './client';
import type { ProjectStateResponse } from './types';

export interface ProjectSummary {
  id: string;
  name: string;
  state: string;
  created_at: string;
}

export const getProjects = async (): Promise<ProjectSummary[]> => {
  const { data } = await client.get<{ projects: ProjectSummary[] }>('/api/projects');
  return data.projects;
};

export const getProject = async (id: string): Promise<ProjectStateResponse> => {
  const { data } = await client.get<ProjectStateResponse>(`/api/projects/${id}`);
  return data;
};
