import { FolderGit2 } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@scoutbook/ui/components/select';
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { useProject } from '@web/projects/ProjectContext';

/** True on `/features/:id` detail (not list or `/features/new`). */
function useOnFeatureDetail(): boolean {
  const { pathname } = useLocation();
  const { id } = useParams();
  if (!pathname.startsWith('/features/')) return false;
  if (pathname.startsWith('/features/new')) return false;
  // Prefer param when nested under :id route; else parse path.
  if (id != null && id !== 'new' && Number.isFinite(Number(id))) return true;
  const segment = pathname.split('/')[2];
  return Boolean(segment && /^\d+$/.test(segment));
}

/** Compact active-project control for the dashboard header (RFC 0043). */
export function ProjectSwitcher() {
  const { user } = useAuth();
  const { projects, activeProjectId, activeProject, setActiveProjectId, loading } =
    useProject();
  const ability = useAbility();
  const canManageProjects = ability.can('manage', 'Project');
  const locked = useOnFeatureDetail();

  /** Admin uses System-only nav — project scope is irrelevant (RFC 0047 / 0048). */
  if (user?.role === 'ADMIN') {
    return null;
  }

  if (loading && projects.length === 0) {
    return (
      <span className="hidden text-xs text-muted-foreground sm:inline">
        Projects…
      </span>
    );
  }

  if (projects.length === 0) {
    if (canManageProjects) {
      return (
        <Link
          to="/settings"
          className="hidden max-w-[10rem] truncate text-xs text-muted-foreground underline-offset-4 hover:underline sm:inline"
        >
          Add a project
        </Link>
      );
    }
    return (
      <span className="hidden max-w-[12rem] truncate text-xs text-muted-foreground sm:inline">
        Ask Admin for a project
      </span>
    );
  }

  if (locked) {
    return (
      <div
        className="flex min-h-10 min-w-0 max-w-[9.5rem] shrink items-center gap-1.5 sm:max-w-[14rem]"
        title="Project is fixed while viewing a Feature"
      >
        <FolderGit2
          aria-hidden
          className="hidden size-4 shrink-0 text-muted-foreground md:block"
        />
        <span
          className="flex h-10 min-h-10 w-full min-w-0 items-center truncate rounded-lg border border-border bg-muted/40 px-2.5 text-sm text-muted-foreground"
          aria-label={`Project ${activeProject?.name ?? '—'} (locked on Feature detail)`}
        >
          {activeProject?.name ?? 'Project'}
        </span>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 max-w-[9.5rem] shrink items-center gap-1.5 sm:max-w-[14rem]">
      <FolderGit2
        aria-hidden
        className="hidden size-4 shrink-0 text-muted-foreground md:block"
      />
      <Select
        value={activeProjectId != null ? String(activeProjectId) : undefined}
        onValueChange={(value) => {
          if (value) setActiveProjectId(Number(value));
        }}
      >
        <SelectTrigger
          className="h-10 min-h-10 w-full min-w-0 rounded-lg border-border bg-background px-2.5 text-sm hover:bg-muted/60"
          aria-label="Active project"
        >
          <SelectValue placeholder="Project" />
        </SelectTrigger>
        <SelectContent>
          {projects.map((project) => (
            <SelectItem key={project.id} value={String(project.id)}>
              {project.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
