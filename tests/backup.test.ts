import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NotebookDb } from '@/lib/db';
import {
  BackupFormatError,
  backupFileName,
  exportBackup,
  importBackup,
  lastExportAt,
  needsBackupReminder,
  parseBackup,
  toArenaText,
} from '@/lib/backup';
import { addToList, createList, saveCard } from '@/lib/library';
import { toSnapshot } from '@/lib/scryfall';
import { makeScryfallCard } from './fixtures';

let n = 0;
let source: NotebookDb;
let target: NotebookDb;

beforeEach(async () => {
  n += 1;
  source = new NotebookDb(`backup-src-${n}`);
  target = new NotebookDb(`backup-dst-${n}`);
  await Promise.all([source.open(), target.open()]);
});

afterEach(async () => {
  await Promise.all([source.delete(), target.delete()]);
});

describe('export and import', () => {
  it('restores cards and lists into an empty library', async () => {
    const bolt = await saveCard(source, toSnapshot(makeScryfallCard()), null, { tags: ['burn'], note: 'Good' });
    const list = await createList(source, 'Burn deck');
    await addToList(source, list.id, bolt.card.id);

    const backup = JSON.parse(JSON.stringify(await exportBackup(source)));
    expect(backup.schemaVersion).toBe(1);
    expect(await lastExportAt(source)).toBe(backup.exportedAt);

    const result = await importBackup(target, backup);
    expect(result).toEqual({ cardsAdded: 1, cardsMerged: 0, listsAdded: 1, listsMerged: 0 });
    const card = (await target.cards.toArray())[0]!;
    const restoredList = (await target.lists.toArray())[0]!;
    expect(card.tags).toEqual(['burn']);
    expect(restoredList.name).toBe('Burn deck');
    expect(restoredList.cardIds).toEqual([card.id]);
  });

  it('merges cards and lists and does not make duplicates', async () => {
    await saveCard(source, toSnapshot(makeScryfallCard()), null, { tags: ['burn'], note: 'From backup' });
    await createList(source, 'Ideas');
    const backup = await exportBackup(source);

    await saveCard(target, toSnapshot(makeScryfallCard()), null, { tags: ['standard'], note: 'Local' });
    await createList(target, 'ideas');

    const first = await importBackup(target, backup);
    expect(first).toEqual({ cardsAdded: 0, cardsMerged: 1, listsAdded: 0, listsMerged: 1 });
    await importBackup(target, backup);

    expect(await target.cards.count()).toBe(1);
    expect(await target.lists.count()).toBe(1);
    const card = (await target.cards.toArray())[0]!;
    expect(card.tags).toEqual(['standard', 'burn']);
    expect(card.note).toBe('Local\n\nFrom backup');
  });

  it('refuses files that are not backups', () => {
    expect(() => parseBackup(null)).toThrow(BackupFormatError);
    expect(() => parseBackup({ app: 'other' })).toThrow(BackupFormatError);
    expect(() => parseBackup({ app: 'mtg-card-notebook', schemaVersion: 99, cards: [], lists: [] })).toThrow(
      /newer version/,
    );
    expect(() =>
      parseBackup({ app: 'mtg-card-notebook', schemaVersion: 1, cards: [{ name: 'x' }], lists: [] }),
    ).toThrow(/missing data/);
  });
});

describe('toArenaText', () => {
  it('writes one card on each line with the front face name', () => {
    expect(toArenaText([{ name: 'Opt' }, { name: 'Delver of Secrets // Insectile Aberration' }])).toBe(
      'Deck\n1 Opt\n1 Delver of Secrets',
    );
  });
});

describe('needsBackupReminder', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  it('reminds when there are cards and no recent export', () => {
    expect(needsBackupReminder(null, 0, now)).toBe(false);
    expect(needsBackupReminder(null, 3, now)).toBe(true);
    expect(needsBackupReminder('2026-12-10T00:00:00Z', 3, now)).toBe(false);
    expect(needsBackupReminder('2026-12-01T00:00:00Z', 3, now)).toBe(true);
  });
});

describe('backupFileName', () => {
  it('has the date', () => {
    expect(backupFileName(new Date('2026-12-08T12:00:00Z'))).toBe('mtg-card-notebook-2026-12-08.json');
  });
});
