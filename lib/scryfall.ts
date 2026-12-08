import type { CardSnapshot } from './types';

/**
 * Client for the Scryfall API (https://scryfall.com/docs/api).
 *
 * Scryfall asks clients to wait 50 to 100 ms between requests and to cache
 * data for at least 24 hours. All requests go through one queue that keeps
 * 100 ms between them. The cache is in `cache.ts`.
 */

export const API_BASE = 'https://api.scryfall.com';
export const MIN_REQUEST_GAP_MS = 100;

/** The subset of a Scryfall card object that the extension reads. */
export interface ScryfallCard {
  object: 'card';
  id: string;
  oracle_id?: string;
  name: string;
  mana_cost?: string;
  type_line?: string;
  oracle_text?: string;
  colors?: string[];
  color_identity: string[];
  cmc?: number;
  set: string;
  set_name: string;
  set_type: string;
  rarity: string;
  released_at: string;
  promo: boolean;
  digital: boolean;
  border_color: string;
  full_art?: boolean;
  frame_effects?: string[];
  promo_types?: string[];
  image_uris?: { small?: string; normal?: string };
  card_faces?: Array<{
    name: string;
    mana_cost?: string;
    type_line?: string;
    oracle_text?: string;
    colors?: string[];
    oracle_id?: string;
    image_uris?: { small?: string; normal?: string };
  }>;
  scryfall_uri: string;
  artist?: string;
}

export interface ScryfallList<T> {
  object: 'list';
  data: T[];
  has_more: boolean;
  total_cards?: number;
}

export interface ScryfallError {
  object: 'error';
  status: number;
  code: string;
  details: string;
  type?: string;
}

export class ScryfallApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ScryfallApiError';
  }
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
type Sleeper = (ms: number) => Promise<void>;

const realSleep: Sleeper = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs tasks one at a time, with at least `gapMs` between the start of
 * one task and the start of the next.
 */
export class RequestQueue {
  private tail: Promise<unknown> = Promise.resolve();
  private lastStart = -Infinity;

  constructor(
    private readonly gapMs: number = MIN_REQUEST_GAP_MS,
    private readonly now: () => number = () => Date.now(),
    private readonly sleep: Sleeper = realSleep,
  ) {}

  run<T>(task: () => Promise<T>): Promise<T> {
    const next = this.tail.then(async () => {
      const wait = this.lastStart + this.gapMs - this.now();
      if (wait > 0) await this.sleep(wait);
      this.lastStart = this.now();
      return task();
    });
    // Keep the chain alive when a task fails.
    this.tail = next.catch(() => undefined);
    return next;
  }
}

export class ScryfallClient {
  constructor(
    private readonly fetcher: Fetcher = (url, init) => fetch(url, init),
    private readonly queue: RequestQueue = new RequestQueue(),
  ) {}

  /** Sends a GET request. Returns null for HTTP 404. */
  async get<T>(path: string, params: Record<string, string> = {}): Promise<T | null> {
    const url = new URL(path, API_BASE);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const response = await this.queue.run(() =>
      this.fetcher(url.toString(), { headers: { Accept: 'application/json' } }),
    );
    if (response.status === 404) return null;
    const body = (await response.json()) as T | ScryfallError;
    if (!response.ok || (body as ScryfallError).object === 'error') {
      const error = body as ScryfallError;
      throw new ScryfallApiError(
        response.status,
        error.code ?? 'unknown',
        error.details ?? `Scryfall returned HTTP ${response.status}`,
      );
    }
    return body as T;
  }

  /** Name suggestions for a partial name (https://scryfall.com/docs/api/cards/autocomplete). */
  async autocomplete(query: string): Promise<string[]> {
    if (query.trim().length < 2) return [];
    const result = await this.get<{ data: string[] }>('/cards/autocomplete', { q: query.trim() });
    return result?.data ?? [];
  }

  /**
   * Finds one card by a name that can be misspelled
   * (https://scryfall.com/docs/api/cards/named). Returns null when no card
   * matches or when the name matches more than one card.
   */
  async namedFuzzy(name: string): Promise<ScryfallCard | null> {
    const cleaned = cleanCardName(name);
    if (!cleaned) return null;
    try {
      return await this.get<ScryfallCard>('/cards/named', { fuzzy: cleaned });
    } catch (error) {
      // "ambiguous" means the name matches more than one card.
      if (error instanceof ScryfallApiError && error.code === 'ambiguous') return null;
      throw error;
    }
  }

