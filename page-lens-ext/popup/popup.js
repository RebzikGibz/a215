// popup/popup.js

const statusEl = document.getElementById('status');
const statsEl = document.getElementById('stats');
const controlsEl = document.getElementById('controls');

const statWords = document.getElementById('stat-words');
const statTime = document.getElementById('stat-time');
const statHeadings = document.getElementById('stat-headings');
const statLinks = document.getElementById('stat-links');
const statExternal = document.getElementById('stat-external');
const statNoAlt = document.getElementById('stat-noalt');

const toggleWidgetBtn = document.getElementById('toggle-widget');
const cbHeadings = document.getElementById('cb-headings');
const cbNoAlt = document.getElementById('cb-noalt');

const notesListEl = document.getElementById('notes-list');

let activeTabId = null;
let widgetVisible = true;

function showStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.remove('hidden', 'error');
  if (isError) statusEl.classList.add('error');
  else statusEl.classList.remove('error');
}

function hideStatus() {
  statusEl.classList.add('hidden');
  statusEl.textContent = '';
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendToActiveTab(message) {
  if (!activeTabId) throw new Error('Нет активной вкладки');
  return await chrome.tabs.sendMessage(activeTabId, message);
}

function renderStats(stats) {
  statWords.textContent = String(stats.wordCount);
  statTime.textContent = `~${stats.readingTimeMin} мин`;
  statHeadings.textContent = String(stats.headingsCount);
  statLinks.textContent = String(stats.linksCount);
  statExternal.textContent = String(stats.externalLinksCount);
  statNoAlt.textContent = String(stats.imagesWithoutAlt);
}

async function initActiveTab() {
  const tab = await getActiveTab();
  activeTabId = tab?.id ?? null;

  try {
    const res = await sendToActiveTab({ type: 'GET_STATS' });
    if (!res?.ok) throw new Error('no stats');

    hideStatus();
    statsEl.classList.remove('hidden');
    controlsEl.classList.remove('hidden');

    renderStats(res.stats);

    widgetVisible = res.state.widgetVisible;
    toggleWidgetBtn.textContent = widgetVisible
      ? 'Скрыть виджет на странице'
      : 'Показать виджет на странице';

    cbHeadings.checked = !!res.state.highlightHeadings;
    cbNoAlt.checked = !!res.state.highlightNoAlt;
  } catch {
    statsEl.classList.add('hidden');
    controlsEl.classList.add('hidden');
    showStatus('На этой странице инспектор недоступен', true);
  }
}

toggleWidgetBtn.addEventListener('click', async () => {
  try {
    const res = await sendToActiveTab({ type: 'TOGGLE_WIDGET' });
    widgetVisible = !!res.widgetVisible;
    toggleWidgetBtn.textContent = widgetVisible
      ? 'Скрыть виджет на странице'
      : 'Показать виджет на странице';
  } catch {
    showStatus('На этой странице инспектор недоступен', true);
  }
});

cbHeadings.addEventListener('change', async () => {
  try {
    await sendToActiveTab({
      type: 'SET_HIGHLIGHT',
      payload: { kind: 'headings', value: cbHeadings.checked }
    });
  } catch {
    // ignore
  }
});

cbNoAlt.addEventListener('change', async () => {
  try {
    await sendToActiveTab({
      type: 'SET_HIGHLIGHT',
      payload: { kind: 'noalt', value: cbNoAlt.checked }
    });
  } catch {
    // ignore
  }
});

/* ---------- Заметки по доменам ---------- */

async function loadNotes() {
  notesListEl.textContent = '';
  try {
    const res = await chrome.runtime.sendMessage({ type: 'GET_ALL_NOTES' });
    const notes = res?.notes || [];
    if (notes.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Заметок пока нет';
      notesListEl.appendChild(empty);
      return;
    }

    for (const note of notes) {
      const item = document.createElement('div');
      item.className = 'note-item';

      const domain = document.createElement('div');
      domain.className = 'note-domain';
      domain.textContent = note.hostname;
      domain.title = 'Открыть домен в новой вкладке';
      domain.addEventListener('click', () => {
        chrome.tabs.create({ url: `https://${note.hostname}` });
      });

      const text = document.createElement('div');
      text.className = 'note-text';
      text.textContent = note.text;

      const actions = document.createElement('div');
      actions.className = 'note-actions';

      const del = document.createElement('button');
      del.className = 'note-delete';
      del.textContent = 'Удалить';
      del.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({
          type: 'SAVE_DOMAIN_NOTE',
          payload: { hostname: note.hostname, text: '' }
        });

        // Если удалили заметку текущего домена — синхронизируем виджет
        try {
          const tab = await getActiveTab();
          if (tab?.url) {
            const host = new URL(tab.url).hostname;
            if (host === note.hostname) {
              await sendToActiveTab({
                type: 'SYNC_NOTE',
                payload: { text: '' }
              });
            }
          }
        } catch {
          // ignore
        }

        await loadNotes();
      });

      actions.appendChild(del);
      item.append(domain, text, actions);
      notesListEl.appendChild(item);
    }
  } catch {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'Не удалось загрузить заметки';
    notesListEl.appendChild(empty);
  }
}

/* ---------- Старт ---------- */

initActiveTab();
loadNotes();