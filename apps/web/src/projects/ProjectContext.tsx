import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Project } from '@scoutbook/types';
import { useAuth } from '@web/auth/AuthContext';
import { projectsApi } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';

const STORAGE_KEY = 'scoutbook.activeProjectId';

type ProjectContextValue = {
  projects: Project[];
  activeProject: Project | null;
  activeProjectId: number | null;
  loading: boolean;
  setActiveProjectId: (id: number | null) => void;
  refreshProjects: () => Promise<void>;
};

const ProjectContext = createContext<ProjectContextValue | null>(null);

function readStoredId(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectIdState] = useState<number | null>(
    () => readStoredId(),
  );
  const [loading, setLoading] = useState(true);

  const setActiveProjectId = useCallback((id: number | null) => {
    setActiveProjectIdState(id);
    try {
      if (id == null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, String(id));
    } catch {
      // ignore quota
    }
  }, []);

  const refreshProjects = useCallback(async () => {
    if (!token) {
      setProjects([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const rows = await projectsApi.list(token);
      setProjects(rows);
      const stored = readStoredId();
      const stillValid =
        stored != null && rows.some((p) => p.id === stored);
      if (stillValid) {
        setActiveProjectIdState(stored);
      } else if (rows[0]) {
        setActiveProjectId(rows[0].id);
      } else {
        setActiveProjectId(null);
      }
    } catch {
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [token, setActiveProjectId]);

  useEffect(() => {
    if (!token) {
      setProjects([]);
      setLoading(false);
      return;
    }
    return startEffectAsync(async (ctl) => {
      setLoading(true);
      try {
        const rows = await projectsApi.list(token);
        if (ctl.cancelled) return;
        setProjects(rows);
        const stored = readStoredId();
        const stillValid =
          stored != null && rows.some((p) => p.id === stored);
        if (stillValid) {
          setActiveProjectIdState(stored);
        } else if (rows[0]) {
          setActiveProjectId(rows[0].id);
        } else {
          setActiveProjectId(null);
        }
      } catch {
        if (!ctl.cancelled) setProjects([]);
      } finally {
        if (!ctl.cancelled) setLoading(false);
      }
    });
  }, [token, setActiveProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );

  const value = useMemo(
    () => ({
      projects,
      activeProject,
      activeProjectId,
      loading,
      setActiveProjectId,
      refreshProjects,
    }),
    [
      projects,
      activeProject,
      activeProjectId,
      loading,
      setActiveProjectId,
      refreshProjects,
    ],
  );

  return (
    <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error('useProject must be used within ProjectProvider');
  }
  return ctx;
}
