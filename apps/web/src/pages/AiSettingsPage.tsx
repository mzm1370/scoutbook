import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { AiConnection } from '@scoutbook/types';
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
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@scoutbook/ui/components/field';
import { Input } from '@scoutbook/ui/components/input';
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { PageHeader } from '@web/components/page-header';
import { aiApi, notifySuccess } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';

const aiKeySchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(8, { error: 'API key must be at least 8 characters' })
    .max(500),
});

type AiKeyFormValues = z.infer<typeof aiKeySchema>;

/** Personal SpaceXSI key for any role (RFC 0041 / 0046). */
export function AiSettingsPage() {
  const { token } = useAuth();
  const ability = useAbility();
  const canManageAi = ability.can('manage', 'AiConnection');
  const [aiConnection, setAiConnection] = useState<AiConnection | null>(null);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AiKeyFormValues>({
    resolver: zodResolver(aiKeySchema),
    defaultValues: { apiKey: '' },
    mode: 'onTouched',
  });

  useEffect(() => {
    if (!token) return;
    return startEffectAsync(async (signal) => {
      setLoading(true);
      try {
        const status = await aiApi.getConnection(token);
        if (!signal.aborted) setAiConnection(status);
      } catch {
        // toast
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    });
  }, [token]);

  async function onSave(values: AiKeyFormValues) {
    if (!token || !canManageAi) return;
    try {
      const status = await aiApi.upsertConnection(token, {
        apiKey: values.apiKey,
      });
      setAiConnection(status);
      reset({ apiKey: '' });
      notifySuccess('AI API key saved');
    } catch {
      // toast
    }
  }

  async function onClear() {
    if (!token || !canManageAi) return;
    try {
      const status = await aiApi.deleteConnection(token);
      setAiConnection(status);
      reset({ apiKey: '' });
      notifySuccess('AI API key removed');
    } catch {
      // toast
    }
  }

  return (
    <>
      <PageHeader
        title="AI key"
        description="Your personal SpaceXSI (xAI) Grok key for Suggest and Repo Scout."
      />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="mx-auto grid w-full min-w-0 max-w-xl gap-4">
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
                  onSubmit={handleSubmit((values) => void onSave(values))}
                  noValidate
                >
                  <FieldGroup>
                    <Field data-invalid={Boolean(errors.apiKey)}>
                      <FieldLabel htmlFor="aiApiKey">
                        Grok (xAI) API key
                      </FieldLabel>
                      <Input
                        id="aiApiKey"
                        type="password"
                        className="min-h-11 w-full"
                        placeholder="xai-…"
                        autoComplete="off"
                        {...register('apiKey')}
                      />
                      <FieldError errors={[errors.apiKey]} />
                    </Field>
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
                      Save AI key
                    </Button>
                    {aiConnection?.hasKey ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 w-full touch-manipulation sm:w-auto"
                        onClick={() => void onClear()}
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
      )}
    </>
  );
}
