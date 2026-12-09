import { zodResolver } from '@hookform/resolvers/zod';
import { FolderGit2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import type { ImportPreview } from '@scoutbook/types';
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
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { AiFieldSuggestButton } from '@web/components/ai-field-suggest-button';
import { PageHeader } from '@web/components/page-header';
import { notifySuccess, projectImportApi } from '@web/lib/api';
import { useProject } from '@web/projects/ProjectContext';

const schema = z.object({
  repoUrl: z
    .string()
    .trim()
    .min(3, { error: 'Paste owner/repo or a GitHub URL' })
    .max(300),
});

type FormValues = z.infer<typeof schema>;

export function ProjectImportPage() {
  const { token } = useAuth();
  const ability = useAbility();
  const canApply = ability.can('create', 'Feature');
  const { activeProjectId, activeProject } = useProject();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [analyzing, setAnalyzing] = useState(false);
  const [applying, setApplying] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { repoUrl: '' },
    mode: 'onTouched',
  });

  async function onAnalyze(values: FormValues) {
    if (!token) return;
    setAnalyzing(true);
    setPreview(null);
    try {
      const result = await projectImportApi.analyze(token, {
        repoUrl: values.repoUrl,
      });
      setPreview(result);
      setSelected(new Set(result.suggestions.map((_, i) => i)));
      notifySuccess('Preview ready', `${result.owner}/${result.repo}`);
    } catch {
      // toast via interceptor
    } finally {
      setAnalyzing(false);
    }
  }

  function toggle(index: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  async function onApply() {
    if (!token || !preview || !canApply || activeProjectId == null) return;
    const suggestions = preview.suggestions.filter((_, i) => selected.has(i));
    if (suggestions.length === 0) return;
    setApplying(true);
    try {
      const result = await projectImportApi.apply(token, {
        projectId: activeProjectId,
        repoUrl: preview.repoUrl,
        title: preview.suggestedTitle,
        problem: preview.suggestedProblem,
        riskTier: preview.suggestedRiskTier,
        processTrack: preview.suggestedProcessTrack,
        suggestions,
      });
      notifySuccess(
        'Feature created',
        `${result.added} scouting row${result.added === 1 ? '' : 's'}`,
      );
      void navigate(`/features/${result.feature.id}`);
    } catch {
      // toast via interceptor
    } finally {
      setApplying(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Import from GitHub"
        description={
          activeProject
            ? `Applies into Settings project “${activeProject.name}”. After Analyze, Enhance can refine text using Features from other Projects.`
            : 'Select or add a project first, then paste a GitHub URL to bootstrap a Feature.'
        }
        actions={
          activeProjectId == null ? (
            <Button asChild variant="outline">
              <Link to="/settings">Go to Settings</Link>
            </Button>
          ) : null
        }
      />

      <Card>
        <CardHeader>
          <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FolderGit2 className="size-4" />
          </div>
          <CardTitle className="text-base">Repository</CardTitle>
          <CardDescription>
            owner/repo or https://github.com/owner/repo — no similarity search
            in v1.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={handleSubmit((v) => void onAnalyze(v))}
            noValidate
          >
            <FieldGroup>
              <Field data-invalid={Boolean(errors.repoUrl)}>
                <FieldLabel htmlFor="repoUrl">GitHub repo</FieldLabel>
                <Input
                  id="repoUrl"
                  className="min-h-11"
                  placeholder="https://github.com/owner/repo"
                  autoComplete="off"
                  {...register('repoUrl')}
                />
                <FieldDescription>
                  Public works without a token; private needs Settings Docs Sync
                </FieldDescription>
                <FieldError errors={[errors.repoUrl]} />
              </Field>
            </FieldGroup>
            <Button
              type="submit"
              className="min-h-11 w-full sm:w-auto"
              disabled={analyzing}
            >
              {analyzing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              Analyze
            </Button>
          </form>
        </CardContent>
      </Card>

      {preview ? (
        <div className="mt-6 grid gap-4">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base">
                  {preview.owner}/{preview.repo}
                </CardTitle>
                <AiFieldSuggestButton
                  section="import-enhance"
                  label="Enhance"
                  fields={{
                    title: preview.suggestedTitle,
                    problem: preview.suggestedProblem,
                    poNotes: preview.poNotes,
                    developerNotes: preview.developerNotes,
                    qaNotes: preview.qaNotes,
                  }}
                  disabled={applying}
                  onSuggested={(suggestions) => {
                    setPreview((prev) => {
                      if (!prev) return prev;
                      return {
                        ...prev,
                        suggestedTitle:
                          suggestions.title ?? prev.suggestedTitle,
                        suggestedProblem:
                          suggestions.problem ?? prev.suggestedProblem,
                        poNotes: suggestions.poNotes ?? prev.poNotes,
                        developerNotes:
                          suggestions.developerNotes ?? prev.developerNotes,
                        qaNotes: suggestions.qaNotes ?? prev.qaNotes,
                      };
                    });
                  }}
                />
              </div>
              <CardDescription>
                {preview.description}
                {preview.usedDocsSyncToken
                  ? ' · used Docs Sync token'
                  : ' · public / unauthenticated'}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <p>
                <span className="font-medium">Suggested: </span>
                {preview.suggestedRiskTier} · {preview.suggestedProcessTrack}
              </p>
              <ul className="list-inside list-disc text-muted-foreground">
                {preview.signals.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border p-3">
                  <p className="font-medium">PO</p>
                  <p className="mt-1 text-muted-foreground">{preview.poNotes}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="font-medium">Developer</p>
                  <p className="mt-1 text-muted-foreground">
                    {preview.developerNotes}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="font-medium">QA</p>
                  <p className="mt-1 text-muted-foreground">{preview.qaNotes}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Scouting drafts</CardTitle>
              <CardDescription>
                Select rows to create as INVESTIGATING. Decisions stay empty for
                humans.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <ul className="grid gap-2">
                {preview.suggestions.map((draft, index) => (
                  <li key={`${draft.question}-${index}`}>
                    <label className="flex cursor-pointer gap-3 rounded-lg border bg-muted/20 p-3 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 shrink-0"
                        checked={selected.has(index)}
                        onChange={() => toggle(index)}
                      />
                      <span className="grid gap-1">
                        <span className="font-medium">{draft.question}</span>
                        <span className="text-muted-foreground">
                          Now: {draft.currentState}
                        </span>
                        <span className="text-muted-foreground">
                          Expected: {draft.expected}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  className="min-h-11"
                  disabled={!canApply || applying || selected.size === 0}
                  onClick={() => void onApply()}
                >
                  {applying ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : null}
                  Apply as Feature ({selected.size})
                </Button>
                {!canApply ? (
                  <p className="text-sm text-muted-foreground self-center">
                    Only a Product Owner can Apply (creates a Feature).
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </>
  );
}
