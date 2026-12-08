import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotebookDb } from '@/lib/db';
import {
  addToList,
  createList,
  deleteCard,
  moveInList,
  refreshStaleCards,
  removeFromList,
  saveByName,
  saveCard,
  updateCard,
  usedTags,
} from '@/lib/library';
import { RequestQueue, ScryfallClient, toSnapshot } from '@/lib/scryfall';
import { cached } from '@/lib/cache';
import { jsonResponse, makeScryfallCard } from './fixtures';

let db: NotebookDb;
let dbCount = 0;

beforeEach(async () => {
  dbCount += 1;
  db = new NotebookDb(`test-${dbCount}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

const source = { url: 'https://www.reddit.com/r/magicTCG/post', title: 'A post' };

describe('saveCard', () => {
  it('adds a new card with tags, note, and source', async () => {
    const { card, created } = await saveCard(db, toSnapshot(makeScryfallCard()), source, {
      tags: ['Ramp', ' ramp ', '#Burn'],
      note: ' Cheap removal ',
    });
    expect(created).toBe(true);
    expect(card.tags).toEqual(['ramp', 'burn']);
    expect(card.note).toBe('Cheap removal');
    expect(card.sourceUrl).toBe(source.url);
    expect(await db.cards.count()).toBe(1);
  });

  it('merges a second save of the same card', async () => {
    await saveCard(db, toSnapshot(makeScryfallCard()), source, { tags: ['burn'], note: 'First' });
    const { card, created } = await saveCard(db, toSnapshot(makeScryfallCard()), null, {
      tags: ['standard'],
      note: 'Second',
    });
    expect(created).toBe(false);
    expect(card.tags).toEqual(['burn', 'standard']);
    expect(card.note).toBe('First\n\nSecond');
    expect(card.sourceUrl).toBe(source.url);
    expect(await db.cards.count()).toBe(1);
  });

  it('adds the card to the lists given', async () => {
    const list = await createList(db, 'Burn');
    const { card } = await saveCard(db, toSnapshot(makeScryfallCard()), null, { listIds: [list.id] });
    expect((await db.lists.get(list.id))?.cardIds).toEqual([card.id]);
  });
});

describe('cards and lists', () => {
  it('updates tags and note', async () => {
    const { card } = await saveCard(db, toSnapshot(makeScryfallCard()), null);
    await updateCard(db, card.id, { tags: ['A', 'b'], note: 'New note' });
    const updated = await db.cards.get(card.id);
    expect(updated?.tags).toEqual(['a', 'b']);
    expect(updated?.note).toBe('New note');
    expect(await usedTags(db)).toEqual(['a', 'b']);
  });

  it('keeps a card in two lists and removes it from one', async () => {
    const { card } = await saveCard(db, toSnapshot(makeScryfallCard()), null);
    const one = await createList(db, 'One');
    const two = await createList(db, 'Two');
    await addToList(db, one.id, card.id);
    await addToList(db, one.id, card.id);
    await addToList(db, two.id, card.id);
    await removeFromList(db, one.id, card.id);
    expect((await db.lists.get(one.id))?.cardIds).toEqual([]);
    expect((await db.lists.get(two.id))?.cardIds).toEqual([card.id]);
    expect(await db.cards.count()).toBe(1);
  });

  it('moves a card in a list', async () => {
    const a = await saveCard(db, toSnapshot(makeScryfallCard({ oracle_id: 'a', name: 'A' })), null);
    const b = await saveCard(db, toSnapshot(makeScryfallCard({ oracle_id: 'b', name: 'B' })), null);
    const list = await createList(db, 'L');
    await addToList(db, list.id, a.card.id);
    await addToList(db, list.id, b.card.id);
    await moveInList(db, list.id, b.card.id, -1);
    expect((await db.lists.get(list.id))?.cardIds).toEqual([b.card.id, a.card.id]);
    await moveInList(db, list.id, b.card.id, -1);
    expect((await db.lists.get(list.id))?.cardIds).toEqual([b.card.id, a.card.id]);
  });

  it('deletes a card from the library and from its lists', async () => {
    const { card } = await saveCard(db, toSnapshot(makeScryfallCard()), null);
    const list = await createList(db, 'L');
    await addToList(db, list.id, card.id);
    await deleteCard(db, card.id);
    expect(await db.cards.count()).toBe(0);
    expect((await db.lists.get(list.id))?.cardIds).toEqual([]);
  });
});

function fakeScryfall(routes: Record<string, unknown>) {
  const fetcher = vi.fn(async (url: string) => {
    const { pathname } = new URL(url);
    if (pathname in routes) return jsonResponse(routes[pathname]);
    return jsonResponse({ object: 'error', status: 404, code: 'not_found', details: 'No' }, 404);
  });
  return { fetcher, client: new ScryfallClient(fetcher, new RequestQueue(0, () => 0, async () => undefined)) };
}

describe('saveByName', () => {
  it('saves the newest regular printing of the card', async () => {
    const old = makeScryfallCard({ released_at: '2010-07-16', set: 'm11' });
    const newest = makeScryfallCard({ released_at: '2024-01-01', set: 'clu', set_type: 'draft_innovation' });
    const secretLair = makeScryfallCard({ released_at: '2025-01-01', set: 'sld', set_type: 'box' });
    const { client, fetcher } = fakeScryfall({
      '/cards/named': old,
      '/cards/search': { object: 'list', has_more: false, data: [secretLair, newest, old] },
    });
    const result = await saveByName(db, client, 'lightnin bolt', source);
    expect(result.status).toBe('saved');
    if (result.status === 'saved') expect(result.card.card.set).toBe('clu');

    // The second save uses the cache and does not call Scryfall again.
    const again = await saveByName(db, client, 'lightnin bolt', source);
    expect(again.status).toBe('already-saved');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('reports a name that it cannot find', async () => {
    const { client } = fakeScryfall({});
    await expect(saveByName(db, client, 'Not a card', null)).resolves.toEqual({
      status: 'not-found',
      query: 'Not a card',
    });
  });
});

describe('refreshStaleCards', () => {
  it('updates cards older than 7 days to the newest printing', async () => {
    const { card } = await saveCard(db, toSnapshot(makeScryfallCard({ set: 'm11' })), null);
    await db.cards.update(card.id, { cardRefreshedAt: '2020-01-01T00:00:00.000Z' });
    const newest = makeScryfallCard({ released_at: '2026-01-01', set: 'new' });
    const { client } = fakeScryfall({ '/cards/search': { object: 'list', has_more: false, data: [newest] } });
    expect(await refreshStaleCards(db, client)).toBe(1);
    expect((await db.cards.get(card.id))?.card.set).toBe('new');
    expect(await refreshStaleCards(db, client)).toBe(0);
  });
});

describe('cached', () => {
  it('reuses a value until it is out of date', async () => {
    let clock = 0;
    const load = vi.fn(async () => clock);
    expect(await cached(db, 'k', load, 1000, () => clock)).toBe(0);
    clock = 500;
    expect(await cached(db, 'k', load, 1000, () => clock)).toBe(0);
    clock = 1500;
    expect(await cached(db, 'k', load, 1000, () => clock)).toBe(1500);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