  /** Searches cards (https://scryfall.com/docs/api/cards/search). Returns the first page. */
  async search(query: string, extra: Record<string, string> = {}): Promise<ScryfallCard[]> {
    const result = await this.get<ScryfallList<ScryfallCard>>('/cards/search', { q: query, ...extra });
    return result?.data ?? [];
  }

  /** All printings of a card, newest first. */
  async printings(oracleId: string): Promise<ScryfallCard[]> {
    return this.search(`oracleid:${oracleId}`, {
      unique: 'prints',
      order: 'released',
      dir: 'desc',
    });
  }

  /** The newest regular printing of a card, or `fallback` when there is none. */
  async newestRegularPrinting(oracleId: string, fallback?: ScryfallCard): Promise<ScryfallCard | null> {
    const prints = await this.printings(oracleId);
    return pickNewestRegularPrinting(prints) ?? fallback ?? null;
  }
}

/** Set types that count as a "normal set" for the newest printing. */
export const REGULAR_SET_TYPES = new Set([
  'core',
  'expansion',
  'masters',
  'draft_innovation',
  'commander',
  'starter',
]);

const SPECIAL_FRAME_EFFECTS = new Set(['showcase', 'extendedart', 'inverted', 'etched']);

/** True when a printing is a regular printing from a normal set. */
export function isRegularPrinting(card: ScryfallCard): boolean {
  if (!REGULAR_SET_TYPES.has(card.set_type)) return false;
  if (card.promo || card.digital) return false;
  if (card.border_color === 'borderless') return false;
  if (card.full_art) return false;
  if ((card.frame_effects ?? []).some((effect) => SPECIAL_FRAME_EFFECTS.has(effect))) return false;
  return true;
}

/**
 * Picks the newest regular printing. When the card has no regular printing
 * (for example a card printed only in Secret Lair), picks the newest one.
 */
export function pickNewestRegularPrinting(prints: ScryfallCard[]): ScryfallCard | null {
  if (prints.length === 0) return null;
  const sorted = [...prints].sort((a, b) => b.released_at.localeCompare(a.released_at));
  return sorted.find(isRegularPrinting) ?? sorted[0] ?? null;
}

/** Removes the `[[ ]]` brackets, quotes, and extra spaces around a selected name. */
export function cleanCardName(raw: string): string {
  return raw
    .replace(/\[\[|\]\]/g, '')
    .replace(/^[\s"'“”‘’]+|[\s"'“”‘’.,:;!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150);
}

/** Converts a Scryfall card into the snapshot that the extension stores. */
export function toSnapshot(card: ScryfallCard): CardSnapshot {
  const faces = card.card_faces ?? [];
  const firstFace = faces[0];
  const image = card.image_uris ?? firstFace?.image_uris ?? {};
  const joinFaces = (pick: (face: (typeof faces)[number]) => string | undefined, separator = ' // ') =>
    faces
      .map(pick)
      .filter((value): value is string => Boolean(value))
      .join(separator);
  const colors = card.colors ?? Array.from(new Set(faces.flatMap((face) => face.colors ?? [])));
  return {
    scryfallId: card.id,
    oracleId: card.oracle_id ?? firstFace?.oracle_id ?? card.id,
    name: card.name,
    manaCost: card.mana_cost ?? joinFaces((face) => face.mana_cost),
    typeLine: card.type_line ?? joinFaces((face) => face.type_line),
    oracleText: card.oracle_text ?? joinFaces((face) => face.oracle_text, '\n//\n'),
    colors,
    colorIdentity: card.color_identity ?? [],
    cmc: card.cmc ?? 0,
    set: card.set,
    setName: card.set_name,
    rarity: card.rarity,
    imageNormal: image.normal ?? '',
    imageSmall: image.small ?? '',
    scryfallUri: card.scryfall_uri,
    artist: card.artist ?? '',
  };
}

export const scryfall = new ScryfallClient();
