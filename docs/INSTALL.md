# Install MTG Card Notebook in Chrome

This guide shows how to install MTG Card Notebook from a ZIP file. You do not need to know how to code, and you do not need to install other tools. The procedure takes about 5 minutes.

The extension is not in the Chrome Web Store yet. For now, you install it with **Load unpacked**, which is the Chrome procedure for extensions that are in development ([Chrome documentation](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked)).

## Before you start

You need:

- Google Chrome 116 or later. To see your version, go to `chrome://settings/help`.
- The file `mtg-card-notebook-<version>-chrome.zip`.

## Install the extension

1. Make a folder that you will keep, for example `Documents/MTG Card Notebook`.
2. Extract the ZIP file into that folder. On a Mac, double-click the ZIP file. On Windows, right-click the ZIP file and choose **Extract All**. The folder must contain the file `manifest.json`, not another folder.
3. In Chrome, go to `chrome://extensions`.
4. At the top right, turn on **Developer mode**.
5. Click **Load unpacked**.
6. Select the folder from step 1, and click **Select**. The card **MTG Card Notebook** shows on the page.
7. Click the puzzle icon in the Chrome toolbar, then click the pin icon next to **MTG Card Notebook**. The notebook icon now shows in the toolbar.

Do not delete or move the folder. Chrome loads the extension from it each time Chrome starts.

## Use the extension

- **To open your library:** click the notebook icon in the toolbar. The library opens in the side panel.
- **To save a card from a web page:** select the card name with the mouse, right-click the selection, and choose **Save "…" to MTG Card Notebook**. The side panel opens and shows the card. Add tags and a note there.
- **To save a card that you saw in a video or an image:** open the side panel, click **Add**, and type the name. Pick the card from the list, then click **Save**.
- **To export a list to MTG Arena:** click **Lists**, open the list, and click **Copy for Arena**. In MTG Arena, go to **Decks**, and click **Import**.

## Back up your cards

Your cards are stored only in Chrome on this computer. If you remove the extension, Chrome deletes your cards.

1. In the side panel, click **Backup**.
2. Click **Export backup (JSON)**. Chrome downloads a file, for example `mtg-card-notebook-2026-12-08.json`.
3. Keep the file in a safe place, for example a cloud drive.

The side panel shows a reminder when your last backup is more than 14 days old. To restore a backup, click **Backup**, and select the file under **Import a backup**.

## Update to a new version

1. Export a backup (see the previous section).
2. Delete the old files in your extension folder, and extract the new ZIP file into the same folder.
3. Go to `chrome://extensions`, and click the reload icon on the **MTG Card Notebook** card.

Your cards stay in the library after an update. The extension has a fixed ID (`cppknibingdmfdioknemeimkkjeleomb`), so Chrome keeps its data even if you use a different folder.

## Troubleshooting

| Problem | Solution |
| --- | --- |
| **Load unpacked** is not on the page. | Turn on **Developer mode** at the top right of `chrome://extensions`. |
| Chrome shows "Manifest file is missing or unreadable". | You selected the wrong folder. Select the folder that contains `manifest.json`. |
| The right-click menu has no **Save** item. | Select some text first. The item shows only when text is selected. |
| The side panel says "No single card matches". | The selected text matches no card, or more than one card. Pick the card from the list that the **Add** tab shows. |
| A card shows no image. | Scryfall has no image for that card yet. Try again later. |
