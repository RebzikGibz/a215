// background.js

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_DOMAIN_NOTE') {
    (async () => {
      const { domainNotes = {} } = await chrome.storage.local.get({ domainNotes: {} });
      sendResponse({ ok: true, note: domainNotes[message.payload.hostname] || '' });
    })();
    return true;
  }

  if (message.type === 'SAVE_DOMAIN_NOTE') {
    (async () => {
      const hostname = message.payload.hostname;
      const text = (message.payload.text || '').trim();
      const { domainNotes = {} } = await chrome.storage.local.get({ domainNotes: {} });

      if (!text) {
        delete domainNotes[hostname];
      } else {
        domainNotes[hostname] = { text, updatedAt: Date.now() };
      }

      await chrome.storage.local.set({ domainNotes });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (message.type === 'GET_ALL_NOTES') {
    (async () => {
      const { domainNotes = {} } = await chrome.storage.local.get({ domainNotes: {} });
      const list = Object.entries(domainNotes).map(([hostname, data]) => ({
        hostname,
        text: data.text || '',
        updatedAt: data.updatedAt || 0
      }));
      sendResponse({ ok: true, notes: list });
    })();
    return true;
  }
});