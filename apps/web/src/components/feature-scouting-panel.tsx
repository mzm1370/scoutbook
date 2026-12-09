import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  DEFAULT_SCOUTING_CHECKLIST_QUESTIONS,
  SCOUTING_STATUSES,
  type AiScoutingSuggestion,
  type ScoutingEntry,
  type ScoutingStatus,
} from '@scoutbook/types';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Badge } from '@scoutbook/ui/components/badge';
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
import { ApiError, aiApi, notifySuccess, scoutingApi } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';
import { SCOUTING_STATUS_LABELS } from '@web/lib/labels';

const schema = z
  .object({
    question: z.string().trim().min(2).max(200),
    currentState: z.string().trim().min(1).max(300),
    expected: z.string().trim().min(1).max(300),
    decision: z.string().trim().max(300),
    status: z.enum([
      'READY',
      'DECISION_REQUIRED',
      'INVESTIGATING',
      'BLOCKED',
    ]),
  })
  .superRefine((values, ctx) => {
    if (values.status === 'READY' && values.decision.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['decision'],
        message: 'Decision required when status is Ready',
      });
    }
  });

type FormValues = z.infer<typeof schema>;

const defaultValues: FormValues = {
  question: '',
  currentState: '',
  expected: '',
  decision: '',
  status: 'INVESTIGATING',
};

function statusBadgeVariant(
  status: ScoutingStatus,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'READY':
      return 'default';
    case 'DECISION_REQUIRED':
      return 'destructive';
    case 'BLOCKED':
      return 'outline';
    default:
      return 'secondary';
  }
}

type Props = {
  featureId: number;
  token: string;
  canWrite?: boolean;
};

