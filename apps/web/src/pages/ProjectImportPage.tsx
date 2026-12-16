import { zodResolver } from '@hookform/resolvers/zod';
import { FolderGit2, Loader2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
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
import { Textarea } from '@scoutbook/ui/components/textarea';
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { AiFieldSuggestButton } from '@web/components/ai-field-suggest-button';
import { PageHeader } from '@web/components/page-header';
import { notifySuccess, projectImportApi } from '@web/lib/api';
import { stashRepoScoutDrafts } from '@web/lib/repo-scout-drafts';
import { useProject } from '@web/projects/ProjectContext';

const schema = z.object({
  urls: z
    .array(
      z.object({
        value: z
          .string()
          .trim()
          .min(3, { error: 'Paste owner/repo or a GitHub URL' })
          .max(300),
      }),
    )
    .min(1)
    .max(5),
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
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { urls: [{ value: '' }] },
    mode: 'onTouched',
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'urls',
  });

  async function onAnalyze(values: FormValues) {
    if (!token) return;
    setAnalyzing(true);
    setPreview(null);
    try {
      const repoUrls = values.urls.map((u) => u.value.trim()).filter(Boolean);
      const result = await projectImportApi.analyze(token, { repoUrls });
      setPreview(result);
      setSelected(new Set(result.suggestions.map((_, i) => i)));
      notifySuccess(
        result.aiEnhanced ? 'AI engineering preview ready' : 'Preview ready',
        `${repoUrls.length} source${repoUrls.length === 1 ? '' : 's'}`,
      );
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

  function patchPreview(patch: Partial<ImportPreview>) {
    setPreview((prev) => (prev ? { ...prev, ...patch } : prev));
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
        stageDrafts: preview.stageDrafts,
      });
      stashRepoScoutDrafts(
        result.feature.id,
        result.stageDrafts ?? preview.stageDrafts,
      );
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
        title="Repo Scout"
        description={
          activeProject
            ? `Research 1–5 similar GitHub repos into one Feature in “${activeProject.name}”. AI strengthens engineering notes when a Grok key is saved.`
            : 'Select an active project (Admin adds projects in Settings), then paste similar GitHub repos.'
        }
        actions={
          activeProjectId == null ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/">Back home</Link>
            </Button>
          ) : null
        }
      />

      <Card className="min-w-0">
        <CardHeader className="gap-2 px-4 sm:px-6">
          <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FolderGit2 className="size-4" />
          </div>
          <CardTitle className="text-base">Similar repositories</CardTitle>
          <CardDescription>
            Up to 5 owner/repo or https://github.com/owner/repo URLs. Public
            works without a token; private needs Settings Docs Sync.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          <form
            className="grid gap-4"
            onSubmit={handleSubmit((v) => void onAnalyze(v))}
            noValidate
          >
            <FieldGroup>
              {fields.map((field, index) => (
                <Field
                  key={field.id}
                  data-invalid={Boolean(errors.urls?.[index]?.value)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel htmlFor={`repoUrl-${index}`}>
                      Repo {index + 1}
                    </FieldLabel>
                    {fields.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1 text-muted-foreground"
                        onClick={() => remove(index)}
                        aria-label={`Remove repo ${index + 1}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        Remove
                      </Button>
                    ) : null}
                  </div>
                  <Input
                    id={`repoUrl-${index}`}
                    className="min-h-11 w-full"
                    placeholder="https://github.com/owner/repo"
                    autoComplete="off"
                    {...register(`urls.${index}.value`)}
                  />
                  <FieldError errors={[errors.urls?.[index]?.value]} />
                </Field>
              ))}
            </FieldGroup>
            <FieldDescription>
              Several similar products → one Feature (repos are research
              inputs).
            </FieldDescription>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full touch-manipulation sm:w-auto"
                disabled={fields.length >= 5}
                onClick={() => append({ value: '' })}
              >
                <Plus className="size-4" aria-hidden />
                Add repo
              </Button>
              <Button
                type="submit"
                className="min-h-11 w-full touch-manipulation sm:w-auto"
                disabled={analyzing}
              >
                {analyzing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                Analyze
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {preview ? (
        <div className="mt-6 grid min-w-0 gap-4">
          {(preview.sources?.length ?? 0) > 0 ? (
            <Card className="min-w-0">
              <CardHeader className="px-4 sm:px-6">
                <CardTitle className="text-base">Sources</CardTitle>
                <CardDescription>
                  {preview.aiEnhanced
                    ? 'Merged with engineering AI'
                    : 'Heuristics only (add a Grok key under AI key for AI)'}
                  {preview.usedDocsSyncToken
                    ? ' · used Docs Sync token'
                    : ' · public / unauthenticated'}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 px-4 text-sm sm:px-6">
                {(preview.sources ?? []).map((src) => (
                  <div
                    key={src.repoUrl}
                    className="rounded-lg border p-3"
                  >
                    <p className="font-medium">
                      {src.owner}/{src.repo}
                    </p>
                    <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">
                      {src.signals.slice(0, 6).map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card className="min-w-0">
            <CardHeader className="px-4 sm:px-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <CardTitle className="text-base">Feature draft</CardTitle>
                <div className="flex flex-wrap items-center justify-end gap-1">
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
                  <AiFieldSuggestButton
                    section="feature-define-help"
                    label="Help me define"
                    fields={{
                      title: preview.suggestedTitle,
                      problem: preview.suggestedProblem,
                      poNotes: preview.poNotes,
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
                        };
                      });
                    }}
                  />
                </div>
              </div>
              <CardDescription>
                Edit before Apply. Risk {preview.suggestedRiskTier} · track{' '}
                {preview.suggestedProcessTrack}.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 px-4 sm:px-6">
              <Field>
                <FieldLabel htmlFor="scout-title">Title</FieldLabel>
                <Input
                  id="scout-title"
                  className="min-h-11 w-full"
                  value={preview.suggestedTitle}
                  onChange={(e) =>
                    patchPreview({ suggestedTitle: e.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="scout-problem">Problem</FieldLabel>
                <Textarea
                  id="scout-problem"
                  className="min-h-20 w-full"
                  value={preview.suggestedProblem}
                  onChange={(e) =>
                    patchPreview({ suggestedProblem: e.target.value })
                  }
                />
              </Field>
              <div className="grid gap-2 sm:grid-cols-3">
                <Field>
                  <FieldLabel>PO</FieldLabel>
                  <Textarea
                    className="min-h-20 text-sm"
                    value={preview.poNotes}
                    onChange={(e) => patchPreview({ poNotes: e.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel>Developer</FieldLabel>
                  <Textarea
                    className="min-h-20 text-sm"
                    value={preview.developerNotes}
                    onChange={(e) =>
                      patchPreview({ developerNotes: e.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel>QA</FieldLabel>
                  <Textarea
                    className="min-h-20 text-sm"
                    value={preview.qaNotes}
                    onChange={(e) => patchPreview({ qaNotes: e.target.value })}
                  />
                </Field>
              </div>
            </CardContent>
          </Card>

          {preview.stageDrafts &&
          Object.values(preview.stageDrafts).some(Boolean) ? (
            <Card className="min-w-0">
              <CardHeader className="px-4 sm:px-6">
                <CardTitle className="text-base">Stage drafts (HITL)</CardTitle>
                <CardDescription>
                  Not auto-saved. After Apply they appear on the Feature for
                  paste into panels.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 px-4 text-sm sm:px-6">
                {(
                  [
                    ['rfcSummary', 'RFC summary'],
                    ['uxHappy', 'UX happy path'],
                    ['testPlanNotes', 'Test plan'],
                    ['implementationSummary', 'Implementation'],
                  ] as const
                ).map(([key, label]) => {
                  const value = preview.stageDrafts?.[key] ?? '';
                  if (!value) return null;
                  return (
                    <div key={key} className="rounded-lg border p-3">
                      <p className="font-medium">{label}</p>
                      <Textarea
                        className="mt-2 min-h-16 w-full text-sm"
                        value={value}
                        onChange={(e) =>
                          patchPreview({
                            stageDrafts: {
                              ...preview.stageDrafts,
                              [key]: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}

          <Card className="min-w-0">
            <CardHeader className="px-4 sm:px-6">
              <CardTitle className="text-base">Scouting drafts</CardTitle>
              <CardDescription>
                Select rows to create as INVESTIGATING. Decisions stay empty for
                humans.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 px-4 sm:px-6">
              <ul className="grid gap-2">
                {preview.suggestions.map((draft, index) => (
                  <li key={`${draft.question}-${index}`}>
                    <label className="flex min-h-11 cursor-pointer gap-3 rounded-lg border bg-muted/20 p-3 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 shrink-0"
                        checked={selected.has(index)}
                        onChange={() => toggle(index)}
                      />
                      <span className="grid min-w-0 gap-1">
                        <span className="break-words font-medium">
                          {draft.question}
                        </span>
                        <span className="break-words text-muted-foreground">
                          Now: {draft.currentState}
                        </span>
                        <span className="break-words text-muted-foreground">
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
                  className="min-h-11 w-full touch-manipulation sm:w-auto"
                  disabled={!canApply || applying || selected.size === 0}
                  onClick={() => void onApply()}
                >
                  {applying ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : null}
                  Apply as Feature ({selected.size})
                </Button>
                {!canApply ? (
                  <p className="self-center text-sm text-muted-foreground">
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
