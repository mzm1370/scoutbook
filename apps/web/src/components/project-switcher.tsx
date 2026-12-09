import { FolderGit2 } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@scoutbook/ui/components/select';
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
  const { projects, activeProjectId, activeProject, setActiveProjectId, loading } =
    useProject();
  const locked = useOnFeatureDetail();

  if (loading && projects.length === 0) {
    return (
      <span className="hidden text-xs text-muted-foreground sm:inline">
        Projects…
      </span>
    );
  }

  if (projects.length === 0) {
    return (
      <Link
        to="/settings"
        className="hidden max-w-[10rem] truncate text-xs text-muted-foreground underline-offset-4 hover:underline sm:inline"
      >
        Add a project
      </Link>
    );
  }

  if (locked) {
    return (
      <div
        className="flex min-w-0 max-w-[11rem] items-center gap-1.5 sm:max-w-[14rem]"
        title="Project is fixed while viewing a Feature"
      >
        <FolderGit2
          aria-hidden
          className="hidden size-4 shrink-0 text-muted-foreground sm:block"
        />
        <span
          className="truncate rounded-md border border-border/80 bg-muted/40 px-2 py-1.5 text-xs text-muted-foreground sm:text-sm"
          aria-label={`Project ${activeProject?.name ?? '—'} (locked on Feature detail)`}
        >
          {activeProject?.name ?? 'Project'}
        </span>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 max-w-[11rem] items-center gap-1.5 sm:max-w-[14rem]">
      <FolderGit2
        aria-hidden
        className="hidden size-4 shrink-0 text-muted-foreground sm:block"
      />
      <Select
        value={activeProjectId != null ? String(activeProjectId) : undefined}
        onValueChange={(value) => {
          if (value) setActiveProjectId(Number(value));
        }}
      >
        <SelectTrigger
          size="sm"
          className="h-9 min-h-9 w-full min-w-0 border-border/80 bg-background text-xs sm:text-sm"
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
