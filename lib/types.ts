/** The fields of a Scryfall card that the extension keeps. */
export interface CardSnapshot {
  scryfallId: string;
  oracleId: string;
  name: string;
  manaCost: string;
  typeLine: string;
  oracleText: string;
  colors: string[];
  colorIdentity: string[];
  cmc: number;
  set: string;
  setName: string;
  rarity: string;
  /** URL of the full card image (normal size). Empty when Scryfall has no image. */
  imageNormal: string;
  /** URL of the small card image, for lists. */
  imageSmall: string;
  /** URL of the card page on Scryfall. */
  scryfallUri: string;
  artist: string;
}

/** A card that the user saved. */
export interface SavedCard {
  id: string;
  oracleId: string;
  name: string;
  card: CardSnapshot;
  tags: string[];
  note: string;
  sourceUrl: string;
  sourceTitle: string;
  savedAt: string;
  updatedAt: string;
  /** When the extension last got fresh card data from Scryfall. */
  cardRefreshedAt: string;
}

/** A named list of saved cards. */
export interface CardList {
  id: string;
  name: string;
  description: string;
  cardIds: string[];
  createdAt: string;
  updatedAt: string;
}

/** Where a save came from. */
export interface SaveSource {
  url: string;
  title: string;
}
