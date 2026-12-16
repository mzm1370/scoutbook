import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  FEATURE_PROCESS_TRACKS,
  RISK_TIERS,
  suggestedProcessTrack,
  type FeatureProcessTrack,
  type RiskTier,
} from '@scoutbook/types';
import { z } from 'zod';
import { Button } from '@scoutbook/ui/components/button';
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
import { useAuth } from '@web/auth/AuthContext';
import { AiFieldSuggestButton } from '@web/components/ai-field-suggest-button';
import { PageHeader } from '@web/components/page-header';
import { featuresApi, notifySuccess } from '@web/lib/api';
import { PROCESS_TRACK_LABELS, RISK_TIER_LABELS } from '@web/lib/labels';
import { useProject } from '@web/projects/ProjectContext';

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(2, { error: 'Give it a short name' })
    .max(200),
  problem: z
    .string()
    .trim()
    .min(5, { error: 'One short sentence is enough' })
    .max(500, { error: 'Keep it under 500 characters — deepen later in Scouting/RFC' }),
  riskTier: z.enum(['P1', 'P2', 'P3']),
  processTrack: z.enum(['LIGHT', 'RFC']),
});

type FormValues = z.infer<typeof schema>;

export function NewFeaturePage() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const { activeProjectId, activeProject, projects } = useProject();

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      problem: '',
      riskTier: 'P2',
      processTrack: 'RFC',
    },
    mode: 'onTouched',
  });

  const problemLen = watch('problem')?.length ?? 0;
  const riskTier = watch('riskTier');

  if (user && user.role !== 'PO') {
    return <Navigate to="/features" replace />;
  }

  if (projects.length === 0 || activeProjectId == null) {
    return (
      <>
        <PageHeader
          title="New Feature"
          description="Add a project in Settings before creating Features."
          actions={
            <Button asChild variant="outline">
              <Link to="/settings">Go to Settings</Link>
            </Button>
          }
        />
        <p className="text-sm text-muted-foreground">
          Features belong to a Project (multi-repo). Create one under Settings →
          Projects.
        </p>
      </>
    );
  }

  async function onSubmit(values: FormValues) {
    if (!token || activeProjectId == null) return;
    try {
      const created = await featuresApi.create(token, {
        ...values,
        projectId: activeProjectId,
      });
      notifySuccess('Feature created', created.title);
      navigate(`/features/${created.id}`, { replace: true });
    } catch {
      // Toast shown by HTTP interceptor
    }
  }

  return (
    <>
      <PageHeader
        title="New Feature"
        description={`Project: ${activeProject?.name ?? '—'}. Short fields — deepen later in Scouting.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/features">Cancel</Link>
          </Button>
        }
      />

      <form
        className="mx-auto w-full max-w-xl space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <FieldGroup>
          <Field data-invalid={!!errors.title}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel htmlFor="feature-title">Title</FieldLabel>
              <div className="flex flex-wrap items-center justify-end gap-1">
                <AiFieldSuggestButton
                  section="new-feature"
                  fields={{
                    title: watch('title') ?? '',
                    problem: watch('problem') ?? '',
                  }}
                  disabled={isSubmitting}
                  onSuggested={(suggestions) => {
                    if (suggestions.title) {
                      setValue('title', suggestions.title, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });
                    }
                    if (suggestions.problem) {
                      setValue('problem', suggestions.problem, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });
                    }
                  }}
                />
                <AiFieldSuggestButton
                  section="feature-define-help"
                  label="Help me define"
                  fields={{
                    title: watch('title') ?? '',
                    problem: watch('problem') ?? '',
                  }}
                  disabled={isSubmitting}
                  onSuggested={(suggestions) => {
                    if (suggestions.title) {
                      setValue('title', suggestions.title, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });
                    }
                    if (suggestions.problem) {
                      setValue('problem', suggestions.problem, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });
                    }
                  }}
                />
              </div>
            </div>
            <Input
              id="feature-title"
              autoFocus
              aria-invalid={!!errors.title}
              disabled={isSubmitting}
              placeholder="e.g. Docs sync"
              {...register('title')}
            />
            <FieldDescription>A few words is enough.</FieldDescription>
            <FieldError errors={[errors.title]} />
          </Field>

          <Field data-invalid={!!errors.problem}>
            <FieldLabel htmlFor="feature-problem">Problem</FieldLabel>
            <Textarea
              id="feature-problem"
              aria-invalid={!!errors.problem}
              disabled={isSubmitting}
              rows={3}
              maxLength={500}
              placeholder="e.g. Decisions never land in the repo docs/ folder."
              {...register('problem')}
            />
            <FieldDescription>
              One or two sentences. Detail comes later. ({problemLen}/500)
            </FieldDescription>
            <FieldError errors={[errors.problem]} />
          </Field>

          <Field data-invalid={!!errors.riskTier}>
            <FieldLabel>Risk</FieldLabel>
            <Controller
              control={control}
              name="riskTier"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    const tier = value as RiskTier;
                    field.onChange(tier);
                    setValue('processTrack', suggestedProcessTrack(tier), {
                      shouldValidate: true,
                    });
                  }}
                  disabled={isSubmitting}
                >
                  <SelectTrigger
                    className="min-h-10 w-full"
                    aria-invalid={!!errors.riskTier}
                  >
                    <SelectValue placeholder="Select risk" />
                  </SelectTrigger>
                  <SelectContent>
                    {RISK_TIERS.map((tier) => (
                      <SelectItem key={tier} value={tier}>
                        {RISK_TIER_LABELS[tier]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldDescription>Guess now — change later if needed.</FieldDescription>
            <FieldError errors={[errors.riskTier]} />
          </Field>

          <Field data-invalid={!!errors.processTrack}>
            <FieldLabel>Process track</FieldLabel>
            <Controller
              control={control}
              name="processTrack"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) =>
                    field.onChange(value as FeatureProcessTrack)
                  }
                  disabled={isSubmitting || riskTier === 'P1'}
                >
                  <SelectTrigger
                    className="min-h-10 w-full"
                    aria-invalid={!!errors.processTrack}
                  >
                    <SelectValue placeholder="Select track" />
                  </SelectTrigger>
                  <SelectContent>
                    {FEATURE_PROCESS_TRACKS.map((track) => (
                      <SelectItem
                        key={track}
                        value={track}
                        disabled={riskTier === 'P1' && track === 'LIGHT'}
                      >
                        {PROCESS_TRACK_LABELS[track]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldDescription>
              Light = no written RFC. RFC track = Accepted design doc before RACI.
              P1 always uses RFC track.
            </FieldDescription>
            <FieldError errors={[errors.processTrack]} />
          </Field>
        </FieldGroup>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="min-h-11 w-full touch-manipulation"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden />
              Creating…
            </>
          ) : (
            'Create Feature'
          )}
        </Button>
      </form>
    </>
  );
}
