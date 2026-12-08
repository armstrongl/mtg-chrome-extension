import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { lastExportAt, needsBackupReminder } from '@/lib/backup';
import { EMPTY_FILTER, type CardFilter } from '@/lib/filters';
import { refreshStaleCards } from '@/lib/library';
import { scryfall } from '@/lib/scryfall';
import AddView from './AddView';
import BackupView from './BackupView';
import CardDetail from './CardDetail';
import LibraryView from './LibraryView';
import ListsView from './ListsView';
import { useCard, useCards, useLastSave, useLists } from './hooks';

type Tab = 'library' | 'lists' | 'add' | 'backup';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'library', label: 'Library' },
  { id: 'lists', label: 'Lists' },
  { id: 'add', label: 'Add' },
  { id: 'backup', label: 'Backup' },
];

export default function App() {
  const cards = useCards();
  const lists = useLists();
  const lastSave = useLastSave();
  const lastExport = useLiveQuery(() => lastExportAt(db), []);
  const [tab, setTab] = useState<Tab>('library');
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [filter, setFilter] = useState<CardFilter>(EMPTY_FILTER);
  const [addQuery, setAddQuery] = useState({ text: '', at: 0 });
  const openCard = useCard(openCardId);

  const usedTags = useMemo(
    () => Array.from(new Set((cards ?? []).flatMap((card) => card.tags))).sort((a, b) => a.localeCompare(b)),
    [cards],
  );

  // Get the newest printing for cards that were not refreshed this week.
  useEffect(() => {
    void refreshStaleCards(db, scryfall).catch(() => undefined);
  }, []);

  // React to a save from the right-click menu.
  useEffect(() => {
    if (!lastSave) return;
    if (lastSave.status === 'saved' || lastSave.status === 'already-saved') {
      setOpenCardId(lastSave.cardId);
      setTab('library');
    } else if (lastSave.status === 'not-found') {
      setAddQuery({ text: lastSave.query, at: lastSave.at });
      setOpenCardId(null);
      setTab('add');
    }
  }, [lastSave]);

  if (!cards || !lists) return <p className="muted">Loading…</p>;

  const showReminder = needsBackupReminder(lastExport ?? null, cards.length) && tab !== 'backup';

  return (
    <div className="app">
      <header>
        <h1>MTG Card Notebook</h1>
        <nav className="tabs" aria-label="Sections">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id && !openCardId ? 'tab tab-on' : 'tab'}
              aria-current={tab === item.id && !openCardId ? 'page' : undefined}
              onClick={() => {
                setTab(item.id);
                setOpenCardId(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {lastSave && <SaveBanner save={lastSave} />}

      {showReminder && (
        <p className="banner warning">
          {lastExport ? 'Your last backup is more than 14 days old.' : 'You have not exported a backup yet.'}{' '}
          <button type="button" className="link-button" onClick={() => setTab('backup')}>
            Export a backup
          </button>
        </p>
      )}

      <main>
        {openCardId && openCard ? (
          <CardDetail card={openCard} lists={lists} usedTags={usedTags} onBack={() => setOpenCardId(null)} />
        ) : tab === 'library' ? (
          <LibraryView
            cards={cards}
            lists={lists}
            usedTags={usedTags}
            filter={filter}
            onFilterChange={setFilter}
            onOpenCard={setOpenCardId}
          />
        ) : tab === 'lists' ? (
          <ListsView lists={lists} cards={cards} onOpenCard={setOpenCardId} />
        ) : tab === 'add' ? (
          <AddView key={addQuery.at} initialQuery={addQuery.text} lists={lists} usedTags={usedTags} onSaved={setOpenCardId} />
        ) : (
          <BackupView />
        )}
      </main>

      <footer className="muted small">
        Card data and images from <a href="https://scryfall.com" target="_blank" rel="noreferrer">Scryfall</a>.
        MTG Card Notebook is unofficial Fan Content permitted under the{' '}
        <a href="https://company.wizards.com/en/legal/fancontentpolicy" target="_blank" rel="noreferrer">
          Fan Content Policy
        </a>
        . Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast.
        ©Wizards of the Coast LLC.
      </footer>
    </div>
  );
}

function SaveBanner({ save }: { save: NonNullable<ReturnType<typeof useLastSave>> }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => setHidden(false), [save.at]);
  useEffect(() => {
    if (save.status === 'saving') return;
    const timer = setTimeout(() => setHidden(true), 6000);
    return () => clearTimeout(timer);
  }, [save]);
  if (hidden) return null;
  switch (save.status) {
    case 'saving':
      return <p className="banner">Saving "{save.query}"…</p>;
    case 'saved':
      return <p className="banner success">Saved {save.name}. Add tags or a note below.</p>;
    case 'already-saved':
      return <p className="banner">{save.name} is already in your library.</p>;
    case 'not-found':
      return (
        <p className="banner warning">
          No single card matches "{save.query}". Pick the card from the list below.
        </p>
      );
    case 'error':
      return <p className="banner error">Could not save "{save.query}": {save.message}</p>;
  }
}
