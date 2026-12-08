import Dexie, { type EntityTable } from 'dexie';
import type { CardList, SavedCard } from './types';

/** A cached Scryfall response. */
export interface CacheEntry {
  key: string;
  value: unknown;
  expiresAt: number;
}

/** A small setting, for example the date of the last export. */
export interface MetaEntry {
  key: string;
  value: unknown;
}

/**
 * The local database, in IndexedDB (https://dexie.org/).
 * The background worker and the side panel share it.
 */
export class NotebookDb extends Dexie {
  cards!: EntityTable<SavedCard, 'id'>;
  lists!: EntityTable<CardList, 'id'>;
  cache!: EntityTable<CacheEntry, 'key'>;
  meta!: EntityTable<MetaEntry, 'key'>;

  constructor(name = 'mtg-card-notebook') {
    super(name);
    this.version(1).stores({
      cards: 'id, &oracleId, name, savedAt, updatedAt, cardRefreshedAt, *tags',
      lists: 'id, name, updatedAt',
      cache: 'key, expiresAt',
      meta: 'key',
    });
  }
}

export const db = new NotebookDb();

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
