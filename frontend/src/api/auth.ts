import client from './client';

export interface User {
  id: string;
  email: string;
}

export const login = async (email: string): Promise<User> => {
  const { data } = await client.post<User>('/api/auth/login', { email });
  return data;
};
