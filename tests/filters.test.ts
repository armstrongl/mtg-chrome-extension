import { describe, expect, it } from 'vitest';
import { EMPTY_FILTER, filterCards } from '@/lib/filters';
import { toSnapshot } from '@/lib/scryfall';
import { normalizeTag, tagSuggestions } from '@/lib/tags';
import type { CardList, SavedCard } from '@/lib/types';
import { makeScryfallCard } from './fixtures';

function saved(id: string, overrides: Parameters<typeof makeScryfallCard>[0], extra: Partial<SavedCard> = {}): SavedCard {
  const card = toSnapshot(makeScryfallCard({ oracle_text: '', ...overrides }));
  return {
    id,
    oracleId: card.oracleId,
    name: card.name,
    card,
    tags: [],
    note: '',
    sourceUrl: '',
    sourceTitle: '',
    savedAt: `2026-12-0${id}T00:00:00Z`,
    updatedAt: '',
    cardRefreshedAt: '',
    ...extra,
  };
}

const cards = [
  saved('1', { name: 'Lightning Bolt', color_identity: ['R'], type_line: 'Instant', cmc: 1 }, { tags: ['burn'] }),
  saved('2', { name: 'Llanowar Elves', color_identity: ['G'], type_line: 'Creature — Elf Druid', cmc: 1, oracle_text: 'Add {G}.' }, { tags: ['ramp', 'standard'] }),
  saved('3', { name: 'Sol Ring', color_identity: [], type_line: 'Artifact', cmc: 1 }, { tags: ['ramp'], note: 'Commander staple' }),
  saved('4', { name: 'Lightning Helix', color_identity: ['R', 'W'], type_line: 'Instant', cmc: 2 }),
];
const lists: CardList[] = [
  { id: 'L', name: 'Ramp', description: '', cardIds: ['3', '2'], createdAt: '', updatedAt: '' },
];
const names = (result: SavedCard[]) => result.map((card) => card.name);

describe('filterCards', () => {
  it('sorts by newest first with no filter', () => {
    expect(names(filterCards(cards, lists, EMPTY_FILTER))).toEqual([
      'Lightning Helix',
      'Sol Ring',
      'Llanowar Elves',
      'Lightning Bolt',
    ]);
  });

  it('combines text, tag, color, and type filters', () => {
    expect(names(filterCards(cards, lists, { ...EMPTY_FILTER, text: 'lightning' }))).toHaveLength(2);
    expect(names(filterCards(cards, lists, { ...EMPTY_FILTER, text: 'staple' }))).toEqual(['Sol Ring']);
    expect(names(filterCards(cards, lists, { ...EMPTY_FILTER, tags: ['ramp', 'standard'] }))).toEqual(['Llanowar Elves']);
    expect(names(filterCards(cards, lists, { ...EMPTY_FILTER, colors: ['R'], sort: 'name' }))).toEqual([
      'Lightning Bolt',
      'Lightning Helix',
    ]);
    expect(names(filterCards(cards, lists, { ...EMPTY_FILTER, colors: ['C'] }))).toEqual(['Sol Ring']);
    expect(names(filterCards(cards, lists, { ...EMPTY_FILTER, type: 'Creature' }))).toEqual(['Llanowar Elves']);
  });

  it('keeps the order of a list', () => {
    expect(names(filterCards(cards, lists, { ...EMPTY_FILTER, listId: 'L' }))).toEqual(['Sol Ring', 'Llanowar Elves']);
  });

  it('is fast enough for 1,000 cards', () => {
    const many: SavedCard[] = Array.from({ length: 1000 }, (_, i) => ({ ...cards[i % 4]!, id: String(i) }));
    const start = performance.now();
    filterCards(many, lists, { ...EMPTY_FILTER, text: 'light', colors: ['R'] });
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe('tags', () => {
  it('normalizes and suggests tags', () => {
    expect(normalizeTag('  #To   Buy ')).toBe('to buy');
    const suggestions = tagSuggestions(['zzz', 'ramp', 'aaa']);
    expect(suggestions.slice(-2)).toEqual(['aaa', 'zzz']);
    expect(suggestions.filter((tag) => tag === 'ramp')).toHaveLength(1);
  });
});
