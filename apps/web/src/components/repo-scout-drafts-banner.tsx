import { useState } from 'react';
import type { ImportStageDrafts } from '@scoutbook/types';
import { Button } from '@scoutbook/ui/components/button';
import {
  clearRepoScoutDrafts,
  readRepoScoutDrafts,
} from '@web/lib/repo-scout-drafts';

/** HITL stage drafts from Repo Scout Apply — copy into panels manually (RFC 0045). */
export function RepoScoutDraftsBanner({ featureId }: { featureId: number }) {
  const [drafts, setDrafts] = useState<ImportStageDrafts | null>(() =>
    readRepoScoutDrafts(featureId),
  );

  if (!drafts) return null;

  const rows: Array<{ label: string; value: string }> = [];
  if (drafts.rfcSummary) {
    rows.push({ label: 'RFC summary', value: drafts.rfcSummary });
  }
  if (drafts.uxHappy) {
    rows.push({ label: 'UX happy path', value: drafts.uxHappy });
  }
  if (drafts.testPlanNotes) {
    rows.push({ label: 'Test plan', value: drafts.testPlanNotes });
  }
  if (drafts.implementationSummary) {
    rows.push({
      label: 'Implementation',
      value: drafts.implementationSummary,
    });
  }
  if (rows.length === 0) return null;

  return (
    <div className="rounded-lg border border-border/80 bg-muted/30 p-3 sm:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium">Repo Scout stage drafts</p>
          <p className="text-xs text-muted-foreground">
            Engineering drafts from similar repos — paste into the matching
            panel and Save. Nothing is auto-written.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 w-full shrink-0 touch-manipulation sm:min-h-8 sm:w-auto"
          onClick={() => {
            clearRepoScoutDrafts(featureId);
            setDrafts(null);
          }}
        >
          Dismiss
        </Button>
      </div>
      <ul className="mt-3 grid gap-2">
        {rows.map((row) => (
          <li
            key={row.label}
            className="rounded-md border bg-background/80 p-2 text-sm"
          >
            <p className="text-xs font-medium text-muted-foreground">
              {row.label}
            </p>
            <p className="mt-0.5 break-words">{row.value}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
