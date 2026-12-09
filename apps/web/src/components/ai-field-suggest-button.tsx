import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { AiSuggestSection } from '@scoutbook/types';
import { Button } from '@scoutbook/ui/components/button';
import { useAuth } from '@web/auth/AuthContext';
import { aiApi, notifySuccess } from '@web/lib/api';
import { useProject } from '@web/projects/ProjectContext';

type Props = {
  section: AiSuggestSection;
  fields: Record<string, string>;
  featureId?: number;
  /** Apply returned drafts into the form (caller owns state). */
  onSuggested: (suggestions: Record<string, string>) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
};

/**
 * Compact opt-in AI Suggest for short process fields (RFC 0044).
 * Small control by design — sits beside field labels, not as a primary CTA.
 */
export function AiFieldSuggestButton({
  section,
  fields,
  featureId,
  onSuggested,
  label = 'Suggest',
  disabled,
  className,
}: Props) {
  const { token } = useAuth();
  const { activeProjectId } = useProject();
  const [pending, setPending] = useState(false);

  async function onClick() {
    if (!token || activeProjectId == null) return;
    setPending(true);
    try {
      const result = await aiApi.suggestFields(token, {
        targetProjectId: activeProjectId,
        section,
        fields,
        featureId,
        includeOtherProjects: true,
      });
      onSuggested(result.suggestions);
      const peer =
        result.referencesUsed.length > 0
          ? `${result.referencesUsed.length} peer${result.referencesUsed.length === 1 ? '' : 's'}`
          : 'no peers yet';
      notifySuccess('Drafts ready', peer);
    } catch {
      // toast via interceptor
    } finally {
      setPending(false);
    }
  }

  if (activeProjectId == null) {
    return (
      <Button
        asChild
        variant="ghost"
        size="sm"
        className={className ?? 'h-7 shrink-0 px-2 text-xs'}
      >
        <Link to="/settings">Add project</Link>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={
        className ??
        'h-7 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground'
      }
      disabled={disabled || pending}
      onClick={() => void onClick()}
      aria-label={label}
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : (
        <Sparkles className="size-3.5" aria-hidden />
      )}
      {pending ? '…' : label}
    </Button>
  );
}
