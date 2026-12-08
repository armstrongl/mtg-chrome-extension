import { newId, nowIso, type NotebookDb } from './db';
import { cached } from './cache';
import { toSnapshot, type ScryfallCard, type ScryfallClient } from './scryfall';
import { normalizeTags } from './tags';
import type { CardList, CardSnapshot, SaveSource, SavedCard } from './types';

export interface SaveOptions {
  tags?: string[];
  note?: string;
  listIds?: string[];
}

export interface SaveResult {
  card: SavedCard;
  /** False when the card was already in the library. */
  created: boolean;
}

/**
 * Saves a card. When the library already has the card (same Oracle ID),
 * adds the new tags and keeps the existing note and source.
 */
export async function saveCard(
  db: NotebookDb,
  snapshot: CardSnapshot,
  source: SaveSource | null,
  options: SaveOptions = {},
): Promise<SaveResult> {
  return db.transaction('rw', db.cards, db.lists, async () => {
    const now = nowIso();
    const existing = await db.cards.where('oracleId').equals(snapshot.oracleId).first();
    let card: SavedCard;
    let created: boolean;
    if (existing) {
      const newNote = options.note?.trim() ?? '';
      const note =
        newNote && !existing.note.includes(newNote)
          ? [existing.note, newNote].filter(Boolean).join('\n\n')
          : existing.note;
      card = {
        ...existing,
        card: snapshot,
        name: snapshot.name,
        tags: normalizeTags([...existing.tags, ...(options.tags ?? [])]),
        note,
        sourceUrl: existing.sourceUrl || source?.url || '',
        sourceTitle: existing.sourceTitle || source?.title || '',
        updatedAt: now,
        cardRefreshedAt: now,
      };
      created = false;
    } else {
      card = {
        id: newId(),
        oracleId: snapshot.oracleId,
        name: snapshot.name,
        card: snapshot,
        tags: normalizeTags(options.tags ?? []),
        note: options.note?.trim() ?? '',
        sourceUrl: source?.url ?? '',
        sourceTitle: source?.title ?? '',
        savedAt: now,
        updatedAt: now,
        cardRefreshedAt: now,
      };
      created = true;
    }
    await db.cards.put(card);
    for (const listId of options.listIds ?? []) await addToList(db, listId, card.id);
    return { card, created };
  });
}

/** Changes the tags or the note of a saved card. */
export async function updateCard(
  db: NotebookDb,
  id: string,
  changes: { tags?: string[]; note?: string },
): Promise<void> {
  const update: Partial<SavedCard> = { updatedAt: nowIso() };
  if (changes.tags) update.tags = normalizeTags(changes.tags);
  if (changes.note !== undefined) update.note = changes.note;
  await db.cards.update(id, update);
}

/** Deletes a saved card and removes it from all lists. */
export async function deleteCard(db: NotebookDb, id: string): Promise<void> {
  await db.transaction('rw', db.cards, db.lists, async () => {
    await db.cards.delete(id);
    const lists = await db.lists.toArray();
    for (const list of lists) {
      if (list.cardIds.includes(id)) {
        await db.lists.update(list.id, {
          cardIds: list.cardIds.filter((cardId) => cardId !== id),
          updatedAt: nowIso(),
        });
      }
    }
  });
}

export async function createList(db: NotebookDb, name: string, description = ''): Promise<CardList> {
  const now = nowIso();
  const list: CardList = {
    id: newId(),
    name: name.trim() || 'Untitled list',
    description: description.trim(),
    cardIds: [],
    createdAt: now,
    updatedAt: now,
  };
  await db.lists.add(list);
  return list;
}

export async function updateList(
  db: NotebookDb,
  id: string,
  changes: { name?: string; description?: string },
): Promise<void> {
  const update: Partial<CardList> = { updatedAt: nowIso() };
  if (changes.name !== undefined) update.name = changes.name.trim() || 'Untitled list';
  if (changes.description !== undefined) update.description = changes.description.trim();
  await db.lists.update(id, update);
}

/** Deletes a list. The cards stay in the library. */
export async function deleteList(db: NotebookDb, id: string): Promise<void> {
  await db.lists.delete(id);
}

