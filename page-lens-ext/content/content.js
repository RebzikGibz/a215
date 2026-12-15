// content/content.js

const HOST_ID = 'page-lens-host';

const state = {
  widgetVisible: true,
  highlightHeadings: false,
  highlightNoAlt: false,
  stats: null
};

let shadowRoot = null;
let els = {};

/* ---------- Анализ страницы ---------- */

function collectPageStats() {
  const title = document.title || '';
  const hostname = location.hostname || '';

  // Клонируем body, убираем наш виджет, считаем слова
  let text = '';
  if (document.body) {
    if (document.getElementById(HOST_ID)) {
      const clone = document.body.cloneNode(true);
      const hostClone = clone.querySelector(`#${HOST_ID}`);
      if (hostClone) hostClone.remove();
      text = clone.innerText || clone.textContent || '';
    } else {
      text = document.body.innerText || document.body.textContent || '';
    }
  }

  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));

  const headingsCount = document.querySelectorAll('h1, h2, h3').length;

  const links = Array.from(document.querySelectorAll('a[href]'));
  const linksCount = links.length;
  let externalLinksCount = 0;
  for (const a of links) {
    try {
      const url = new URL(a.href, location.href);
      if (url.hostname && url.hostname !== hostname) {
        externalLinksCount++;
      }
    } catch {
      // ignore
    }
  }

  const imgs = Array.from(document.querySelectorAll('img'));
  const imagesWithoutAlt = imgs.filter((img) => {
    const alt = img.getAttribute('alt');
    return alt === null || alt.trim() === '';
  }).length;

  return {
    title,
    hostname,
    wordCount,
    readingTimeMin,
    headingsCount,
    linksCount,
    externalLinksCount,
    imagesWithoutAlt
  };
}

/* ---------- Подсветка элементов ---------- */

function applyHighlights() {
  // Заголовки
  document.querySelectorAll('h1, h2, h3').forEach((el) => {
    if (state.highlightHeadings) {
      el.style.outline = '2px solid #2563eb';
    } else {
      el.style.outline = '';
    }
  });

  // Картинки без alt
  document.querySelectorAll('img').forEach((img) => {
    const alt = img.getAttribute('alt');
    const noAlt = alt === null || alt.trim() === '';
    if (state.highlightNoAlt && noAlt) {
      img.style.outline = '3px solid #dc2626';
    } else if (img.dataset.plOutline) {
      img.style.outline = '';
    }
    if (noAlt) img.dataset.plOutline = '1';
  });
}

/* ---------- Виджет в Shadow DOM ---------- */

