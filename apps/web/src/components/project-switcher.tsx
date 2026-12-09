import { FolderGit2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@scoutbook/ui/components/select';
import { useProject } from '@web/projects/ProjectContext';

/** Compact active-project control for the dashboard header (RFC 0043). */
export function ProjectSwitcher() {
  const { projects, activeProjectId, setActiveProjectId, loading } =
    useProject();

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
