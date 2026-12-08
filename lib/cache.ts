import type { NotebookDb } from './db';

/** Scryfall asks clients to keep data for at least 24 hours. */
export const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Returns the cached value for `key`. When there is no value, or it is
 * older than `ttlMs`, runs `load`, stores the result, and returns it.
 */
export async function cached<T>(
  db: NotebookDb,
  key: string,
  load: () => Promise<T>,
  ttlMs: number = DEFAULT_TTL_MS,
  now: () => number = () => Date.now(),
): Promise<T> {
  const entry = await db.cache.get(key);
  if (entry && entry.expiresAt > now()) return entry.value as T;
  const value = await load();
  await db.cache.put({ key, value, expiresAt: now() + ttlMs });
  return value;
}

/** Deletes cache entries that are out of date. */
export async function purgeExpired(db: NotebookDb, now: () => number = () => Date.now()): Promise<number> {
  return db.cache.where('expiresAt').below(now()).delete();
}
