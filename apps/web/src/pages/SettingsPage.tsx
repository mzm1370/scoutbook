import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Settings2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  DOCS_SYNC_AUTH_MODES,
  type AiConnection,
  type CreateProjectRequest,
  type DocsSyncAuthMode,
  type Project,
  type UpdateProjectRequest,
} from '@scoutbook/types';
import { z } from 'zod';
import { Button } from '@scoutbook/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@scoutbook/ui/components/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@scoutbook/ui/components/field';
import { Input } from '@scoutbook/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@scoutbook/ui/components/select';
import { Textarea } from '@scoutbook/ui/components/textarea';
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { PageHeader } from '@web/components/page-header';
import { aiApi, notifySuccess, projectsApi } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';
import { useProject } from '@web/projects/ProjectContext';

const schema = z
  .object({
    name: z.string().trim().min(1).max(80),
    repoUrl: z
      .string()
      .trim()
      .min(3, { error: 'Repo URL or owner/repo required' })
      .max(300),
    authMode: z.enum(['PAT', 'GITHUB_APP']),
    token: z.string().trim().max(500).optional(),
    githubAppId: z.string().trim().max(32).optional(),
    githubInstallationId: z.string().trim().max(32).optional(),
    githubAppPrivateKey: z.string().trim().max(16000).optional(),
  })
  .superRefine((values, ctx) => {
    if (values.authMode === 'PAT' && values.token && values.token.length < 8) {
      ctx.addIssue({
        code: 'custom',
        path: ['token'],
        message: 'PAT must be at least 8 characters',
      });
    }
  });

type FormValues = z.infer<typeof schema>;

const aiKeySchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(8, { error: 'API key must be at least 8 characters' })
    .max(500),
});

type AiKeyFormValues = z.infer<typeof aiKeySchema>;

const AUTH_MODE_LABELS: Record<DocsSyncAuthMode, string> = {
  PAT: 'Fine-grained PAT',
  GITHUB_APP: 'GitHub App (short-lived token)',
};

