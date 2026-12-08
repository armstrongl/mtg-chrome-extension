import type { ScryfallCard } from '@/lib/scryfall';

let counter = 0;

export function makeScryfallCard(overrides: Partial<ScryfallCard> = {}): ScryfallCard {
  counter += 1;
  return {
    object: 'card',
    id: `print-${counter}`,
    oracle_id: 'oracle-bolt',
    name: 'Lightning Bolt',
    mana_cost: '{R}',
    type_line: 'Instant',
    oracle_text: 'Lightning Bolt deals 3 damage to any target.',
    colors: ['R'],
    color_identity: ['R'],
    cmc: 1,
    set: 'm11',
    set_name: 'Magic 2011',
    set_type: 'core',
    rarity: 'common',
    released_at: '2010-07-16',
    promo: false,
    digital: false,
    border_color: 'black',
    full_art: false,
    frame_effects: [],
    image_uris: { small: 'https://cards.scryfall.io/small/bolt.jpg', normal: 'https://cards.scryfall.io/normal/bolt.jpg' },
    scryfall_uri: 'https://scryfall.com/card/m11/149/lightning-bolt',
    artist: 'Christopher Moeller',
    ...overrides,
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
