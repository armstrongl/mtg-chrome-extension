# MTG Card Notebook

MTG Card Notebook is a Chrome extension that saves Magic: The Gathering cards that you find on the web. You can add tags, notes, and lists to the cards that you save, and export your lists to MTG Arena.

To install the extension without building it, follow [docs/INSTALL.md](docs/INSTALL.md).

## Features

- **Save from any page:** select a card name, right-click, and choose **Save to MTG Card Notebook**.
- **Search and save:** type a name in the side panel, for cards that you see in videos or images.
- **Tags and notes:** pick from starter tags (for example `commander`, `ramp`, `to buy`) or type your own.
- **Lists:** put cards in named lists. Copy a list in the format that MTG Arena imports.
- **Filters:** search names, rules text, notes, and tags. Filter by color identity, card type, tag, and list.
- **Newest printing:** each card shows its newest regular printing. Promos, Secret Lair, and special frames are skipped.
- **Backup:** export and import a JSON file. The side panel reminds you when your last backup is more than 14 days old.

All data stays on your computer in IndexedDB. Chrome deletes it when you uninstall the extension, so export a backup often.

## Development

You need [Node.js](https://nodejs.org/) 22 or later.

```sh
npm install
npm run dev      # Opens Chrome with the extension loaded and reloads on changes
npm test         # Unit tests (Vitest)
npm run compile  # Type check
npm run zip      # Builds .output/mtg-card-notebook-<version>-chrome.zip
```

The project uses [WXT](https://wxt.dev/), TypeScript, React, and [Dexie.js](https://dexie.org/).

| Folder | Content |
| --- | --- |
| `entrypoints/background.ts` | The right-click menu and the save from a web page. |
| `entrypoints/sidepanel/` | The side panel page. |
| `components/` | The side panel screens (React). |
| `lib/` | Scryfall client, database, library actions, filters, and backup. Has no user interface code. |
| `tests/` | Unit tests. |

### Scryfall rules

Card data comes from the [Scryfall API](https://scryfall.com/docs/api). The client in `lib/scryfall.ts` keeps 100 ms between requests, and `lib/cache.ts` keeps responses for 24 hours, as Scryfall asks. Do not crop or change card images.

## Legal

MTG Card Notebook is unofficial Fan Content permitted under the [Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
