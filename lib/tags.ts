/** Tags that the tag picker shows before the user makes their own. */
export const STARTER_TAGS = [
  'standard',
  'commander',
  'arena',
  'ramp',
  'removal',
  'card draw',
  'combo',
  'to buy',
  'to try',
  'favorite',
] as const;

/** Lowercase, single spaces, no leading "#", at most 40 characters. */
export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40);
}

/** Normalizes tags, removes empty tags and duplicates, and keeps the order. */
export function normalizeTags(raw: readonly string[]): string[] {
  const result: string[] = [];
  for (const tag of raw.map(normalizeTag)) {
    if (tag && !result.includes(tag)) result.push(tag);
  }
  return result;
}

/** Starter tags first, then the user's other tags in alphabetical order. */
export function tagSuggestions(usedTags: readonly string[]): string[] {
  const starter: string[] = [...STARTER_TAGS];
  const extra = normalizeTags(usedTags)
    .filter((tag) => !starter.includes(tag))
    .sort((a, b) => a.localeCompare(b));
  return [...starter, ...extra];
}
