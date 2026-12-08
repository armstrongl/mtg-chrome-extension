import { describe, expect, it, vi } from 'vitest';
import {
  RequestQueue,
  ScryfallApiError,
  ScryfallClient,
  cleanCardName,
  isRegularPrinting,
  pickNewestRegularPrinting,
  toSnapshot,
} from '@/lib/scryfall';
import { jsonResponse, makeScryfallCard } from './fixtures';

const noWaitQueue = () => new RequestQueue(0, () => 0, async () => undefined);

describe('RequestQueue', () => {
  it('waits at least the gap between the starts of two requests', async () => {
    let clock = 0;
    const waits: number[] = [];
    const queue = new RequestQueue(100, () => clock, async (ms) => {
      waits.push(ms);
      clock += ms;
    });
    const starts: number[] = [];
    await Promise.all([1, 2, 3].map(() => queue.run(async () => starts.push(clock))));
    expect(starts).toEqual([0, 100, 200]);
    expect(waits).toEqual([100, 100]);
  });

  it('continues after a task fails', async () => {
    const queue = noWaitQueue();
    await expect(queue.run(async () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(queue.run(async () => 'ok')).resolves.toBe('ok');
  });
});

describe('cleanCardName', () => {
  it('removes brackets, quotes, and punctuation at the ends', () => {
    expect(cleanCardName('[[Lightning Bolt]]')).toBe('Lightning Bolt');
    expect(cleanCardName('  “Sol Ring”,  ')).toBe('Sol Ring');
    expect(cleanCardName('Opt.')).toBe('Opt');
    expect(cleanCardName('Jace,\n the   Mind Sculptor')).toBe('Jace, the Mind Sculptor');
  });
});

describe('isRegularPrinting and pickNewestRegularPrinting', () => {
  it('skips promos, Secret Lair, digital, borderless, and showcase printings', () => {
    const regular = makeScryfallCard({ released_at: '2020-01-01' });
    const prints = [
      makeScryfallCard({ released_at: '2025-01-01', set_type: 'box', set: 'sld' }),
      makeScryfallCard({ released_at: '2024-06-01', promo: true }),
      makeScryfallCard({ released_at: '2024-05-01', border_color: 'borderless' }),
      makeScryfallCard({ released_at: '2024-04-01', frame_effects: ['showcase'] }),
      makeScryfallCard({ released_at: '2024-03-01', digital: true }),
      regular,
    ];
    expect(prints.filter(isRegularPrinting)).toEqual([regular]);
    expect(pickNewestRegularPrinting(prints)).toBe(regular);
  });

  it('picks the newest printing when no printing is regular', () => {
    const older = makeScryfallCard({ released_at: '2021-01-01', set_type: 'box' });
    const newer = makeScryfallCard({ released_at: '2023-01-01', set_type: 'box' });
    expect(pickNewestRegularPrinting([older, newer])).toBe(newer);
    expect(pickNewestRegularPrinting([])).toBeNull();
  });
});

describe('toSnapshot', () => {
  it('reads a normal card', () => {
    const snapshot = toSnapshot(makeScryfallCard());
    expect(snapshot).toMatchObject({
      oracleId: 'oracle-bolt',
      name: 'Lightning Bolt',
      manaCost: '{R}',
      colorIdentity: ['R'],
      imageNormal: 'https://cards.scryfall.io/normal/bolt.jpg',
    });
  });

  it('reads a double-faced card from its faces', () => {
    const card = makeScryfallCard({
      name: 'Delver of Secrets // Insectile Aberration',
      oracle_id: undefined,
      mana_cost: undefined,
      type_line: undefined,
      oracle_text: undefined,
      colors: undefined,
      image_uris: undefined,
      card_faces: [
        {
          name: 'Delver of Secrets',
          mana_cost: '{U}',
          type_line: 'Creature — Human Wizard',
          oracle_text: 'Front text',
          colors: ['U'],
          oracle_id: 'oracle-delver',
          image_uris: { normal: 'front.jpg', small: 'front-small.jpg' },
        },
        { name: 'Insectile Aberration', type_line: 'Creature — Human Insect', oracle_text: 'Flying', colors: ['U'] },
      ],
    });
    const snapshot = toSnapshot(card);
    expect(snapshot.oracleId).toBe('oracle-delver');
    expect(snapshot.manaCost).toBe('{U}');
    expect(snapshot.oracleText).toBe('Front text\n//\nFlying');
    expect(snapshot.colors).toEqual(['U']);
    expect(snapshot.imageNormal).toBe('front.jpg');
  });
});

describe('ScryfallClient', () => {
  it('sends the query and reads the result', async () => {
    const fetcher = vi.fn(async () => jsonResponse({ object: 'catalog', data: ['Lightning Bolt', 'Lightning Helix'] }));
    const client = new ScryfallClient(fetcher, noWaitQueue());
    await expect(client.autocomplete('light')).resolves.toEqual(['Lightning Bolt', 'Lightning Helix']);
    expect(fetcher).toHaveBeenCalledWith(
      'https://api.scryfall.com/cards/autocomplete?q=light',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
  });

  it('does not call the API for less than 2 letters', async () => {
    const fetcher = vi.fn();
    const client = new ScryfallClient(fetcher, noWaitQueue());
    await expect(client.autocomplete('l')).resolves.toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('returns null when a name is not found or is ambiguous', async () => {
    const notFound = new ScryfallClient(
      async () => jsonResponse({ object: 'error', status: 404, code: 'not_found', details: 'No card' }, 404),
      noWaitQueue(),
    );
    await expect(notFound.namedFuzzy('Nonsense')).resolves.toBeNull();
    const ambiguous = new ScryfallClient(
      async () => jsonResponse({ object: 'error', status: 404, code: 'ambiguous', details: 'Too many' }, 404),
      noWaitQueue(),
    );
    await expect(ambiguous.namedFuzzy('Jace')).resolves.toBeNull();
  });

  it('throws for other errors', async () => {
    const client = new ScryfallClient(
      async () => jsonResponse({ object: 'error', status: 429, code: 'rate_limited', details: 'Slow down' }, 429),
      noWaitQueue(),
    );
    await expect(client.namedFuzzy('Opt')).rejects.toBeInstanceOf(ScryfallApiError);
  });

  it('asks for all printings by Oracle ID, newest first', async () => {
    const fetcher = vi.fn(async (_url: string) => jsonResponse({ object: 'list', has_more: false, data: [makeScryfallCard()] }));
    const client = new ScryfallClient(fetcher, noWaitQueue());
    await client.newestRegularPrinting('oracle-bolt');
    const url = new URL(fetcher.mock.calls[0]![0]);
    expect(url.pathname).toBe('/cards/search');
    expect(url.searchParams.get('q')).toBe('oracleid:oracle-bolt');
    expect(url.searchParams.get('unique')).toBe('prints');
    expect(url.searchParams.get('order')).toBe('released');
    expect(url.searchParams.get('dir')).toBe('desc');
  });
});
