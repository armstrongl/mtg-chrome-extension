import type { CardList, SavedCard } from './types';

/** "C" means colorless. */
export type ColorCode = 'W' | 'U' | 'B' | 'R' | 'G' | 'C';

export const COLOR_NAMES: Record<ColorCode, string> = {
  W: 'White',
  U: 'Blue',
  B: 'Black',
  R: 'Red',
  G: 'Green',
  C: 'Colorless',
};

export const CARD_TYPES = [
  'Creature',
  'Instant',
  'Sorcery',
  'Artifact',
  'Enchantment',
  'Planeswalker',
  'Land',
  'Battle',
] as const;

export type SortOrder = 'newest' | 'oldest' | 'name' | 'mana-value';

export interface CardFilter {
  text: string;
  tags: string[];
  listId: string;
  /** A card matches when its color identity has all these colors. */
  colors: ColorCode[];
  type: string;
  sort: SortOrder;
}

export const EMPTY_FILTER: CardFilter = {
  text: '',
  tags: [],
  listId: '',
  colors: [],
  type: '',
  sort: 'newest',
};

function matchesText(card: SavedCard, text: string): boolean {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [
    card.name,
    card.card.typeLine,
    card.card.oracleText,
    card.note,
    card.sourceTitle,
    ...card.tags,
  ]
    .join('\n')
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

function matchesColors(card: SavedCard, colors: ColorCode[]): boolean {
  if (colors.length === 0) return true;
  const identity = card.card.colorIdentity;
  return colors.every((color) => (color === 'C' ? identity.length === 0 : identity.includes(color)));
}

/** Applies all filters (they combine with AND) and sorts the result. */
export function filterCards(cards: SavedCard[], lists: CardList[], filter: CardFilter): SavedCard[] {
  const list = filter.listId ? lists.find((item) => item.id === filter.listId) : undefined;
  const inList = list ? new Set(list.cardIds) : null;
  const result = cards.filter(
    (card) =>
      (!inList || inList.has(card.id)) &&
      filter.tags.every((tag) => card.tags.includes(tag)) &&
      matchesColors(card, filter.colors) &&
      (!filter.type || card.card.typeLine.toLowerCase().includes(filter.type.toLowerCase())) &&
      matchesText(card, filter.text),
  );
  return sortCards(result, filter.sort, list);
}

export function sortCards(cards: SavedCard[], sort: SortOrder, list?: CardList): SavedCard[] {
  const sorted = [...cards];
  switch (sort) {
    case 'name':
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
    case 'mana-value':
      return sorted.sort((a, b) => a.card.cmc - b.card.cmc || a.name.localeCompare(b.name));
    case 'oldest':
      return sorted.sort((a, b) => a.savedAt.localeCompare(b.savedAt));
    case 'newest':
    default:
      if (list) {
        // In a list, "newest" keeps the order of the list.
        const order = new Map(list.cardIds.map((id, index) => [id, index]));
        return sorted.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
      }
      return sorted.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }
}
