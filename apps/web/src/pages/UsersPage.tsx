import {
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Loader2,
  Pencil,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import {
  USER_ROLES,
  type ManagedUser,
  type UserRole,
} from '@scoutbook/types';
import { Badge } from '@scoutbook/ui/components/badge';
import { Button } from '@scoutbook/ui/components/button';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@scoutbook/ui/components/card';
import { Field, FieldLabel } from '@scoutbook/ui/components/field';
import { Input } from '@scoutbook/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@scoutbook/ui/components/select';
import { Skeleton } from '@scoutbook/ui/components/skeleton';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@scoutbook/ui/components/tooltip';
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { ConfirmDialog } from '@web/components/confirm-dialog';
import { PageHeader } from '@web/components/page-header';
import { notifyError, notifySuccess, usersApi } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';
import { ROLE_LABELS } from '@web/lib/labels';

type PendingConfirm =
  | {
      kind: 'delete-one';
      user: ManagedUser;
    }
  | {
      kind: 'delete-selected';
      ids: number[];
    }
  | {
      kind: 'delete-page';
      ids: number[];
    };

const PAGE_SIZE = 10;

function ActionIconButton({
  label,
  variant = 'outline',
  disabled,
  onClick,
  children,
}: {
  label: string;
  variant?: 'default' | 'outline' | 'secondary' | 'destructive';
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size="icon"
          className="size-11 shrink-0 touch-manipulation sm:size-9"
          disabled={disabled}
          onClick={onClick}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

function UsersListSkeleton() {
  return (
    <div
      className="mx-auto grid w-full min-w-0 max-w-3xl gap-3"
      aria-busy="true"
    >
      {Array.from({ length: 3 }, (_, i) => (
        <Card key={i} className="min-w-0 overflow-hidden">
          <CardHeader className="gap-3 px-4 sm:px-6">
            <div className="flex items-start gap-3">
              <Skeleton className="mt-1 size-4 shrink-0 rounded" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-5 w-48 max-w-full" />
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
              </div>
            </div>
            <div className="flex w-full justify-end gap-2">
              <Skeleton className="size-11 shrink-0 rounded-md sm:size-9" />
              <Skeleton className="size-11 shrink-0 rounded-md sm:size-9" />
              <Skeleton className="size-11 shrink-0 rounded-md sm:size-9" />
              <Skeleton className="size-11 shrink-0 rounded-md sm:size-9" />
            </div>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}

/** Admin manage Scoutbook users (RFC 0046). */
export function UsersPage() {
  const { token, user: me } = useAuth();
  const ability = useAbility();
  const isAdmin = ability.can('manage', 'User');
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('DEVELOPER');
  const [changingPassword, setChangingPassword] =
    useState<ManagedUser | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(
    null,
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!token || !isAdmin) return;
    return startEffectAsync(async (signal) => {
      setLoading(true);
      try {
        const result = await usersApi.list(token, {
          page,
          pageSize: PAGE_SIZE,
        });
        if (!signal.aborted) {
          setUsers(result.items);
          setTotal(result.total);
          setTotalPages(result.totalPages);
          setSelected(new Set());
        }
      } catch {
        // toast
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    });
  }, [token, isAdmin, page, reloadKey]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  function refresh() {
    setReloadKey((k) => k + 1);
  }

  function toggleOne(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePage() {
    const ids = users.map((u) => u.id);
    const allSelected = ids.length > 0 && ids.every((id) => selected.has(id));
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const id of ids) next.delete(id);
      } else {
        for (const id of ids) next.add(id);
      }
      return next;
    });
  }

  async function setStatus(user: ManagedUser, status: 'ACTIVE' | 'PENDING') {
    if (!token) return;
    setBusyId(user.id);
    try {
      const updated = await usersApi.updateStatus(token, user.id, { status });
      setUsers((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      notifySuccess(
        status === 'ACTIVE' ? 'User activated' : 'User deactivated',
        user.email,
      );
    } catch {
      // toast
    } finally {
      setBusyId(null);
    }
  }

  function openEdit(user: ManagedUser) {
    closePassword();
    setEditing(user);
    setEditName(user.name ?? '');
    setEditEmail(user.email);
    setEditRole(user.role);
  }

  function closeEdit() {
    setEditing(null);
  }

  function openPassword(user: ManagedUser) {
    closeEdit();
    setChangingPassword(user);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  }

  function closePassword() {
    setChangingPassword(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  }

  async function saveEdit() {
    if (!token || !editing) return;
    const name = editName.trim();
    const email = editEmail.trim();
    if (!name || !email) {
      notifyError('Name and email are required.');
      return;
    }
    setBusyId(editing.id);
    try {
      const updated = await usersApi.update(token, editing.id, {
        name,
        email,
        role: editRole,
      });
      setUsers((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      notifySuccess('User updated', updated.email);
      closeEdit();
    } catch {
      // toast
    } finally {
      setBusyId(null);
    }
  }

  async function savePassword() {
    if (!token || !changingPassword) return;
    if (currentPassword.length < 8 || newPassword.length < 8) {
      notifyError('Passwords must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      notifyError('New password and confirmation do not match.');
      return;
    }
    setBusyId(changingPassword.id);
    try {
      await usersApi.changePassword(token, changingPassword.id, {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      notifySuccess('Password changed', changingPassword.email);
      closePassword();
    } catch {
      // toast
    } finally {
      setBusyId(null);
    }
  }

  function requestDeleteOne(user: ManagedUser) {
    if (me && user.id === me.id) {
      notifyError('You cannot delete your own account.');
      return;
    }
    setPendingConfirm({ kind: 'delete-one', user });
  }

  function requestDeleteSelected() {
    if (selected.size === 0) return;
    const ids = [...selected].filter((id) => id !== me?.id);
    if (ids.length === 0) {
      notifyError('Nothing to delete (cannot delete your own account).');
      return;
    }
    setPendingConfirm({ kind: 'delete-selected', ids });
  }

  function requestDeleteAllOnPage() {
    if (users.length === 0) return;
    const ids = users.map((u) => u.id).filter((id) => id !== me?.id);
    if (ids.length === 0) {
      notifyError('Nothing to delete on this page.');
      return;
    }
    setPendingConfirm({ kind: 'delete-page', ids });
  }

  async function runPendingConfirm() {
    if (!token || !pendingConfirm) return;

    if (pendingConfirm.kind === 'delete-one') {
      const user = pendingConfirm.user;
      setBusyId(user.id);
      try {
        await usersApi.remove(token, user.id);
        notifySuccess('User deleted', user.email);
        setPendingConfirm(null);
        if (users.length <= 1 && page > 1) {
          setPage((p) => p - 1);
        } else {
          refresh();
        }
      } catch {
        // toast
      } finally {
        setBusyId(null);
      }
      return;
    }

    const ids = pendingConfirm.ids;
    setBulkBusy(true);
    try {
      const result = await usersApi.bulkDelete(token, { ids });
      notifySuccess(
        `Deleted ${result.deleted}`,
        result.skipped > 0 ? `${result.skipped} skipped` : undefined,
      );
      setSelected(new Set());
      setPendingConfirm(null);
      if (pendingConfirm.kind === 'delete-page') {
        if (page > 1 && result.deleted >= users.length - 1) {
          setPage((p) => p - 1);
        } else {
          refresh();
        }
      } else if (users.length <= result.deleted && page > 1) {
        setPage((p) => p - 1);
      } else {
        refresh();
      }
    } catch {
      // toast
    } finally {
      setBulkBusy(false);
    }
  }

  const confirmBusy =
    pendingConfirm?.kind === 'delete-one'
      ? busyId === pendingConfirm.user.id
      : bulkBusy;

  const confirmCopy = (() => {
    if (!pendingConfirm) {
      return {
        title: '',
        description: '',
      };
    }
    if (pendingConfirm.kind === 'delete-one') {
      return {
        title: 'Delete user?',
        description: `Delete “${pendingConfirm.user.email}”? This cannot be undone.`,
      };
    }
    if (pendingConfirm.kind === 'delete-selected') {
      const n = pendingConfirm.ids.length;
      return {
        title: 'Delete selected users?',
        description: `Delete ${n} selected user${n === 1 ? '' : 's'}? This cannot be undone.`,
      };
    }
    const n = pendingConfirm.ids.length;
    return {
      title: 'Delete users on this page?',
      description: `Delete all ${n} user${n === 1 ? '' : 's'} on this page? This cannot be undone.`,
    };
  })();

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);
  const pageIds = users.map((u) => u.id);
  const allPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const selectedCount = selected.size;

  return (
    <>
      <PageHeader
        title="Users"
        description="Activate, edit profile, change password, or remove accounts."
      />

      {loading ? (
        <UsersListSkeleton />
      ) : (
        <div className="mx-auto grid w-full min-w-0 max-w-3xl gap-3">
          {users.length === 0 ? (
            <p className="text-sm text-muted-foreground">No users yet.</p>
          ) : (
            <>
              <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/70 bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 text-sm touch-manipulation">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    checked={allPageSelected}
                    onChange={togglePage}
                  />
                  <span className="min-w-0">
                    Select page
                    {selectedCount > 0 ? (
                      <span className="text-muted-foreground">
                        {' '}
                        · {selectedCount} selected
                      </span>
                    ) : null}
                  </span>
                </label>
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 w-full touch-manipulation sm:min-h-9 sm:w-auto"
                    disabled={bulkBusy || users.length === 0}
                    onClick={requestDeleteAllOnPage}
                  >
                    {bulkBusy ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" aria-hidden />
                    )}
                    <span className="truncate">Delete page</span>
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="min-h-11 w-full touch-manipulation sm:min-h-9 sm:w-auto"
                    disabled={bulkBusy || selectedCount === 0}
                    onClick={requestDeleteSelected}
                  >
                    {bulkBusy ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" aria-hidden />
                    )}
                    <span className="truncate">
                      Delete
                      {selectedCount > 0 ? ` (${selectedCount})` : ''}
                    </span>
                  </Button>
                </div>
              </div>

              {users.map((user) => {
                const isSelf = me?.id === user.id;
                const busy = busyId === user.id;
                return (
                  <Card key={user.id} className="min-w-0 overflow-hidden">
                    <CardHeader className="gap-3 px-4 sm:px-6">
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <input
                            type="checkbox"
                            className="mt-1.5 size-4 shrink-0 accent-primary"
                            checked={selected.has(user.id)}
                            disabled={isSelf}
                            aria-label={`Select ${user.email}`}
                            onChange={() => toggleOne(user.id)}
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <CardTitle className="break-words text-base leading-snug">
                              {user.name?.trim() || user.email}
                              {isSelf ? (
                                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                  (you)
                                </span>
                              ) : null}
                            </CardTitle>
                            {user.name?.trim() ? (
                              <p className="break-all text-sm text-muted-foreground">
                                {user.email}
                              </p>
                            ) : null}
                            <CardDescription className="flex flex-wrap gap-1.5">
                              <Badge variant="secondary">
                                {ROLE_LABELS[user.role] ?? user.role}
                              </Badge>
                              <Badge
                                variant={
                                  user.status === 'ACTIVE'
                                    ? 'default'
                                    : 'outline'
                                }
                              >
                                {user.status === 'ACTIVE'
                                  ? 'Active'
                                  : 'Pending'}
                              </Badge>
                            </CardDescription>
                            <p className="text-xs text-muted-foreground">
                              Joined{' '}
                              {new Date(user.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {editing?.id === user.id ? (
                          <div className="grid w-full min-w-0 gap-3 rounded-lg border border-dashed p-3 sm:max-w-sm sm:shrink-0">
                            <Field>
                              <FieldLabel htmlFor={`edit-name-${user.id}`}>
                                Name
                              </FieldLabel>
                              <Input
                                id={`edit-name-${user.id}`}
                                className="h-11 min-h-11 w-full"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                autoComplete="off"
                                required
                              />
                            </Field>
                            <Field>
                              <FieldLabel htmlFor={`edit-email-${user.id}`}>
                                Email
                              </FieldLabel>
                              <Input
                                id={`edit-email-${user.id}`}
                                type="email"
                                className="h-11 min-h-11 w-full"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                autoComplete="off"
                                required
                              />
                            </Field>
                            <Field>
                              <FieldLabel>Role</FieldLabel>
                              <Select
                                value={editRole}
                                onValueChange={(v) =>
                                  setEditRole(v as UserRole)
                                }
                              >
                                <SelectTrigger className="h-11 min-h-11 w-full">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {USER_ROLES.map((role) => (
                                    <SelectItem key={role} value={role}>
                                      {ROLE_LABELS[role]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </Field>
                            <div className="flex w-full justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-11 flex-1 touch-manipulation sm:min-h-9 sm:flex-none"
                                onClick={closeEdit}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                className="min-h-11 flex-1 touch-manipulation sm:min-h-9 sm:flex-none"
                                disabled={busy}
                                onClick={() => void saveEdit()}
                              >
                                {busy ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : null}
                                Save
                              </Button>
                            </div>
                          </div>
                        ) : changingPassword?.id === user.id ? (
                          <div className="grid w-full min-w-0 gap-3 rounded-lg border border-dashed p-3 sm:max-w-sm sm:shrink-0">
                            <Field>
                              <FieldLabel
                                htmlFor={`pw-current-${user.id}`}
                              >
                                Current password
                              </FieldLabel>
                              <Input
                                id={`pw-current-${user.id}`}
                                type="password"
                                className="h-11 min-h-11 w-full"
                                value={currentPassword}
                                onChange={(e) =>
                                  setCurrentPassword(e.target.value)
                                }
                                autoComplete="current-password"
                                minLength={8}
                                required
                              />
                            </Field>
                            <Field>
                              <FieldLabel htmlFor={`pw-new-${user.id}`}>
                                New password
                              </FieldLabel>
                              <Input
                                id={`pw-new-${user.id}`}
                                type="password"
                                className="h-11 min-h-11 w-full"
                                value={newPassword}
                                onChange={(e) =>
                                  setNewPassword(e.target.value)
                                }
                                autoComplete="new-password"
                                minLength={8}
                                required
                              />
                            </Field>
                            <Field>
                              <FieldLabel
                                htmlFor={`pw-confirm-${user.id}`}
                              >
                                Confirm password
                              </FieldLabel>
                              <Input
                                id={`pw-confirm-${user.id}`}
                                type="password"
                                className="h-11 min-h-11 w-full"
                                value={confirmPassword}
                                onChange={(e) =>
                                  setConfirmPassword(e.target.value)
                                }
                                autoComplete="new-password"
                                minLength={8}
                                required
                              />
                            </Field>
                            <div className="flex w-full justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-11 flex-1 touch-manipulation sm:min-h-9 sm:flex-none"
                                onClick={closePassword}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                className="min-h-11 flex-1 touch-manipulation sm:min-h-9 sm:flex-none"
                                disabled={busy}
                                onClick={() => void savePassword()}
                              >
                                {busy ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : null}
                                Change password
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex w-full shrink-0 flex-wrap justify-end gap-2 sm:w-auto">
                            {user.status === 'PENDING' ? (
                              <ActionIconButton
                                label="Activate"
                                variant="default"
                                disabled={busy}
                                onClick={() => void setStatus(user, 'ACTIVE')}
                              >
                                {busy ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <UserCheck className="size-4" aria-hidden />
                                )}
                              </ActionIconButton>
                            ) : (
                              <ActionIconButton
                                label="Deactivate"
                                variant="secondary"
                                disabled={busy || isSelf}
                                onClick={() => void setStatus(user, 'PENDING')}
                              >
                                {busy ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <UserX className="size-4" aria-hidden />
                                )}
                              </ActionIconButton>
                            )}
                            <ActionIconButton
                              label="Edit"
                              disabled={busy}
                              onClick={() => openEdit(user)}
                            >
                              <Pencil className="size-4" aria-hidden />
                            </ActionIconButton>
                            <ActionIconButton
                              label="Change password"
                              disabled={busy}
                              onClick={() => openPassword(user)}
                            >
                              <KeyRound className="size-4" aria-hidden />
                            </ActionIconButton>
                            <ActionIconButton
                              label="Delete"
                              variant="destructive"
                              disabled={busy || isSelf}
                              onClick={() => requestDeleteOne(user)}
                            >
                              {busy ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                <Trash2 className="size-4" aria-hidden />
                              )}
                            </ActionIconButton>
                          </div>
                        )}
                      </div>
                    </CardHeader>
                  </Card>
                );
              })}
            </>
          )}

          {total > 0 ? (
            <div className="flex min-w-0 flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {rangeStart}–{rangeEnd} of {total}
              </p>
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 w-full touch-manipulation sm:min-h-9 sm:w-auto"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-4" aria-hidden />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 w-full touch-manipulation sm:min-h-9 sm:w-auto"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={pendingConfirm != null}
        onOpenChange={(open) => {
          if (!open && !confirmBusy) setPendingConfirm(null);
        }}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel="Delete"
        variant="destructive"
        busy={confirmBusy}
        onConfirm={() => void runPendingConfirm()}
      />
    </>
  );
}
