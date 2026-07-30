import { useState, useEffect } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import {
  LayoutGrid,
  Folder,
  MessageSquare,
  Settings,
  Plus,
  Sparkles,
  ChevronDown,
} from 'lucide-react';
import { getProjects, type ProjectSummary } from '../../api/projects';
import { useAuth } from '../../contexts/AuthContext';

export default function Sidebar() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [isProjectsOpen, setIsProjectsOpen] = useState(true);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { projectId } = useParams();

  const fetchProjects = () => {
    getProjects().then(setProjects).catch(console.error);
  };

  useEffect(() => {
    fetchProjects();
    window.addEventListener('projectCreated', fetchProjects);
    return () => window.removeEventListener('projectCreated', fetchProjects);
  }, []);

  const handleNewProject = () => {
    navigate('/chat', { state: { newProject: true } });
  };

  return (
    <div className="w-[260px] flex-shrink-0 bg-brand-surface border-r border-brand-border flex flex-col h-full overflow-hidden text-gray-300">
      <div className="px-5 py-6 flex items-center gap-3 font-semibold text-white text-lg">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <svg
            className="w-5 h-5 text-white"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        FlowState AI
      </div>

      <div className="px-3 py-2 flex flex-col gap-1 flex-1 overflow-y-auto">
        <NavLink
          to={projectId ? `/board/${projectId}` : `/board/${projects[0]?.id || ''}`}
          className={({ isActive }: { isActive: boolean }) =>
            `w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${isActive ? 'bg-brand-surface-hover text-white' : 'hover:bg-brand-surface-hover hover:text-white'}`
          }
        >
          <LayoutGrid size={18} />
          Board
        </NavLink>

        <button
          onClick={() => setIsProjectsOpen(!isProjectsOpen)}
          className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors"
        >
          <div className="flex items-center gap-3">
            <Folder size={18} />
            Projects
          </div>
          <ChevronDown
            size={16}
            className={`transition-transform duration-200 ${isProjectsOpen ? 'rotate-0' : '-rotate-90'}`}
          />
        </button>

        {isProjectsOpen && (
          <div className="pl-9 pr-3 py-1 flex flex-col gap-1">
            <button
              onClick={handleNewProject}
              className="w-full flex items-center gap-3 px-3 py-2 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors text-sm text-brand-primary"
            >
              <Plus size={14} />
              New Project
            </button>
            {projects.map((p, i) => {
              const colors = [
                'bg-brand-primary',
                'bg-cyan-400',
                'bg-orange-400',
                'bg-green-400',
                'bg-pink-400',
              ];
              const color = colors[i % colors.length];
              return (
                <NavLink
                  key={p.id}
                  to={`/board/${p.id}`}
                  className={({ isActive }: { isActive: boolean }) =>
                    `w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${isActive ? 'bg-brand-surface-hover text-white' : 'hover:bg-brand-surface-hover hover:text-white'}`
                  }
                >
                  <div
                    className={`w-2 h-2 rounded-full flex-shrink-0 ${color} ${projectId === p.id ? 'shadow-[0_0_8px_rgba(82,93,249,0.6)]' : ''}`}
                  ></div>
                  <span className="truncate">{p.name}</span>
                </NavLink>
              );
            })}
          </div>
        )}

        <NavLink
          to="/chat"
          state={projectId ? { projectId } : undefined}
          className={({ isActive }: { isActive: boolean }) =>
            `w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${isActive ? 'bg-brand-surface-hover text-white' : 'hover:bg-brand-surface-hover hover:text-white'}`
          }
        >
          <MessageSquare size={18} />
          Chat
        </NavLink>
        <button className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-brand-surface-hover hover:text-white rounded-xl font-medium transition-colors">
          <Settings size={18} />
          Settings
        </button>
      </div>

      <div className="p-4 mx-3 mb-4 rounded-2xl bg-gradient-to-b from-[#1a1f33] to-[#121626] border border-[#2c334d] shrink-0">
        <div className="w-8 h-8 rounded-full bg-[#2a3047] flex items-center justify-center mb-3 text-brand-primary">
          <Sparkles size={16} fill="currentColor" />
        </div>
        <h3 className="font-semibold text-white mb-1">Stuck?</h3>
        <p className="text-xs text-gray-400 mb-4 leading-relaxed">
          Let FlowState AI help you get unstuck.
        </p>
        <button
          onClick={() => navigate('/chat', projectId ? { state: { projectId } } : undefined)}
          className="w-full py-2.5 bg-brand-primary hover:bg-brand-primary-hover text-white rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
        >
          Chat with AI
        </button>
      </div>

      <div
        onClick={logout}
        className="p-4 border-t border-brand-border flex items-center justify-between cursor-pointer hover:bg-brand-surface-hover transition-colors shrink-0"
      >
        <div className="flex items-center gap-3 truncate">
          <div className="w-8 h-8 flex-shrink-0 rounded-full bg-[#1e263d] text-[#8c9eff] flex items-center justify-center font-medium shadow-inner uppercase">
            {user?.email[0] || 'U'}
          </div>
          <div className="flex flex-col truncate">
            <span className="font-medium text-sm text-gray-200 truncate">
              {user?.email.split('@')[0]}
            </span>
            <span className="text-[10px] text-gray-500">Sign Out</span>
          </div>
        </div>
      </div>
    </div>
  );
}
