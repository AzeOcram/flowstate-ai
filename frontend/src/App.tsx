import { useEffect, useState } from 'react';
import AppLayout from './components/layout/AppLayout';
import { apiGetProject } from './api/commands';
import type { Task } from './api/types';

const PROJECT_ID_KEY = 'flowstate_project_id';

export default function App() {
  const [projectId, setProjectId] = useState<string | null>(() =>
    localStorage.getItem(PROJECT_ID_KEY),
  );
  const [tasks, setTasks] = useState<Task[]>([]);

  // Hydrate board from DB on mount if we have a persisted project_id
  useEffect(() => {
    if (!projectId) return;
    apiGetProject(projectId)
      .then((data) => setTasks(data.tasks))
      .catch(() => {
        // If the project no longer exists, clear the stale ID
        localStorage.removeItem(PROJECT_ID_KEY);
        setProjectId(null);
      });
  }, [projectId]);

  function handleProjectCreated(id: string) {
    localStorage.setItem(PROJECT_ID_KEY, id);
    setProjectId(id);
  }

  function handleNewProject() {
    localStorage.removeItem(PROJECT_ID_KEY);
    setProjectId(null);
    setTasks([]);
  }

  return (
    <AppLayout
      projectId={projectId}
      tasks={tasks}
      onTasksChange={setTasks}
      onProjectCreated={handleProjectCreated}
      onNewProject={handleNewProject}
    />
  );
}