export function SettingsPage() {
  const { token } = useAuth();
  const ability = useAbility();
  const isPo = ability.can('manage', 'Project');
  const canManageAi = ability.can('manage', 'AiConnection');
  const { refreshProjects } = useProject();
  const [projects, setProjects] = useState<Project[]>([]);
  const [editing, setEditing] = useState<Project | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [aiConnection, setAiConnection] = useState<AiConnection | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      repoUrl: '',
      authMode: 'PAT',
      token: '',
      githubAppId: '',
      githubInstallationId: '',
      githubAppPrivateKey: '',
    },
    mode: 'onTouched',
  });

  const authMode = useWatch({ control, name: 'authMode' });

  const {
    register: registerAi,
    handleSubmit: handleSubmitAi,
    reset: resetAi,
    formState: { errors: aiErrors, isSubmitting: aiSubmitting },
  } = useForm<AiKeyFormValues>({
    resolver: zodResolver(aiKeySchema),
    defaultValues: { apiKey: '' },
    mode: 'onTouched',
  });

  useEffect(() => {
    if (!token) return;
    return startEffectAsync(async (ctl) => {
      setLoading(true);
      try {
        const [rows, aiStatus] = await Promise.all([
          projectsApi.list(token),
          aiApi.getConnection(token),
        ]);
        if (!ctl.cancelled) {
          setProjects(rows);
          setAiConnection(aiStatus);
        }
      } catch {
        if (!ctl.cancelled) {
          setProjects([]);
          setAiConnection(null);
        }
      } finally {
        if (!ctl.cancelled) setLoading(false);
      }
    });
  }, [token]);

  function openCreate() {
    setEditing(null);
    setShowForm(true);
    reset({
      name: '',
      repoUrl: '',
      authMode: 'PAT',
      token: '',
      githubAppId: '',
      githubInstallationId: '',
      githubAppPrivateKey: '',
    });
  }

  function openEdit(project: Project) {
    setEditing(project);
    setShowForm(true);
    reset({
      name: project.name,
      repoUrl: project.repoUrl,
      authMode: project.authMode,
      token: '',
      githubAppId: project.githubAppId ?? '',
      githubInstallationId: project.githubInstallationId ?? '',
      githubAppPrivateKey: '',
    });
  }

  async function onSave(values: FormValues) {
    if (!token || !isPo) return;
    const sameMode = editing?.authMode === values.authMode;
    const hasCreds = Boolean(editing?.hasToken && sameMode);

    if (values.authMode === 'PAT') {
      if (!editing && !(values.token && values.token.length >= 8)) {
        setError('token', {
          type: 'manual',
          message: 'PAT required on first connect (min 8 chars)',
        });
        return;
      }
      if (editing && !hasCreds && !(values.token && values.token.length >= 8)) {
        setError('token', {
          type: 'manual',
          message: 'PAT required when switching to PAT',
        });
        return;
      }
    } else {
      const missingApp =
        !(values.githubAppId && values.githubAppId.length > 0) &&
        !editing?.githubAppId;
      const missingInstall =
        !(values.githubInstallationId && values.githubInstallationId.length > 0) &&
        !editing?.githubInstallationId;
      const missingKey =
        !(values.githubAppPrivateKey && values.githubAppPrivateKey.length >= 32) &&
        !hasCreds;
      if (missingApp) {
        setError('githubAppId', { type: 'manual', message: 'App id required' });
        return;
      }
      if (missingInstall) {
        setError('githubInstallationId', {
          type: 'manual',
          message: 'Installation id required',
        });
        return;
      }
      if (!editing && missingKey) {
        setError('githubAppPrivateKey', {
          type: 'manual',
          message: 'Private key PEM required on first App connect',
        });
        return;
      }
    }

    try {
      if (editing) {
        const payload: UpdateProjectRequest = {
          name: values.name,
          repoUrl: values.repoUrl,
          authMode: values.authMode,
        };
        if (values.authMode === 'PAT') {
          if (values.token) payload.token = values.token;
        } else {
          if (values.githubAppId) payload.githubAppId = values.githubAppId;
          if (values.githubInstallationId) {
            payload.githubInstallationId = values.githubInstallationId;
          }
          if (values.githubAppPrivateKey) {
            payload.githubAppPrivateKey = values.githubAppPrivateKey;
          }
        }
        await projectsApi.update(token, editing.id, payload);
        notifySuccess('Project updated');
      } else {
        const payload: CreateProjectRequest = {
          name: values.name,
          repoUrl: values.repoUrl,
          authMode: values.authMode,
        };
        if (values.authMode === 'PAT') {
          payload.token = values.token;
        } else {
          payload.githubAppId = values.githubAppId;
          payload.githubInstallationId = values.githubInstallationId;
          payload.githubAppPrivateKey = values.githubAppPrivateKey;
        }
        await projectsApi.create(token, payload);
        notifySuccess('Project created');
      }
      const rows = await projectsApi.list(token);
      setProjects(rows);
      await refreshProjects();
      setShowForm(false);
      setEditing(null);
    } catch {
      // toast via interceptor
    }
  }

  async function onSync(project: Project) {
    if (!token || !isPo) return;
    setSyncingId(project.id);
    try {
      const result = await projectsApi.sync(token, project.id);
      notifySuccess(`PR opened (${result.filesWritten} files)`, result.prUrl);
      const rows = await projectsApi.list(token);
      setProjects(rows);
      await refreshProjects();
    } catch {
      // toast
    } finally {
      setSyncingId(null);
    }
  }

  async function onRemove(project: Project) {
    if (!token || !isPo) return;
    const ok = window.confirm(
      `Remove project “${project.name}”? This cannot be undone.\n\nBlocked if Features still belong to this project — move or delete those Features first.`,
    );
    if (!ok) return;
    setRemovingId(project.id);
    try {
      const rows = await projectsApi.remove(token, project.id);
      setProjects(rows);
      await refreshProjects();
      notifySuccess('Project removed');
      if (editing?.id === project.id) {
        setShowForm(false);
        setEditing(null);
      }
    } catch {
      // toast (e.g. Features still linked)
    } finally {
      setRemovingId(null);
    }
  }

  async function onSaveAi(values: AiKeyFormValues) {
    if (!token || !canManageAi) return;
    try {
      const status = await aiApi.upsertConnection(token, {
        apiKey: values.apiKey,
      });
      setAiConnection(status);
      resetAi({ apiKey: '' });
      notifySuccess('AI API key saved');
    } catch {
      // toast
    }
  }

  async function onClearAi() {
    if (!token || !canManageAi) return;
    try {
      const status = await aiApi.deleteConnection(token);
      setAiConnection(status);
      resetAi({ apiKey: '' });
      notifySuccess('AI API key removed');
    } catch {
      // toast
    }
  }

  return (
    <>
      <PageHeader
        title="Settings"
        description="Projects (multi-repo Docs Sync) and your SpaceXSI (xAI) API key."
      />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : null}

      {!loading ? (
        <div className="mx-auto grid w-full min-w-0 max-w-3xl gap-4 sm:gap-6">
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="gap-2 px-4 sm:px-6">
              <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Settings2 className="size-4" aria-hidden />
              </div>
              <CardTitle className="text-base">Projects</CardTitle>
              <CardDescription>
                Each project is one GitHub repo with its own credentials.
                Features belong to a project; Sync opens a PR for that repo
                only.
                {!isPo ? ' Only a Product Owner can manage projects.' : null}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid min-w-0 gap-4 px-4 sm:px-6">
              {projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No projects yet. Add one to create Features and sync docs.
                </p>
              ) : (
                <ul className="grid min-w-0 gap-3">
                  {projects.map((project) => (
                    <li
                      key={project.id}
                      className="flex min-w-0 flex-col gap-3 rounded-lg border border-border/80 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="break-words font-medium leading-snug">
                          {project.name}
                        </p>
                        <p className="break-all text-xs text-muted-foreground">
                          {project.repoUrl} ·{' '}
                          {AUTH_MODE_LABELS[project.authMode]}
                          {project.tokenLastFour
                            ? ` · …${project.tokenLastFour}`
                            : ''}
                        </p>
                        {project.lastPrUrl ? (
                          <a
                            href={project.lastPrUrl}
                            className="inline-block break-all text-xs underline underline-offset-2"
                            target="_blank"
                            rel="noreferrer"
                          >
                            Last PR
                          </a>
                        ) : null}
                      </div>
                      {isPo ? (
                        <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:shrink-0">
                          <Button
                            type="button"
                            variant="secondary"
                            className="min-h-11 w-full touch-manipulation px-2 sm:w-auto sm:px-3"
                            disabled={
                              syncingId === project.id || !project.hasToken
                            }
                            onClick={() => void onSync(project)}
                          >
                            {syncingId === project.id ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : null}
                            Sync
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11 w-full touch-manipulation px-2 sm:w-auto sm:px-3"
                            onClick={() => openEdit(project)}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            className="min-h-11 w-full touch-manipulation px-2 sm:w-auto sm:px-3"
                            disabled={
                              removingId === project.id ||
                              syncingId === project.id
                            }
                            onClick={() => void onRemove(project)}
                            aria-label={`Remove project ${project.name}`}
                          >
                            {removingId === project.id ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : null}
                            Remove
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {isPo ? (
                <Button
                  type="button"
                  className="min-h-11 w-full touch-manipulation sm:w-auto"
                  onClick={openCreate}
                >
                  Add project
                </Button>
              ) : null}

              {isPo && showForm ? (
                <form
                  className="grid min-w-0 gap-4 rounded-lg border border-dashed border-border p-3 sm:p-4"
                  onSubmit={handleSubmit((values) => void onSave(values))}
                  noValidate
                >
                  <p className="text-sm font-medium">
                    {editing ? `Edit ${editing.name}` : 'New project'}
                  </p>
                  <FieldGroup>
                    <Field data-invalid={Boolean(errors.name)}>
                      <FieldLabel htmlFor="projectName">Name</FieldLabel>
                      <Input
                        id="projectName"
                        className="min-h-11 w-full"
                        placeholder="Storefront"
                        autoComplete="off"
                        {...register('name')}
                      />
                      <FieldError errors={[errors.name]} />
                    </Field>
                    <Field data-invalid={Boolean(errors.repoUrl)}>
                      <FieldLabel htmlFor="repoUrl">Repository</FieldLabel>
                      <Input
                        id="repoUrl"
                        className="min-h-11 w-full"
                        placeholder="https://github.com/owner/repo"
                        autoComplete="off"
                        {...register('repoUrl')}
                      />
                      <FieldDescription>Full URL or owner/repo</FieldDescription>
                      <FieldError errors={[errors.repoUrl]} />
                    </Field>
                    <Field data-invalid={Boolean(errors.authMode)}>
                      <FieldLabel>Auth mode</FieldLabel>
                      <Controller
                        control={control}
                        name="authMode"
                        render={({ field }) => (
                          <Select
                            value={field.value}
                            onValueChange={(v) =>
                              field.onChange(v as DocsSyncAuthMode)
                            }
                          >
                            <SelectTrigger className="h-11 min-h-11 w-full">
                              <SelectValue placeholder="Auth mode" />
                            </SelectTrigger>
                            <SelectContent>
                              {DOCS_SYNC_AUTH_MODES.map((mode) => (
                                <SelectItem key={mode} value={mode}>
                                  {AUTH_MODE_LABELS[mode]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                      <FieldError errors={[errors.authMode]} />
                    </Field>
                    {authMode === 'PAT' ? (
                      <Field data-invalid={Boolean(errors.token)}>
                        <FieldLabel htmlFor="token">
                          Fine-grained PAT
                          {editing?.hasToken && editing.authMode === 'PAT'
                            ? ' (leave blank to keep)'
                            : ''}
                        </FieldLabel>
                        <Input
                          id="token"
                          type="password"
                          className="min-h-11 w-full"
                          placeholder="github_pat_…"
                          autoComplete="off"
                          {...register('token')}
                        />
                        <FieldError errors={[errors.token]} />
                      </Field>
                    ) : (
                      <>
                        <Field data-invalid={Boolean(errors.githubAppId)}>
                          <FieldLabel htmlFor="githubAppId">App id</FieldLabel>
                          <Input
                            id="githubAppId"
                            className="min-h-11 w-full"
                            {...register('githubAppId')}
                          />
                          <FieldError errors={[errors.githubAppId]} />
                        </Field>
                        <Field
                          data-invalid={Boolean(errors.githubInstallationId)}
                        >
                          <FieldLabel htmlFor="githubInstallationId">
                            Installation id
                          </FieldLabel>
                          <Input
                            id="githubInstallationId"
                            className="min-h-11 w-full"
                            {...register('githubInstallationId')}
                          />
                          <FieldError errors={[errors.githubInstallationId]} />
                        </Field>
                        <Field
                          data-invalid={Boolean(errors.githubAppPrivateKey)}
                        >
                          <FieldLabel htmlFor="githubAppPrivateKey">
                            Private key (PEM)
                            {editing?.hasToken &&
                            editing.authMode === 'GITHUB_APP'
                              ? ' (leave blank to keep)'
                              : ''}
                          </FieldLabel>
                          <Textarea
                            id="githubAppPrivateKey"
                            rows={4}
                            className="min-h-24 w-full font-mono text-xs"
                            {...register('githubAppPrivateKey')}
                          />
                          <FieldError errors={[errors.githubAppPrivateKey]} />
                        </Field>
                      </>
                    )}
                  </FieldGroup>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="submit"
                      className="min-h-11 w-full touch-manipulation sm:w-auto"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : null}
                      {editing ? 'Save project' : 'Create project'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 w-full touch-manipulation sm:w-auto"
                      onClick={() => {
                        setShowForm(false);
                        setEditing(null);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="gap-2 px-4 sm:px-6">
              <CardTitle className="text-base">AI assistant (Grok)</CardTitle>
              <CardDescription>
                Use a key from{' '}
                <a
                  href="https://console.x.ai"
                  className="underline underline-offset-2"
                  target="_blank"
                  rel="noreferrer"
                >
                  console.x.ai
                </a>
                .
              </CardDescription>
            </CardHeader>
            <CardContent className="grid min-w-0 gap-4 px-4 sm:px-6">
              {aiConnection?.hasKey ? (
                <p className="text-sm text-muted-foreground">
                  Grok key saved · …{aiConnection.apiKeyLastFour}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No Grok key saved yet.
                </p>
              )}
              {canManageAi ? (
                <form
                  className="grid min-w-0 gap-4"
                  onSubmit={handleSubmitAi((values) => void onSaveAi(values))}
                  noValidate
                >
                  <FieldGroup>
                    <Field data-invalid={Boolean(aiErrors.apiKey)}>
                      <FieldLabel htmlFor="aiApiKey">
                        Grok (xAI) API key
                      </FieldLabel>
                      <Input
                        id="aiApiKey"
                        type="password"
                        className="min-h-11 w-full"
                        placeholder="xai-…"
                        autoComplete="off"
                        {...registerAi('apiKey')}
                      />
                      <FieldError errors={[aiErrors.apiKey]} />
                    </Field>
                  </FieldGroup>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="submit"
                      className="min-h-11 w-full touch-manipulation sm:w-auto"
                      disabled={aiSubmitting}
                    >
                      {aiSubmitting ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : null}
                      Save AI key
                    </Button>
                    {aiConnection?.hasKey ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 w-full touch-manipulation sm:w-auto"
                        onClick={() => void onClearAi()}
                      >
                        Clear key
                      </Button>
                    ) : null}
                  </div>
                </form>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </>
  );
}
