import { db } from '@/lib/db';
import { LAST_SAVE_KEY, type LastSave } from '@/lib/events';
import { saveByName } from '@/lib/library';
import { cleanCardName, scryfall } from '@/lib/scryfall';
import { purgeExpired } from '@/lib/cache';

const MENU_ID = 'save-card';

async function report(save: LastSave): Promise<void> {
  await browser.storage.session.set({ [LAST_SAVE_KEY]: save });
}

async function flashBadge(text: string, color: string): Promise<void> {
  await browser.action.setBadgeBackgroundColor({ color });
  await browser.action.setBadgeText({ text });
  setTimeout(() => void browser.action.setBadgeText({ text: '' }), 3000);
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus.create({
      id: MENU_ID,
      title: 'Save "%s" to MTG Card Notebook',
      contexts: ['selection'],
    });
    void browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  });

  browser.runtime.onStartup.addListener(() => {
    void purgeExpired(db);
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID) return;
    const query = cleanCardName(info.selectionText ?? '');
    // Open the side panel first: Chrome allows this only in direct response to the click.
    if (tab?.id !== undefined) void browser.sidePanel.open({ tabId: tab.id }).catch(() => undefined);
    if (!query) return;
    const source = { url: info.pageUrl ?? tab?.url ?? '', title: tab?.title ?? '' };
    void (async () => {
      await report({ status: 'saving', query, at: Date.now() });
      try {
        const result = await saveByName(db, scryfall, query, source);
        if (result.status === 'not-found') {
          await report({ status: 'not-found', query, at: Date.now() });
          await flashBadge('?', '#b45309');
        } else {
          await report({ status: result.status, cardId: result.card.id, name: result.card.name, at: Date.now() });
          await flashBadge('✓', '#15803d');
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await report({ status: 'error', query, message, at: Date.now() });
        await flashBadge('!', '#b91c1c');
      }
    })();
  });
});