export async function addToList(db: NotebookDb, listId: string, cardId: string): Promise<void> {
  const list = await db.lists.get(listId);
  if (!list || list.cardIds.includes(cardId)) return;
  await db.lists.update(listId, { cardIds: [...list.cardIds, cardId], updatedAt: nowIso() });
}

export async function removeFromList(db: NotebookDb, listId: string, cardId: string): Promise<void> {
  const list = await db.lists.get(listId);
  if (!list) return;
  await db.lists.update(listId, {
    cardIds: list.cardIds.filter((id) => id !== cardId),
    updatedAt: nowIso(),
  });
}

/** Moves a card up (-1) or down (+1) in a list. */
export async function moveInList(db: NotebookDb, listId: string, cardId: string, step: -1 | 1): Promise<void> {
  const list = await db.lists.get(listId);
  if (!list) return;
  const from = list.cardIds.indexOf(cardId);
  const to = from + step;
  if (from < 0 || to < 0 || to >= list.cardIds.length) return;
  const cardIds = [...list.cardIds];
  cardIds.splice(to, 0, ...cardIds.splice(from, 1));
  await db.lists.update(listId, { cardIds, updatedAt: nowIso() });
}

/** All tags in the library. */
export async function usedTags(db: NotebookDb): Promise<string[]> {
  const keys = await db.cards.orderBy('tags').uniqueKeys();
  return keys.map(String);
}

/** Finds the newest regular printing of a card by name. Uses the cache. */
export async function lookupCard(
  db: NotebookDb,
  client: ScryfallClient,
  name: string,
): Promise<CardSnapshot | null> {
  const key = `named:${name.trim().toLowerCase()}`;
  const match = await cached<ScryfallCard | null>(db, key, () => client.namedFuzzy(name));
  if (!match) return null;
  return lookupNewestByOracleId(db, client, match.oracle_id ?? match.id, match);
}

/** Finds the newest regular printing of a card by Oracle ID. Uses the cache. */
export async function lookupNewestByOracleId(
  db: NotebookDb,
  client: ScryfallClient,
  oracleId: string,
  fallback?: ScryfallCard,
): Promise<CardSnapshot | null> {
  const newest = await cached<ScryfallCard | null>(db, `newest:${oracleId}`, () =>
    client.newestRegularPrinting(oracleId, fallback),
  );
  return newest ? toSnapshot(newest) : fallback ? toSnapshot(fallback) : null;
}

export type SaveByNameResult =
  | { status: 'saved'; card: SavedCard }
  | { status: 'already-saved'; card: SavedCard }
  | { status: 'not-found'; query: string };

/** Looks up a card by name and saves it. */
export async function saveByName(
  db: NotebookDb,
  client: ScryfallClient,
  name: string,
  source: SaveSource | null,
  options: SaveOptions = {},
): Promise<SaveByNameResult> {
  const snapshot = await lookupCard(db, client, name);
  if (!snapshot) return { status: 'not-found', query: name };
  const { card, created } = await saveCard(db, snapshot, source, options);
  return { status: created ? 'saved' : 'already-saved', card };
}

export const REFRESH_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Gets fresh card data for saved cards that were not refreshed in the last
 * 7 days, so that each card shows its newest printing. Does at most `limit`
 * cards in one run, to keep the number of requests small.
 */
export async function refreshStaleCards(
  db: NotebookDb,
  client: ScryfallClient,
  limit = 25,
  now: () => number = () => Date.now(),
): Promise<number> {
  const cutoff = new Date(now() - REFRESH_AFTER_MS).toISOString();
  const stale = await db.cards.where('cardRefreshedAt').below(cutoff).limit(limit).toArray();
  let refreshed = 0;
  for (const saved of stale) {
    try {
      const snapshot = await lookupNewestByOracleId(db, client, saved.oracleId);
      await db.cards.update(saved.id, {
        ...(snapshot ? { card: snapshot, name: snapshot.name } : {}),
        cardRefreshedAt: new Date(now()).toISOString(),
      });
      refreshed += 1;
    } catch {
      // Try again in the next run.
    }
  }
  return refreshed;
}
