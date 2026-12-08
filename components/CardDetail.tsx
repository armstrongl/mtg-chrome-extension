import { useEffect, useState } from 'react';
import { db } from '@/lib/db';
import { addToList, deleteCard, removeFromList, updateCard } from '@/lib/library';
import type { CardList, SavedCard } from '@/lib/types';
import TagEditor from './TagEditor';

interface Props {
  card: SavedCard;
  lists: CardList[];
  usedTags: string[];
  onBack: () => void;
}

export default function CardDetail({ card, lists, usedTags, onBack }: Props) {
  const [note, setNote] = useState(card.note);
  useEffect(() => setNote(card.note), [card.id, card.note]);

  const saveNote = () => {
    if (note !== card.note) void updateCard(db, card.id, { note });
  };

  const remove = async () => {
    if (!window.confirm(`Delete ${card.name} from your library? This also removes it from all lists.`)) return;
    await deleteCard(db, card.id);
    onBack();
  };

  const { card: info } = card;
  return (
    <article className="card-detail">
      <button type="button" className="link-button" onClick={onBack}>
        ← Back
      </button>
      {info.imageNormal && <img className="card-image-large" src={info.imageNormal} alt={info.name} />}
      <h2>{info.name}</h2>
      <p className="muted">
        {info.manaCost && <span className="mana">{info.manaCost} </span>}
        {info.typeLine}
      </p>
      {info.oracleText && <p className="oracle-text">{info.oracleText}</p>}
      <p className="muted small">
        {info.setName} ({info.set.toUpperCase()}){info.artist && <>. Illustrated by {info.artist}.</>}{' '}
        <a href={info.scryfallUri} target="_blank" rel="noreferrer">
          View on Scryfall
        </a>
      </p>

      <h3>Tags</h3>
      <TagEditor tags={card.tags} usedTags={usedTags} onChange={(tags) => void updateCard(db, card.id, { tags })} />

      <h3>Note</h3>
      <textarea
        value={note}
        rows={5}
        placeholder="Why is this card interesting?"
        onChange={(event) => setNote(event.target.value)}
        onBlur={saveNote}
      />

      <h3>Lists</h3>
      {lists.length === 0 ? (
        <p className="muted small">You have no lists. Make one on the Lists tab.</p>
      ) : (
        <ul className="plain">
          {lists.map((list) => {
            const inList = list.cardIds.includes(card.id);
            return (
              <li key={list.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={inList}
                    onChange={() =>
                      void (inList ? removeFromList(db, list.id, card.id) : addToList(db, list.id, card.id))
                    }
                  />{' '}
                  {list.name}
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <h3>Found on</h3>
      {card.sourceUrl ? (
        <p className="small">
          <a href={card.sourceUrl} target="_blank" rel="noreferrer">
            {card.sourceTitle || card.sourceUrl}
          </a>
        </p>
      ) : (
        <p className="muted small">Saved from search.</p>
      )}
      <p className="muted small">Saved {new Date(card.savedAt).toLocaleString()}</p>

      <button type="button" className="danger" onClick={() => void remove()}>
        Delete card
      </button>
    </article>
  );
}