export function FeatureScoutingPanel({
  featureId,
  token,
  canWrite = true,
}: Props) {
  const [entries, setEntries] = useState<ScoutingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [drafts, setDrafts] = useState<AiScoutingSuggestion[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [needAiKey, setNeedAiKey] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: 'onTouched',
  });

  async function reload() {
    setLoading(true);
    try {
      const rows = await scoutingApi.list(token, featureId);
      setEntries(rows);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    return startEffectAsync(async (ctl) => {
      setLoading(true);
      try {
        const rows = await scoutingApi.list(token, featureId);
        if (!ctl.cancelled) setEntries(rows);
      } catch {
        if (!ctl.cancelled) setEntries([]);
      } finally {
        if (!ctl.cancelled) setLoading(false);
      }
    });
  }, [featureId, token]);

  function startEdit(entry: ScoutingEntry) {
    setEditingId(entry.id);
    reset({
      question: entry.question,
      currentState: entry.currentState,
      expected: entry.expected,
      decision: entry.decision,
      status: entry.status,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    reset(defaultValues);
  }

  async function onSubmit(values: FormValues) {
    try {
      if (editingId !== null) {
        await scoutingApi.update(token, featureId, editingId, values);
        notifySuccess('Scouting row updated');
      } else {
        await scoutingApi.create(token, featureId, values);
        notifySuccess('Scouting row added');
      }
      cancelEdit();
      await reload();
    } catch {
      // Toast via interceptor
    }
  }

  const presentQuestions = new Set(entries.map((e) => e.question.trim()));
  const missingTemplateCount = DEFAULT_SCOUTING_CHECKLIST_QUESTIONS.filter(
    (q) => !presentQuestions.has(q),
  ).length;

  async function onSeedChecklist() {
    setSeeding(true);
    try {
      const result = await scoutingApi.seedChecklist(token, featureId);
      setEntries(result.rows);
      if (result.added > 0) {
        notifySuccess(
          'Checklist seeded',
          `${result.added} prompt${result.added === 1 ? '' : 's'} added`,
        );
      } else {
        notifySuccess('Checklist complete', 'All template prompts already present');
      }
    } catch {
      // Toast via interceptor
    } finally {
      setSeeding(false);
    }
  }

  async function onSuggestAi() {
    setSuggesting(true);
    setNeedAiKey(false);
    try {
      const result = await aiApi.suggestScouting(token, featureId);
      setDrafts(result.suggestions);
      setSelected(new Set(result.suggestions.map((_, i) => i)));
      if (result.suggestions.length === 0) {
        notifySuccess('No new suggestions', 'AI returned an empty list');
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.message.toLowerCase().includes('api key')
      ) {
        setNeedAiKey(true);
      }
    } finally {
      setSuggesting(false);
    }
  }

  function toggleDraft(index: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  async function onApplyAi() {
    const suggestions = drafts.filter((_, i) => selected.has(i));
    if (suggestions.length === 0) return;
    setApplying(true);
    try {
      const result = await aiApi.applyScouting(token, featureId, {
        suggestions,
      });
      notifySuccess(
        'AI drafts applied',
        `${result.added} scouting row${result.added === 1 ? '' : 's'} added`,
      );
      setDrafts([]);
      setSelected(new Set());
      await reload();
    } catch {
      // Toast via interceptor
    } finally {
      setApplying(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="text-base">Scouting</CardTitle>
            <CardDescription>
              Short rows only. Do not write tests for Decision required,
              Investigating, or Blocked behavior — escalate first.
              {!canWrite
                ? ' Your RACI letter on “Resolve open ambiguities” is not R or A — edits disabled.'
                : null}
            </CardDescription>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full shrink-0 touch-manipulation sm:w-auto"
              disabled={loading || seeding || missingTemplateCount === 0}
              onClick={() => void onSeedChecklist()}
            >
              {seeding ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden />
                  Seeding…
                </>
              ) : missingTemplateCount === 0 ? (
                'Checklist seeded'
              ) : (
                `Seed checklist (${missingTemplateCount})`
              )}
            </Button>
            {canWrite ? (
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 w-full shrink-0 touch-manipulation sm:w-auto"
                disabled={loading || suggesting}
                onClick={() => void onSuggestAi()}
              >
                {suggesting ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    Suggesting…
                  </>
                ) : (
                  'Suggest with AI'
                )}
              </Button>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-6">
        {needAiKey ? (
          <p className="text-sm text-muted-foreground">
            Save a SpaceXSI (xAI) API key in{' '}
            <Link to="/settings" className="underline underline-offset-2">
              Settings
            </Link>{' '}
            first.
          </p>
        ) : null}

        {drafts.length > 0 ? (
          <div className="grid gap-3 rounded-xl border border-dashed p-3 sm:p-4">
            <p className="text-sm font-medium">AI drafts (review before apply)</p>
            <ul className="grid gap-2">
              {drafts.map((draft, index) => (
                <li key={`${draft.question}-${index}`}>
                  <label className="flex cursor-pointer gap-3 rounded-lg border bg-muted/20 p-3 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 shrink-0"
                      checked={selected.has(index)}
                      onChange={() => toggleDraft(index)}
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
                disabled={applying || selected.size === 0}
                onClick={() => void onApplyAi()}
              >
                {applying ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                Apply selected ({selected.size})
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={applying}
                onClick={() => {
                  setDrafts([]);
                  setSelected(new Set());
                }}
              >
                Dismiss
              </Button>
            </div>
          </div>
        ) : null}

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading scouting…</p>
        ) : null}

        {!loading && entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No rows yet. Seed the checklist or capture one unknown below.
          </p>
        ) : null}

        {!loading && entries.length > 0 ? (
          <ul className="grid gap-3">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="rounded-lg border bg-muted/30 p-3 sm:p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-medium">{entry.question}</p>
                  <Badge variant={statusBadgeVariant(entry.status)}>
                    {SCOUTING_STATUS_LABELS[entry.status]}
                  </Badge>
                </div>
                <dl className="mt-2 grid gap-1 text-sm text-muted-foreground">
                  <div>
                    <span className="font-medium text-foreground">Now: </span>
                    {entry.currentState}
                  </div>
                  <div>
                    <span className="font-medium text-foreground">
                      Expected:{' '}
                    </span>
                    {entry.expected}
                  </div>
                  {entry.decision ? (
                    <div>
                      <span className="font-medium text-foreground">
                        Decision:{' '}
                      </span>
                      {entry.decision}
                    </div>
                  ) : null}
                </dl>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3 min-h-11"
                  onClick={() => startEdit(entry)}
                >
                  Edit
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        <form
          className="grid gap-3 rounded-xl border p-3 sm:p-4"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <p className="text-sm font-medium">
            {editingId !== null ? 'Edit row' : 'Add row'}
          </p>
          <FieldGroup>
            <Field data-invalid={!!errors.question}>
              <FieldLabel htmlFor="scouting-question">Question</FieldLabel>
              <Input
                id="scouting-question"
                placeholder="What is still unclear?"
                maxLength={200}
                {...register('question')}
              />
              <FieldError errors={[errors.question]} />
            </Field>

            <Field data-invalid={!!errors.currentState}>
              <FieldLabel htmlFor="scouting-current">Current state</FieldLabel>
              <Textarea
                id="scouting-current"
                rows={2}
                placeholder="What happens today?"
                maxLength={300}
                {...register('currentState')}
              />
              <FieldError errors={[errors.currentState]} />
            </Field>

            <Field data-invalid={!!errors.expected}>
              <FieldLabel htmlFor="scouting-expected">Expected</FieldLabel>
              <Textarea
                id="scouting-expected"
                rows={2}
                placeholder="What should happen?"
                maxLength={300}
                {...register('expected')}
              />
              <FieldError errors={[errors.expected]} />
            </Field>

            <Field data-invalid={!!errors.decision}>
              <FieldLabel htmlFor="scouting-decision">Decision</FieldLabel>
              <Input
                id="scouting-decision"
                placeholder="PO answer (required when Ready)"
                maxLength={300}
                {...register('decision')}
              />
              <FieldError errors={[errors.decision]} />
            </Field>

            <Field data-invalid={!!errors.status}>
              <FieldLabel>Status</FieldLabel>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="min-h-11 w-full">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      {SCOUTING_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {SCOUTING_STATUS_LABELS[status]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldDescription>
                Ready means PO confirmed — safe to test that behavior.
              </FieldDescription>
              <FieldError errors={[errors.status]} />
            </Field>
          </FieldGroup>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="submit"
              className="min-h-11 w-full sm:w-auto"
              disabled={isSubmitting || !canWrite}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Saving…
                </>
              ) : editingId !== null ? (
                'Save changes'
              ) : (
                'Add row'
              )}
            </Button>
            {editingId !== null ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full sm:w-auto"
                onClick={cancelEdit}
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
