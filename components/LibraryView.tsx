import { useMemo } from 'react';
import {
  CARD_TYPES,
  COLOR_NAMES,
  filterCards,
  type CardFilter,
  type ColorCode,
  type SortOrder,
} from '@/lib/filters';
import type { CardList, SavedCard } from '@/lib/types';

interface Props {
  cards: SavedCard[];
  lists: CardList[];
  usedTags: string[];
  filter: CardFilter;
  onFilterChange: (filter: CardFilter) => void;
  onOpenCard: (id: string) => void;
}

const COLORS = Object.keys(COLOR_NAMES) as ColorCode[];

export default function LibraryView({ cards, lists, usedTags, filter, onFilterChange, onOpenCard }: Props) {
  const results = useMemo(() => filterCards(cards, lists, filter), [cards, lists, filter]);
  const set = (changes: Partial<CardFilter>) => onFilterChange({ ...filter, ...changes });
  const toggle = <T,>(items: T[], item: T) => (items.includes(item) ? items.filter((x) => x !== item) : [...items, item]);
  const hasFilter = filter.text || filter.tags.length || filter.colors.length || filter.type || filter.listId;

  if (cards.length === 0) {
    return (
      <div className="empty">
        <p>Your library is empty.</p>
        <p className="muted">
          To save a card, select its name on any web page, right-click, and choose <b>Save to MTG Card Notebook</b>.
          You can also use the Add tab.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="filters">
        <input
          type="search"
          value={filter.text}
          placeholder="Search names, text, notes, and tags"
          onChange={(event) => set({ text: event.target.value })}
        />
        <div className="row">
          <select value={filter.listId} onChange={(event) => set({ listId: event.target.value })} aria-label="List">
            <option value="">All cards</option>
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
          <select value={filter.type} onChange={(event) => set({ type: event.target.value })} aria-label="Card type">
            <option value="">All types</option>
            {CARD_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <select
            value={filter.sort}
            onChange={(event) => set({ sort: event.target.value as SortOrder })}
            aria-label="Sort order"
          >
            <option value="newest">{filter.listId ? 'List order' : 'Newest first'}</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name</option>
            <option value="mana-value">Mana value</option>
          </select>
        </div>
        <div className="chips" role="group" aria-label="Colors">
          {COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={`chip color-${color} ${filter.colors.includes(color) ? 'chip-on' : ''}`}
              aria-pressed={filter.colors.includes(color)}
              title={COLOR_NAMES[color]}
              onClick={() => set({ colors: toggle(filter.colors, color) })}
            >
              {COLOR_NAMES[color]}
            </button>
          ))}
        </div>
        {usedTags.length > 0 && (
          <div className="chips" role="group" aria-label="Tags">
            {usedTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`chip ${filter.tags.includes(tag) ? 'chip-on' : ''}`}
                aria-pressed={filter.tags.includes(tag)}
                onClick={() => set({ tags: toggle(filter.tags, tag) })}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
        <p className="muted small">
          {results.length} of {cards.length} cards
          {hasFilter ? (
            <>
              {' '}
              <button
                type="button"
                className="link-button"
                onClick={() => onFilterChange({ ...filter, text: '', tags: [], colors: [], type: '', listId: '' })}
              >
                Clear filters
              </button>
            </>
          ) : null}
        </p>
      </div>
      <ul className="card-grid">
        {results.map((card) => (
          <li key={card.id}>
            <button type="button" className="card-tile" onClick={() => onOpenCard(card.id)}>
              {card.card.imageSmall ? (
                <img src={card.card.imageSmall} alt="" loading="lazy" />
              ) : (
                <div className="no-image">{card.name}</div>
              )}
              <span className="tile-name">{card.name}</span>
              {card.tags.length > 0 && <span className="tile-tags">{card.tags.join(', ')}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
