/**
 * The background worker tells the side panel about a save through
 * `storage.session`. The side panel listens for changes to this key.
 */
export const LAST_SAVE_KEY = 'lastSave';

export type LastSave =
  | { status: 'saving'; query: string; at: number }
  | { status: 'saved' | 'already-saved'; cardId: string; name: string; at: number }
  | { status: 'not-found'; query: string; at: number }
  | { status: 'error'; query: string; message: string; at: number };
