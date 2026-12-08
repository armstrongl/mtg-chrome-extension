import { useEffect, useState } from 'react';
import { db } from '@/lib/db';
import { cached } from '@/lib/cache';
import { lookupCard, saveCard } from '@/lib/library';
import { scryfall } from '@/lib/scryfall';
import type { CardList, CardSnapshot } from '@/lib/types';
import TagEditor from './TagEditor';
import { useDebounced } from './hooks';

interface Props {
  initialQuery: string;
  lists: CardList[];
  usedTags: string[];
  onSaved: (cardId: string) => void;
}

/** Search for a card by name, then save it with tags, a note, and lists. */
export default function AddView({ initialQuery, lists, usedTags, onSaved }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [preview, setPreview] = useState<CardSnapshot | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [listIds, setListIds] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const debounced = useDebounced(query, 250);

  useEffect(() => setQuery(initialQuery), [initialQuery]);

  useEffect(() => {
    let active = true;
    const text = debounced.trim();
    if (text.length < 2 || (preview && preview.name === text)) {
      setSuggestions([]);
      return;
    }
    cached(db, `autocomplete:${text.toLowerCase()}`, () => scryfall.autocomplete(text))
      .then((names) => active && setSuggestions(names.slice(0, 10)))
      .catch(() => active && setSuggestions([]));
    return () => {
      active = false;
    };
  }, [debounced, preview]);

  const choose = async (name: string) => {
    setQuery(name);
    setSuggestions([]);
    setStatus('Looking up the card…');
    try {
      const snapshot = await lookupCard(db, scryfall, name);
      setPreview(snapshot);
      setStatus(snapshot ? '' : `No card matches "${name}". Check the spelling or type more of the name.`);
    } catch (error) {
      setStatus(`Scryfall did not answer. Try again in a moment. (${error instanceof Error ? error.message : error})`);
    }
  };

  const save = async () => {
    if (!preview) return;
    const { card, created } = await saveCard(db, preview, null, { tags, note, listIds });
    setStatus(created ? `Saved ${card.name}.` : `${card.name} was already saved. The new tags and note were added.`);
    setPreview(null);
    setQuery('');
    setTags([]);
    setNote('');
    setListIds([]);
    onSaved(card.id);
  };

  return (
    <div className="add-view">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (query.trim()) void choose(suggestions[0] ?? query.trim());
        }}
      >
        <label htmlFor="card-search">Card name</label>
        <input
          id="card-search"
          type="search"
          value={query}
          autoFocus
          autoComplete="off"
          placeholder="For example: Sol Ring"
          onChange={(event) => {
            setQuery(event.target.value);
            setPreview(null);
          }}
        />
      </form>
      {suggestions.length > 0 && (
        <ul className="suggestion-list">
          {suggestions.map((name) => (
            <li key={name}>
              <button type="button" onClick={() => void choose(name)}>
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {status && <p className="status">{status}</p>}
      {preview && (
        <div className="preview">
          {preview.imageNormal && <img className="card-image-large" src={preview.imageNormal} alt={preview.name} />}
          <h3>Tags</h3>
          <TagEditor tags={tags} usedTags={usedTags} onChange={setTags} />
          <h3>Note</h3>
          <textarea value={note} rows={3} placeholder="Optional" onChange={(event) => setNote(event.target.value)} />
          {lists.length > 0 && (
            <>
              <h3>Add to lists</h3>
              <ul className="plain">
                {lists.map((list) => (
                  <li key={list.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={listIds.includes(list.id)}
                        onChange={() =>
                          setListIds((ids) =>
                            ids.includes(list.id) ? ids.filter((id) => id !== list.id) : [...ids, list.id],
                          )
                        }
                      />{' '}
                      {list.name}
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className="primary" onClick={() => void save()}>
            Save {preview.name}
          </button>
        </div>
      )}
    </div>
  );
}
