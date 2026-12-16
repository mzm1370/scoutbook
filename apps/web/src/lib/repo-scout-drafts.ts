import type { ImportStageDrafts } from '@scoutbook/types';

const KEY_PREFIX = 'scoutbook.repoScout.stageDrafts.';

export function stashRepoScoutDrafts(
  featureId: number,
  drafts: ImportStageDrafts | undefined,
): void {
  if (!drafts || Object.keys(drafts).length === 0) return;
  try {
    sessionStorage.setItem(`${KEY_PREFIX}${featureId}`, JSON.stringify(drafts));
  } catch {
    // ignore quota
  }
}

export function readRepoScoutDrafts(
  featureId: number,
): ImportStageDrafts | null {
  try {
    const raw = sessionStorage.getItem(`${KEY_PREFIX}${featureId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImportStageDrafts;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearRepoScoutDrafts(featureId: number): void {
  try {
    sessionStorage.removeItem(`${KEY_PREFIX}${featureId}`);
  } catch {
    // ignore
  }
}
