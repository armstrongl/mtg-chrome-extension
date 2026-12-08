import { useState } from 'react';
import { db } from '@/lib/db';
import { toArenaText } from '@/lib/backup';
import { createList, deleteList, moveInList, removeFromList, updateList } from '@/lib/library';
import type { CardList, SavedCard } from '@/lib/types';
import { downloadText } from './hooks';

interface Props {
  lists: CardList[];
  cards: SavedCard[];
  onOpenCard: (id: string) => void;
}

export default function ListsView({ lists, cards, onOpenCard }: Props) {
  const [name, setName] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const byId = new Map(cards.map((card) => [card.id, card]));
  const open = lists.find((list) => list.id === openId);

  if (open) {
    const listCards = open.cardIds.map((id) => byId.get(id)).filter((card): card is SavedCard => Boolean(card));
    const arenaText = toArenaText(listCards);
    return (
      <div>
        <button type="button" className="link-button" onClick={() => setOpenId(null)}>
          ← All lists
        </button>
        <input
          key={`name-${open.id}`}
          className="list-title"
          defaultValue={open.name}
          aria-label="List name"
          onBlur={(event) => void updateList(db, open.id, { name: event.target.value })}
        />
        <textarea
          key={`description-${open.id}`}
          defaultValue={open.description}
          rows={2}
          placeholder="Description (optional)"
          onBlur={(event) => void updateList(db, open.id, { description: event.target.value })}
        />
        <div className="row">
          <button
            type="button"
            disabled={listCards.length === 0}
            onClick={() =>
              void navigator.clipboard
                .writeText(arenaText)
                .then(() => setMessage('Copied. In MTG Arena, open Decks and choose Import.'))
            }
          >
            Copy for Arena
          </button>
          <button
            type="button"
            disabled={listCards.length === 0}
            onClick={() => downloadText(`${open.name}.txt`, arenaText)}
          >
            Download as text
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => {
              if (window.confirm(`Delete the list "${open.name}"? The cards stay in your library.`)) {
                void deleteList(db, open.id);
                setOpenId(null);
              }
            }}
          >
            Delete list
          </button>
        </div>
        {message && <p className="status">{message}</p>}
        {listCards.length === 0 ? (
          <p className="muted">This list is empty. Open a card and tick this list to add it.</p>
        ) : (
          <ol className="list-cards">
            {listCards.map((card, index) => (
              <li key={card.id}>
                <button type="button" className="link-button" onClick={() => onOpenCard(card.id)}>
                  {card.name}
                </button>
                <span className="list-actions">
                  <button
                    type="button"
                    aria-label={`Move ${card.name} up`}
                    disabled={index === 0}
                    onClick={() => void moveInList(db, open.id, card.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${card.name} down`}
                    disabled={index === listCards.length - 1}
                    onClick={() => void moveInList(db, open.id, card.id, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${card.name} from this list`}
                    onClick={() => void removeFromList(db, open.id, card.id)}
                  >
                    ×
                  </button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  }

  return (
    <div>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          void createList(db, name).then((list) => {
            setName('');
            setOpenId(list.id);
          });
        }}
      >
        <input
          type="text"
          value={name}
          placeholder="New list name, for example: Commander ideas"
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className="primary">
          Make list
        </button>
      </form>
      {lists.length === 0 ? (
        <p className="muted">You have no lists yet.</p>
      ) : (
        <ul className="plain list-index">
          {lists.map((list) => (
            <li key={list.id}>
              <button type="button" className="link-button" onClick={() => setOpenId(list.id)}>
                {list.name}
              </button>{' '}
              <span className="muted small">
                {list.cardIds.length} {list.cardIds.length === 1 ? 'card' : 'cards'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
