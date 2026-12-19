import {
  Check,
  Eye,
  EyeOff,
  FolderGit2,
  Loader2,
  RotateCcw,
  Search,
  UserRound,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import type {
  AccessProjectCatalogItem,
  AccessProjectMatrix,
  AccessProjectUser,
} from '@scoutbook/types';
import { Badge } from '@scoutbook/ui/components/badge';
import { Button } from '@scoutbook/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@scoutbook/ui/components/card';
import { Input } from '@scoutbook/ui/components/input';
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { ConfirmDialog } from '@web/components/confirm-dialog';
import { PageHeader } from '@web/components/page-header';
import { accessApi, notifySuccess } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';
import { ROLE_LABELS } from '@web/lib/labels';
import { useProject } from '@web/projects/ProjectContext';

/** Admin Access · Projects — user → project visibility (RFC 0048). */
export function AccessProjectsPage() {
  const { token } = useAuth();
  const ability = useAbility();
  const { refreshProjects } = useProject();
  const isAdmin = ability.can('manage', 'AccessPolicy');

  const [users, setUsers] = useState<AccessProjectUser[]>([]);
  const [projects, setProjects] = useState<AccessProjectCatalogItem[]>([]);
  const [matrix, setMatrix] = useState<AccessProjectMatrix>({});
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!token || !isAdmin) return;
    return startEffectAsync(async (signal) => {
      setLoading(true);
      try {
        const result = await accessApi.getProjectMatrix(token);
        if (!signal.aborted) {
          setUsers(result.users);
          setProjects(result.projects);
          setMatrix(result.matrix);
          setSelectedUserId((prev) => {
            if (prev != null && result.users.some((u) => u.id === prev)) {
              return prev;
            }
            return result.users[0]?.id ?? null;
          });
        }
      } catch {
        // toast
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    });
  }, [token, isAdmin]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  const selectedUser = users.find((u) => u.id === selectedUserId) ?? null;
  const userKey = selectedUserId != null ? String(selectedUserId) : '';
  const flags = userKey ? (matrix[userKey] ?? {}) : {};

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const name = u.name.trim().toLowerCase();
      const email = u.email.toLowerCase();
      const role = ROLE_LABELS[u.role].toLowerCase();
      return name.includes(q) || email.includes(q) || role.includes(q);
    });
  }, [users, userQuery]);

  function toggleProject(projectId: number) {
    if (selectedUserId == null) return;
    const key = String(selectedUserId);
    const pid = String(projectId);
    setMatrix((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [pid]: !(prev[key]?.[pid] ?? true),
      },
    }));
  }

  function setAll(enabled: boolean) {
    if (selectedUserId == null) return;
    const key = String(selectedUserId);
    const next: Record<string, boolean> = {};
    for (const p of projects) {
      next[String(p.id)] = enabled;
    }
    setMatrix((prev) => ({ ...prev, [key]: next }));
  }

  function resetDefaults() {
    setAll(true);
  }

  async function save() {
    if (!token || selectedUserId == null) return;
    setSaving(true);
    try {
      const projectIds = projects
        .filter((p) => flags[String(p.id)] === true)
        .map((p) => p.id);
      const result = await accessApi.updateUserProjects(token, {
        userId: selectedUserId,
        projectIds,
      });
      setUsers(result.users);
      setProjects(result.projects);
      setMatrix(result.matrix);
      await refreshProjects();
      notifySuccess('Project access saved');
      setConfirmOpen(false);
    } catch {
      // toast
    } finally {
      setSaving(false);
    }
  }

  const enabledCount = projects.filter((p) => flags[String(p.id)]).length;

  return (
    <>
      <PageHeader
        title="Access · Projects"
        description="Choose which projects each user can open. Default is all until you restrict. Admin always sees every project."
      />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : users.length === 0 ? (
        <Card className="mx-auto w-full min-w-0 max-w-5xl overflow-hidden">
          <CardHeader className="px-4 sm:px-6">
            <CardTitle className="text-base">No assignable users</CardTitle>
            <CardDescription>
              Activate non-Admin users under Users, then assign projects here.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="mx-auto grid w-full min-w-0 max-w-5xl gap-4">
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="gap-2 px-4 sm:px-6">
              <CardTitle className="text-base">Who are you editing?</CardTitle>
              <CardDescription>
                Choose a person first, then set which projects they can open.
                Admin always sees every project and is not listed here.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 px-4 sm:px-6">
              {selectedUser ? (
                <div className="rounded-lg border border-border/80 bg-muted/30 px-3 py-2.5 sm:px-4">
                  <p className="text-xs font-medium text-muted-foreground">
                    Currently editing
                  </p>
                  <p className="text-sm font-semibold break-words">
                    {selectedUser.name.trim() || selectedUser.email}
                  </p>
                  <p className="text-xs text-muted-foreground break-all">
                    {selectedUser.email} · {ROLE_LABELS[selectedUser.role]}
                  </p>
                </div>
              ) : null}

              <div className="relative min-w-0">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search by name, email, or role"
                  className="h-11 min-h-11 w-full pl-9"
                  aria-label="Search users"
                />
              </div>

              {filteredUsers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No users match “{userQuery.trim()}”.
                </p>
              ) : (
                <ul
                  className="max-h-[22rem] divide-y divide-border/60 overflow-y-auto overflow-x-hidden rounded-lg border border-border/80"
                  role="listbox"
                  aria-label="User for project access"
                >
                  {filteredUsers.map((user) => {
                    const row = matrix[String(user.id)] ?? {};
                    const count = projects.filter((p) => row[String(p.id)])
                      .length;
                    const selected = user.id === selectedUserId;
                    const displayName = user.name.trim() || user.email;
                    return (
                      <li key={user.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => setSelectedUserId(user.id)}
                          className={[
                            'flex w-full min-w-0 touch-manipulation items-start gap-3 px-3 py-3 text-left transition-colors sm:px-4',
                            selected
                              ? 'bg-primary/10'
                              : 'bg-card hover:bg-muted/50',
                          ].join(' ')}
                        >
                          <span
                            className={[
                              'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border',
                              selected
                                ? 'border-primary/40 bg-primary text-primary-foreground'
                                : 'border-border bg-background text-muted-foreground',
                            ].join(' ')}
                          >
                            {selected ? (
                              <Check className="size-4" aria-hidden />
                            ) : (
                              <UserRound className="size-4" aria-hidden />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold break-words">
                              {displayName}
                            </span>
                            <span className="mt-0.5 block text-xs text-muted-foreground break-all">
                              {user.email}
                            </span>
                            <span className="mt-2 flex flex-wrap gap-1.5">
                              <Badge variant="outline">
                                {ROLE_LABELS[user.role]}
                              </Badge>
                              <Badge variant="outline">
                                Projects {count}/{projects.length}
                              </Badge>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {selectedUser ? (
            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="gap-2 px-4 sm:px-6">
                <CardTitle className="text-base">Projects</CardTitle>
                <CardDescription>
                  Show or hide projects in the switcher for{' '}
                  <span className="font-medium text-foreground">
                    {selectedUser.name.trim() || selectedUser.email}
                  </span>
                  .
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 px-4 sm:px-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <p className="min-w-0 text-sm text-muted-foreground">
                    {enabledCount} of {projects.length} projects visible
                  </p>
                  <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-11 touch-manipulation sm:min-h-9"
                      onClick={() => setAll(true)}
                    >
                      Show all
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-11 touch-manipulation sm:min-h-9"
                      onClick={() => setAll(false)}
                    >
                      Hide all
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-11 touch-manipulation sm:min-h-9"
                      onClick={resetDefaults}
                    >
                      <RotateCcw className="size-3.5" />
                      Defaults
                    </Button>
                  </div>
                </div>

                {projects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No projects yet. Create one under Settings.
                  </p>
                ) : (
                  <ul className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border/80 bg-muted/20">
                    {projects.map((project) => {
                      const on = flags[String(project.id)] === true;
                      return (
                        <li key={project.id}>
                          <button
                            type="button"
                            onClick={() => toggleProject(project.id)}
                            aria-pressed={on}
                            aria-label={`${project.name} ${on ? 'visible' : 'hidden'}`}
                            className="flex w-full min-w-0 touch-manipulation items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/50 sm:px-4"
                          >
                            <span
                              className={[
                                'flex size-10 shrink-0 items-center justify-center rounded-full border',
                                on
                                  ? 'border-primary/30 bg-primary/10 text-primary'
                                  : 'border-border bg-background text-muted-foreground',
                              ].join(' ')}
                            >
                              {on ? (
                                <Eye className="size-4" aria-hidden />
                              ) : (
                                <EyeOff className="size-4" aria-hidden />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2 text-sm font-medium break-words">
                                <FolderGit2
                                  className="size-3.5 shrink-0 text-muted-foreground"
                                  aria-hidden
                                />
                                {project.name}
                              </span>
                            </span>
                            <span
                              className={[
                                'inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
                                on
                                  ? 'bg-primary/10 text-primary'
                                  : 'bg-muted text-muted-foreground',
                              ].join(' ')}
                            >
                              {on ? (
                                <Check className="size-3" aria-hidden />
                              ) : null}
                              {on ? 'Visible' : 'Hidden'}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          ) : null}

          <div className="flex w-full justify-end">
            <Button
              type="button"
              className="min-h-11 w-full touch-manipulation sm:w-auto"
              disabled={saving || selectedUserId == null}
              onClick={() => setConfirmOpen(true)}
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              Save project access
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!saving) setConfirmOpen(open);
        }}
        title="Save project access?"
        description="This user’s project list will update on next refresh. They keep access to every project until you restrict them."
        confirmLabel="Save"
        busy={saving}
        onConfirm={() => void save()}
      />
    </>
  );
}
