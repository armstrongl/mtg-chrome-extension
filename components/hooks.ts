import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { LAST_SAVE_KEY, type LastSave } from '@/lib/events';
import type { CardList, SavedCard } from '@/lib/types';

export function useCards(): SavedCard[] | undefined {
  return useLiveQuery(() => db.cards.toArray(), []);
}

export function useLists(): CardList[] | undefined {
  return useLiveQuery(() => db.lists.orderBy('name').toArray(), []);
}

export function useCard(id: string | null): SavedCard | undefined | null {
  return useLiveQuery(async () => (id ? ((await db.cards.get(id)) ?? null) : null), [id]);
}

/** The latest save from the right-click menu. */
export function useLastSave(): LastSave | null {
  const [save, setSave] = useState<LastSave | null>(null);
  useEffect(() => {
    let active = true;
    void browser.storage.session.get(LAST_SAVE_KEY).then((items) => {
      const value = items[LAST_SAVE_KEY] as LastSave | undefined;
      // Only show a save from the last minute when the panel opens.
      if (active && value && Date.now() - value.at < 60_000) setSave(value);
    });
    const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area === 'session' && changes[LAST_SAVE_KEY]?.newValue) {
        setSave(changes[LAST_SAVE_KEY].newValue as LastSave);
      }
    };
    browser.storage.onChanged.addListener(listener);
    return () => {
      active = false;
      browser.storage.onChanged.removeListener(listener);
    };
  }, []);
  return save;
}

/** Returns `value` after it has not changed for `delayMs`. */
export function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/** Downloads text as a file. */
export function downloadText(fileName: string, text: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