function buildWidget() {
  if (document.getElementById(HOST_ID)) return;

  const host = document.createElement('div');
  host.id = HOST_ID;
  document.body.appendChild(host);

  shadowRoot = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    :host {
      all: initial;
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 13px;
      color: #1f1f1f;
    }
    * { box-sizing: border-box; }
    .panel {
      width: 290px;
      background: #ffffff;
      border: 1px solid #1f1f1f;
      border-radius: 8px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
      padding: 12px;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;
    }
    .title {
      font-weight: 700;
      font-size: 14px;
    }
    button {
      cursor: pointer;
      font-family: inherit;
      font-size: 12px;
      padding: 4px 8px;
      border: 1px solid #ccc;
      border-radius: 6px;
      background: #fff;
      color: #1f1f1f;
    }
    button:hover { background: #f0f0f0; }
    .stats {
      font-size: 12px;
      line-height: 1.5;
      margin-bottom: 8px;
      white-space: pre-line;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 4px 0;
      font-size: 12px;
    }
    .row input { margin: 0; }
    .note-area {
      width: 100%;
      min-height: 60px;
      margin-top: 6px;
      padding: 6px;
      border: 1px solid #ccc;
      border-radius: 6px;
      font-family: inherit;
      font-size: 12px;
      resize: vertical;
    }
    .status {
      font-size: 11px;
      color: #2e7d32;
      margin-top: 4px;
      min-height: 14px;
    }
    .collapsed {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: #1f1f1f;
      color: #fff;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.25);
      cursor: pointer;
    }
    .hidden { display: none !important; }
  `;
  shadowRoot.appendChild(style);

  const panel = document.createElement('div');
  panel.className = 'panel';

  // Header
  const header = document.createElement('div');
  header.className = 'header';

  const titleEl = document.createElement('div');
  titleEl.className = 'title';
  titleEl.textContent = 'Page Lens';

  const collapseBtn = document.createElement('button');
  collapseBtn.textContent = 'Свернуть';

  header.appendChild(titleEl);
  header.appendChild(collapseBtn);

  // Stats
  const statsEl = document.createElement('div');
  statsEl.className = 'stats';

  const refreshBtn = document.createElement('button');
  refreshBtn.textContent = 'Обновить';

  // Highlights
  const rowH = document.createElement('label');
  rowH.className = 'row';
  const cbH = document.createElement('input');
  cbH.type = 'checkbox';
  rowH.appendChild(cbH);
  rowH.appendChild(document.createTextNode('Подсветить заголовки (H1-H3)'));

  const rowI = document.createElement('label');
  rowI.className = 'row';
  const cbI = document.createElement('input');
  cbI.type = 'checkbox';
  rowI.appendChild(cbI);
  rowI.appendChild(document.createTextNode('Показать img без alt'));

  // Note
  const noteLabel = document.createElement('div');
  noteLabel.className = 'row';
  noteLabel.style.marginTop = '8px';
  noteLabel.style.fontWeight = '600';

  const noteArea = document.createElement('textarea');
  noteArea.className = 'note-area';
  noteArea.placeholder = 'Ваша заметка...';

  const saveBtn = document.createElement('button');
  saveBtn.textContent = 'Сохранить';
  saveBtn.style.marginTop = '6px';

  const statusEl = document.createElement('div');
  statusEl.className = 'status';

  panel.append(
    header,
    statsEl,
    refreshBtn,
    rowH,
    rowI,
    noteLabel,
    noteArea,
    saveBtn,
    statusEl
  );
  shadowRoot.appendChild(panel);

  // Свёрнутая плашка
  const collapsed = document.createElement('div');
  collapsed.className = 'collapsed hidden';
  collapsed.textContent = 'Page Lens ▾';
  shadowRoot.appendChild(collapsed);

  els = {
    host,
    panel,
    collapsed,
    collapseBtn,
    statsEl,
    refreshBtn,
    cbH,
    cbI,
    noteLabel,
    noteArea,
    saveBtn,
    statusEl
  };

  // События
  collapseBtn.addEventListener('click', () => {
    panel.classList.add('hidden');
    collapsed.classList.remove('hidden');
  });

  collapsed.addEventListener('click', () => {
    panel.classList.remove('hidden');
    collapsed.classList.add('hidden');
  });

  refreshBtn.addEventListener('click', () => {
    state.stats = collectPageStats();
    renderStats();
    applyHighlights();
  });

  cbH.addEventListener('change', () => {
    state.highlightHeadings = cbH.checked;
    applyHighlights();
  });

  cbI.addEventListener('change', () => {
    state.highlightNoAlt = cbI.checked;
    applyHighlights();
  });

  saveBtn.addEventListener('click', async () => {
    const hostname = location.hostname;
    try {
      await chrome.runtime.sendMessage({
        type: 'SAVE_DOMAIN_NOTE',
        payload: { hostname, text: noteArea.value }
      });
      statusEl.textContent = 'Сохранено ✓';
      setTimeout(() => { statusEl.textContent = ''; }, 1500);
    } catch (e) {
      statusEl.textContent = 'Ошибка сохранения';
    }
  });

  // Загружаем заметку
  loadNote();
}

function renderStats() {
  if (!els.statsEl || !state.stats) return;
  const s = state.stats;
  els.statsEl.textContent =
    `Слов: ${s.wordCount}\n` +
    `Время чтения: ~${s.readingTimeMin} мин\n` +
    `Заголовков (H1-H3): ${s.headingsCount}\n` +
    `Ссылок: ${s.linksCount} (внешних: ${s.externalLinksCount})\n` +
    `Картинок без alt: ${s.imagesWithoutAlt}`;

  if (els.noteLabel) {
    els.noteLabel.textContent = `Заметка для ${s.hostname}`;
  }
}

async function loadNote() {
  const hostname = location.hostname;
  try {
    const res = await chrome.runtime.sendMessage({
      type: 'GET_DOMAIN_NOTE',
      payload: { hostname }
    });
    if (res?.ok && els.noteArea) {
      els.noteArea.value = res.note || '';
    }
  } catch {
    // ignore
  }
}

function setWidgetVisible(visible) {
  state.widgetVisible = visible;
  if (els.host) {
    els.host.style.display = visible ? '' : 'none';
  }
}

/* ---------- Сообщения от popup ---------- */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_STATS') {
    state.stats = collectPageStats();
    renderStats();
    sendResponse({
      ok: true,
      stats: state.stats,
      state: {
        widgetVisible: state.widgetVisible,
        highlightHeadings: state.highlightHeadings,
        highlightNoAlt: state.highlightNoAlt
      }
    });
  } else if (message.type === 'TOGGLE_WIDGET') {
    setWidgetVisible(!state.widgetVisible);
    sendResponse({ ok: true, widgetVisible: state.widgetVisible });
  } else if (message.type === 'SET_HIGHLIGHT') {
    const { kind, value } = message.payload;
    if (kind === 'headings') {
      state.highlightHeadings = !!value;
      if (els.cbH) els.cbH.checked = state.highlightHeadings;
    } else if (kind === 'noalt') {
      state.highlightNoAlt = !!value;
      if (els.cbI) els.cbI.checked = state.highlightNoAlt;
    }
    applyHighlights();
    sendResponse({ ok: true });
  } else if (message.type === 'SYNC_NOTE') {
    const { text } = message.payload;
    if (els.noteArea) els.noteArea.value = text || '';
    sendResponse({ ok: true });
  }
});

/* ---------- Старт ---------- */

function init() {
  state.stats = collectPageStats();
  buildWidget();
  renderStats();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}