import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'MTG Card Notebook',
    description:
      'Save Magic: The Gathering cards you find on the web, with tags, notes, and lists.',
    permissions: ['contextMenus', 'sidePanel', 'activeTab', 'storage', 'unlimitedStorage'],
    host_permissions: ['https://api.scryfall.com/*'],
    // A fixed public key keeps the same extension ID when the extension is
    // loaded from a different folder, so the saved library is not lost.
    // Extension ID: cppknibingdmfdioknemeimkkjeleomb.
    // Remove this key before an upload to the Chrome Web Store.
    key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEApwet99WsUT2Gy8L4rUOObF93i9GVaUqD7al/0FpSgQGQwvgKMSsNf9rZQA5TLeQ7uEsneJRh9DYQ9CtjdKOMd2o8kawRSTMkxFbEgylCluls52IMLnNR+U0MDcauVq7TAaWxM5YrWF2KChHuH83mB15Nqx1Qv7hl92Evodyf7i1IYBbx9uP6PneP19TG1r2sqGI/fuGMaGpcoZEILTBnoqnvlw+/u6jTf0Cx4RtZpNEKSkJyv3wDloXpIKyK69IVbb9HZvXZmHvXyhds3zZOb+IIDketI03BlxU26qgn3GSL7tnzkcOh7WhwyDYws/q0BEFAyxh9CCqWKVh0RmUxkQIDAQAB',
    action: {
      default_title: 'Open MTG Card Notebook',
    },
  },
});
