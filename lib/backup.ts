import { newId, nowIso, type NotebookDb } from './db';
import { normalizeTags } from './tags';
import type { CardList, SavedCard } from './types';

export const SCHEMA_VERSION = 1;
export const BACKUP_REMINDER_DAYS = 14;
const LAST_EXPORT_KEY = 'lastExportAt';

export interface BackupFile {
  app: 'mtg-card-notebook';
  schemaVersion: number;
  exportedAt: string;
  cards: SavedCard[];
  lists: CardList[];
}

export interface ImportResult {
  cardsAdded: number;
  cardsMerged: number;
  listsAdded: number;
  listsMerged: number;
}

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupFormatError';
  }
}

/** Makes a backup of all cards and lists. Records the export date. */
export async function exportBackup(db: NotebookDb): Promise<BackupFile> {
  const [cards, lists] = await Promise.all([db.cards.toArray(), db.lists.toArray()]);
  const backup: BackupFile = {
    app: 'mtg-card-notebook',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowIso(),
    cards,
    lists,
  };
  await db.meta.put({ key: LAST_EXPORT_KEY, value: backup.exportedAt });
  return backup;
}

/** Checks that `data` is a backup file that this version can read. */
export function parseBackup(data: unknown): BackupFile {
  if (typeof data !== 'object' || data === null) throw new BackupFormatError('The file is not a backup file.');
  const file = data as Partial<BackupFile>;
  if (file.app !== 'mtg-card-notebook') throw new BackupFormatError('The file is not an MTG Card Notebook backup.');
  if (typeof file.schemaVersion !== 'number' || file.schemaVersion > SCHEMA_VERSION) {
    throw new BackupFormatError('The backup is from a newer version of the extension. Update the extension first.');
  }
  if (!Array.isArray(file.cards) || !Array.isArray(file.lists)) {
    throw new BackupFormatError('The backup has no cards or lists.');
  }
  for (const card of file.cards) {
    if (!card || typeof card.oracleId !== 'string' || typeof card.name !== 'string' || !card.card) {
      throw new BackupFormatError('The backup has a card with missing data.');
    }
  }
  return file as BackupFile;
}

/**
 * Adds the cards and lists from a backup. A card that is already in the
 * library (same Oracle ID) is merged: tags are combined and notes are
 * joined. A list with the same name is merged. Nothing is deleted.
 */
export async function importBackup(db: NotebookDb, data: unknown): Promise<ImportResult> {
  const backup = parseBackup(data);
  const result: ImportResult = { cardsAdded: 0, cardsMerged: 0, listsAdded: 0, listsMerged: 0 };
  await db.transaction('rw', db.cards, db.lists, async () => {
    // Maps the card IDs in the backup to the card IDs in this library.
    const idMap = new Map<string, string>();
    for (const incoming of backup.cards) {
      const existing = await db.cards.where('oracleId').equals(incoming.oracleId).first();
      if (existing) {
        const incomingNote = incoming.note?.trim() ?? '';
        const note =
          incomingNote && !existing.note.includes(incomingNote)
            ? [existing.note.trim(), incomingNote].filter(Boolean).join('\n\n')
            : existing.note;
        await db.cards.put({
          ...existing,
          tags: normalizeTags([...existing.tags, ...(incoming.tags ?? [])]),
          note,
          sourceUrl: existing.sourceUrl || incoming.sourceUrl || '',
          sourceTitle: existing.sourceTitle || incoming.sourceTitle || '',
          savedAt: existing.savedAt < incoming.savedAt ? existing.savedAt : incoming.savedAt,
          updatedAt: nowIso(),
        });
        idMap.set(incoming.id, existing.id);
        result.cardsMerged += 1;
      } else {
        const id = newId();
        await db.cards.add({
          ...incoming,
          id,
          tags: normalizeTags(incoming.tags ?? []),
          note: incoming.note ?? '',
          sourceUrl: incoming.sourceUrl ?? '',
          sourceTitle: incoming.sourceTitle ?? '',
          cardRefreshedAt: incoming.cardRefreshedAt ?? incoming.savedAt ?? nowIso(),
        });
        idMap.set(incoming.id, id);
        result.cardsAdded += 1;
      }
    }
    const existingLists = await db.lists.toArray();
    for (const incoming of backup.lists) {
      const cardIds = (incoming.cardIds ?? [])
        .map((id) => idMap.get(id))
        .filter((id): id is string => Boolean(id));
      const match = existingLists.find(
        (list) => list.name.trim().toLowerCase() === incoming.name?.trim().toLowerCase(),
      );
      if (match) {
        const merged = [...match.cardIds, ...cardIds.filter((id) => !match.cardIds.includes(id))];
        await db.lists.update(match.id, { cardIds: merged, updatedAt: nowIso() });
        result.listsMerged += 1;
      } else {
        await db.lists.add({
          id: newId(),
          name: incoming.name || 'Imported list',
          description: incoming.description ?? '',
          cardIds: Array.from(new Set(cardIds)),
          createdAt: incoming.createdAt ?? nowIso(),
          updatedAt: nowIso(),
        });
        result.listsAdded += 1;
      }
    }
  });
  return result;
}

/**
 * A list as text that MTG Arena can import: one card on each line, with
 * the count first. A double-faced card uses the name of its front face.
 */
export function toArenaText(cards: Pick<SavedCard, 'name'>[]): string {
  const lines = cards.map((card) => `1 ${card.name.split(' // ')[0]}`);
  return ['Deck', ...lines].join('\n');
}

/** A file name with the date, for example "mtg-card-notebook-2026-12-08.json". */
export function backupFileName(date: Date = new Date()): string {
  return `mtg-card-notebook-${date.toISOString().slice(0, 10)}.json`;
}

export async function lastExportAt(db: NotebookDb): Promise<string | null> {
  const entry = await db.meta.get(LAST_EXPORT_KEY);
  return typeof entry?.value === 'string' ? entry.value : null;
}

/** True when the library has cards and the last export is more than 14 days old (or never). */
export function needsBackupReminder(lastExport: string | null, cardCount: number, now: Date = new Date()): boolean {
  if (cardCount === 0) return false;
  if (!lastExport) return true;
  const ageMs = now.getTime() - new Date(lastExport).getTime();
  return ageMs > BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000;
}
