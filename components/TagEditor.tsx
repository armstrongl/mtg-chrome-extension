import { useState } from 'react';
import { normalizeTag, tagSuggestions } from '@/lib/tags';

interface Props {
  tags: string[];
  usedTags: string[];
  onChange: (tags: string[]) => void;
}

/** Shows the card's tags, a box to type a new tag, and suggested tags. */
export default function TagEditor({ tags, usedTags, onChange }: Props) {
  const [draft, setDraft] = useState('');
  const suggestions = tagSuggestions(usedTags).filter((tag) => !tags.includes(tag));

  const add = (raw: string) => {
    const tag = normalizeTag(raw);
    if (tag && !tags.includes(tag)) onChange([...tags, tag]);
    setDraft('');
  };

  return (
    <div className="tag-editor">
      <div className="chips">
        {tags.map((tag) => (
          <span key={tag} className="chip chip-on">
            {tag}
            <button
              type="button"
              className="chip-remove"
              aria-label={`Remove tag ${tag}`}
              onClick={() => onChange(tags.filter((item) => item !== tag))}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <input
        type="text"
        value={draft}
        placeholder="Type a tag and press Enter"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ',') {
            event.preventDefault();
            add(draft);
          }
        }}
        onBlur={() => draft && add(draft)}
      />
      {suggestions.length > 0 && (
        <div className="chips suggestions">
          {suggestions.slice(0, 16).map((tag) => (
            <button key={tag} type="button" className="chip" onClick={() => add(tag)}>
              + {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
