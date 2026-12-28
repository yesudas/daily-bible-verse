// Header, menu, routes and the Read, Today's Verse, Daily Verses, Help and About screens.

import * as store from './store.js';
import {
  catalog, loadCatalog, loadInfo, loadBook, bibleOf, languageOf, visibleLanguages, visibleVersions, defaultVersion,
  currentVersion, chapterBlocks, passage, shareBody, reference, titleFor, todaysVerse,
} from './data.js';
import { byId, esc, icon, button, say, sheet, closeSheet, copyText, shareText, downloadBlob } from './ui.js';
import { showPicture } from './picture.js';
import { renderSettings } from './settings.js';
import { showListen, stopSpeaking } from './listen.js';
import { HELP } from './help.js';

const view = byId('view');
const bar = byId('bar');
const selbar = byId('selbar');

const place = (() => {
  const [b, c] = (store.get('place') || '43/3').split('/').map(Number);
  return { book: b || 43, chapter: c || 3 };
})();
const selected = new Set();
let screen = '';
let installPrompt = null;
let renderTurn = 0;

/* ---- header and drawer ---- */

const MENU = [
  ['#/read', 'Read the Bible'], ['#/today', "Today's Verse"], ['#/daily', 'Daily Verses'], ['#/settings', 'Settings'],
];

function buildBar() {
  bar.innerHTML = '<div class="row">' +
    `<button class="btn" type="button" data-act="drawer" aria-label="Menu">${icon('menu')}</button>` +
    '<a class="title" href="#/read">Daily Bible Verse</a>' +
    `<a class="btn" href="#/today" aria-label="Today's Verse" title="Today's Verse">${icon('sun')}</a>` +
    `<a class="btn" href="#/daily" aria-label="Daily Verses" title="Daily Verses">${icon('list')}</a>` +
    '<button class="btn" type="button" data-act="aa" aria-label="Text size and theme"><b>Aa</b></button></div>';
  bar.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'drawer') showDrawer();
    else if (act === 'aa') showDisplay();
  };
}

function showDrawer() {
  const box = document.createElement('div');
  box.id = 'drawer';
  box.innerHTML = '<div class="dback" data-act="close"></div><nav class="dpanel">' +
    `<div class="dhead"><strong>Daily Bible Verse</strong><button class="btn" type="button" data-act="close" aria-label="Close">${icon('close')}</button></div>` +
    MENU.map(([href, label]) => `<a class="mi" href="${href}">${esc(label)}</a>`).join('') +
    '<button class="mi" type="button" data-act="listen">Listen to this chapter</button>' +
    '<button class="mi" type="button" data-act="offline">Download for offline use</button>' +
    (matchMedia('(display-mode: standalone)').matches ? '' : '<button class="mi" type="button" data-act="install">Install this app</button>') +
    '<a class="mi" href="#/help">Help / உதவி</a><a class="mi" href="#/about">About these Bibles</a>' +
    '<a class="mi" href="https://www.wordofgodteam.com/" target="_blank" rel="noopener">About Us</a></nav>';
  box.onclick = (e) => {
    const node = e.target.closest('[data-act], a');
    if (!node) return;
    box.remove();
    const act = node.dataset.act;
    if (act === 'listen') listen();
    else if (act === 'offline') downloadOffline();
    else if (act === 'install') install();
  };
  document.body.appendChild(box);
}

const STEPS = [80, 90, 100, 115, 130, 150, 175, 200];

function showDisplay() {
  const themes = ['auto', 'light', 'dark', 'sepia'];
  const theme = document.documentElement.dataset.theme;
  sheet('Text size and theme',
    `<div class="opts">${button('smaller', 'A−')}${button('normal', 'Reset')}${button('larger', 'A+')}</div>` +
    `<div class="opts">${themes.map((t) => `<button class="btn${t === theme ? ' on' : ''}" type="button" data-act="theme" data-t="${t}">${t[0].toUpperCase()}${t.slice(1)}</button>`).join('')}</div>`,
    (act, node) => {
      if (act === 'theme') {
        document.documentElement.dataset.theme = node.dataset.t;
        store.set('theme', node.dataset.t);
        showDisplay();
        return;
      }
      const now = parseInt(store.get('fs'), 10) || 100;
      let i = STEPS.indexOf(now);
      if (i < 0) i = 2;
      if (act === 'normal') i = 2;
      else i = Math.max(0, Math.min(STEPS.length - 1, i + (act === 'larger' ? 1 : -1)));
      document.documentElement.style.fontSize = `${STEPS[i]}%`;
      store.set('fs', String(STEPS[i]));
    });
}

function install() {
  if (installPrompt) {
    installPrompt.prompt();
    installPrompt = null;
  } else if (/iPad|iPhone|iPod/.test(navigator.userAgent)) say('Tap Share, then Add to Home Screen');
  else say('Use the browser menu: Install app / Add to Home screen');
}

async function downloadOffline() {
  if (!window.caches) { say('Offline storage is not available here'); return; }
  const versions = visibleLanguages().flatMap((l) => visibleVersions(l.code));
  let cancelled = false;
  const urls = ['data/bibles.json', 'data/verse-of-day.json'];
  sheet('Download for offline use', `<p id="dlmsg">Starting…</p><progress id="dlbar" value="0" max="1"></progress><div class="opts">${button('cancel', 'Cancel')}</div>`,
    (act) => { if (act === 'cancel') { cancelled = true; closeSheet(); } });
  const box = byId('dialog');
  // Nothing is left to cancel once the download has ended.
  const ended = (message, label) => {
    if (!box.isConnected) return;
    byId('dlmsg').textContent = message;
    box.querySelector('[data-act="cancel"]').textContent = label;
  };
  try {
    for (const v of versions) {
      const info = await loadInfo(v.abbr);
      urls.push(`data/${v.abbr}/info.json`, ...info.books.map((b) => `data/${v.abbr}/${b.n}.json`));
    }
    const cache = await caches.open('dbv-data');
    for (let i = 0; i < urls.length && !cancelled && box.isConnected; i++) {
      if (!(await cache.match(urls[i]))) await cache.add(urls[i]);
      byId('dlbar').max = urls.length;
      byId('dlbar').value = i + 1;
      byId('dlmsg').textContent = `${i + 1} of ${urls.length} files`;
    }
    if (!cancelled) ended(`Done. ${versions.map((v) => v.abbr).join(', ')} work offline now.`, 'Done');
  } catch {
    ended('The download stopped. Check the connection and try again.', 'Close');
  }
}

/* ---- verse actions shared by the screens ---- */

const dailyEntry = (verseRef, abbr) => ({
  book: verseRef.book, chapter: verseRef.chapter, verses: [...verseRef.verses], bible: abbr,
  added: new Date().toISOString(),
});

function addToDaily(verseRef, abbr) {
  say(store.addDaily([dailyEntry(verseRef, abbr)]) ? 'Added to Daily Verses' : 'Already in Daily Verses');
}

async function act(name, verseRef, abbr, options = {}) {
  if (name === 'image') { showPicture(verseRef, abbr, options); return; }
  if (name === 'add') { addToDaily(verseRef, abbr); return; }
  const p = await passage(abbr, verseRef.book, verseRef.chapter, verseRef.verses);
  if (!p) { say('These verses are not available in this Bible'); return; }
  const text = shareBody(p, options.today ? titleFor(p.lang) : '');
  if (name === 'copy') copyText(text);
  else if (name === 'share') shareText(text);
}

const actionButtons = () =>
  button('copy', 'Copy', 'copy') + button('share', 'Share', 'share') + button('image', 'Picture', 'image');

function versionChips(abbr) {
  const lang = bibleOf(abbr).lang;
  const versions = visibleVersions(lang);
  return '<div class="chips" aria-label="Language">' + visibleLanguages().map((l) =>
    `<button class="chip${l.code === lang ? ' on' : ''}" type="button" data-act="lang" data-code="${l.code}" aria-pressed="${l.code === lang}">${esc(l.native)}</button>`).join('') +
    '</div><div class="chips" aria-label="Bible version">' + versions.map((v) =>
    `<button class="chip small${v.abbr === abbr ? ' on' : ''}" type="button" data-act="ver" data-abbr="${v.abbr}" aria-pressed="${v.abbr === abbr}">${esc(v.abbr)}</button>`).join('') +
    '</div>';
}

function chooseVersion(node) {
  const abbr = node.dataset.act === 'lang' ? defaultVersion(node.dataset.code) : node.dataset.abbr;
  store.set('version', abbr);
  stopSpeaking();
  render();
}

/* ---- Read ---- */

function selectionRef() {
  return { book: place.book, chapter: place.chapter, verses: [...selected].sort((a, b) => a - b) };
}

function updateSelection() {
  view.querySelectorAll('.verse').forEach((el) => {
    const on = [...selected].some((n) => n >= +el.dataset.from && n <= +el.dataset.to);
    el.classList.toggle('sel', on);
    el.setAttribute('aria-pressed', String(on));
  });
  const count = view.querySelectorAll('.verse.sel').length;
  selbar.hidden = screen !== 'read' || !count;
  if (selbar.hidden) return;
  selbar.innerHTML = `<div class="top"><span>${count} selected</span><button class="btn" type="button" data-act="clear" aria-label="Clear selection">${icon('close')}</button></div>` +
    `<div class="acts">${actionButtons()}${button('add', 'Add to Daily Verses', 'add')}</div>`;
}

selbar.onclick = (e) => {
  const name = e.target.closest('[data-act]')?.dataset.act;
  if (!name) return;
  if (name === 'clear') { selected.clear(); updateSelection(); return; }
  act(name, selectionRef(), currentVersion());
};

function goTo(book, chapter) {
  selected.clear();
  stopSpeaking();
  location.hash = `#/read/${book}/${chapter}`;
}

async function neighbour(step) {
  const { books } = await loadInfo(currentVersion());
  const i = books.findIndex((b) => b.n === place.book);
  const chapter = place.chapter + step;
  if (chapter >= 1 && chapter <= books[i].chapters) return [place.book, chapter];
  const next = books[i + step];
  return next ? [next.n, step > 0 ? 1 : next.chapters] : null;
}

async function step(by) {
  const next = await neighbour(by);
  if (next) goTo(...next);
}

async function renderRead(turn, focus) {
  const abbr = currentVersion();
  const info = await loadInfo(abbr);
  const book = info.books.find((b) => b.n === place.book) || info.books[0];
  place.book = book.n;
  place.chapter = Math.max(1, Math.min(book.chapters, place.chapter));
  const blocks = await chapterBlocks(abbr, place.book, place.chapter);
  if (turn !== renderTurn) return;
  store.set('place', `${place.book}/${place.chapter}`);
  document.documentElement.lang = bibleOf(abbr).lang;

  const options = (list, value) => list.map(([v, t]) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const nav = (id) => `<div class="nav" ${id}><button class="btn" type="button" data-act="prev" aria-label="Previous chapter">${icon('left')}</button>` +
    `<span>${esc(book.name)} ${place.chapter}</span><button class="btn" type="button" data-act="next" aria-label="Next chapter">${icon('right')}</button></div>`;
  view.innerHTML = versionChips(abbr) +
    `<div class="pick"><select id="bsel" aria-label="Book">${options(info.books.map((b) => [b.n, b.name]), place.book)}</select>` +
    `<select id="csel" aria-label="Chapter">${options(Array.from({ length: book.chapters }, (_, i) => [i + 1, i + 1]), place.chapter)}</select></div>` +
    nav('') + `<article id="text"><h1>${esc(book.name)} ${place.chapter}</h1>` +
    blocks.map((v) => `<p class="verse" role="button" tabindex="0" data-from="${v.from}" data-to="${v.to}">` +
      `<span class="num">${v.from}${v.to > v.from ? `-${v.to}` : ''}</span><span class="vt">${esc(v.text)}</span></p>`).join('') +
    `</article>${nav('data-end')}${footer()}`;

  const toggle = (el) => {
    const from = +el.dataset.from;
    const to = +el.dataset.to;
    const on = el.classList.contains('sel');
    for (let n = from; n <= to; n++) { if (on) selected.delete(n); else selected.add(n); }
    updateSelection();
  };
  view.onclick = (e) => {
    const node = e.target.closest('[data-act]');
    if (node) {
      if (node.dataset.act === 'prev') step(-1);
      else if (node.dataset.act === 'next') step(1);
      else chooseVersion(node);
      return;
    }
    const verse = e.target.closest('.verse');
    if (verse && !String(getSelection())) toggle(verse);
  };
  view.onkeydown = (e) => {
    const verse = e.target.closest('.verse');
    if (verse && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(verse); }
  };
  view.onchange = (e) => {
    if (e.target.id === 'bsel') goTo(Number(e.target.value), 1);
    else if (e.target.id === 'csel') goTo(place.book, Number(e.target.value));
  };
  updateSelection();
  if (focus) view.querySelector(`.verse.sel`)?.scrollIntoView({ block: 'center' });
}

function listen() {
  if (screen !== 'read') { location.hash = '#/read'; setTimeout(listen, 300); return; }
  showListen(bibleOf(currentVersion()).lang);
}

/* ---- Today's Verse ---- */

async function renderToday(turn) {
  const abbr = currentVersion();
  const verseRef = await todaysVerse();
  const p = await passage(abbr, verseRef.book, verseRef.chapter, verseRef.verses);
  if (turn !== renderTurn) return;
  document.documentElement.lang = bibleOf(abbr).lang;
  const title = titleFor(bibleOf(abbr).lang);
  view.innerHTML = versionChips(abbr) + `<h1>${esc(title || "Today's Verse")}</h1>` + (p
    ? `<blockquote>${p.blocks.map((b) => esc(b.text)).join('<br>')}</blockquote><p class="ref">— ${esc(reference(p))}</p>` +
      `<div class="opts">${actionButtons()}${button('add', 'Add to Daily Verses', 'add')}` +
      `<a class="btn" href="#/read/${verseRef.book}/${verseRef.chapter}/${verseRef.verses.join(',')}">Read chapter</a></div>`
    : '<p class="muted">This verse is not available in this Bible.</p>') + footer();
  view.onclick = (e) => {
    const node = e.target.closest('[data-act]');
    if (!node) return;
    const name = node.dataset.act;
    if (name === 'lang' || name === 'ver') chooseVersion(node);
    else act(name, verseRef, abbr, { today: true });
  };
}

/* ---- Daily Verses ---- */

/** The Bible a saved verse is shown in: its own, unless that is hidden or gone. */
const shownIn = (item) => {
  const bible = bibleOf(item.bible);
  const visible = bible && visibleVersions(bible.lang).includes(bible) && visibleLanguages().some((l) => l.code === bible.lang);
  return visible ? item.bible : currentVersion();
};

async function renderDaily(turn) {
  const list = store.daily();
  const items = await Promise.all(list.map((item) =>
    passage(shownIn(item), item.book, item.chapter, item.verses).catch(() => null)));
  if (turn !== renderTurn) return;
  view.innerHTML = '<h1>Daily Verses</h1>' +
    `<div class="opts">${button('export', 'Export', 'save', list.length ? '' : 'disabled')}<label class="btn">Import<input type="file" id="impfile" accept=".json,application/json" hidden></label></div>` +
    (list.length ? '' : '<p class="muted">No verses yet. Open a chapter, tap one or more verses, then Add to Daily Verses.</p>') +
    items.map((p, i) => {
      const item = list[i];
      return `<section class="card-set" data-i="${i}">` + (p
        ? `<p class="ref"><a href="#/read/${item.book}/${item.chapter}/${item.verses.join(',')}" data-bible="${p.abbr}">${esc(p.long)}</a> <small>${esc(p.abbr)}</small></p>` +
          `<p lang="${p.lang}">${p.blocks.map((b) => esc(b.text)).join(' ')}</p>`
        : '<p class="muted">This verse could not be loaded.</p>') +
        `<div class="opts">${p ? actionButtons() : ''}${button('remove', 'Remove', 'trash')}</div></section>`;
    }).join('') + footer();

  view.onclick = (e) => {
    const link = e.target.closest('a[data-bible]');
    if (link) store.set('version', link.dataset.bible);
    const node = e.target.closest('[data-act]');
    if (!node) return;
    const name = node.dataset.act;
    if (name === 'export') {
      downloadBlob(new Blob([store.dailyFile()], { type: 'application/json' }), 'daily-verses.json');
      say('Saved daily-verses.json');
      return;
    }
    const i = Number(node.closest('[data-i]').dataset.i);
    if (name === 'remove') {
      store.removeDaily(i);
      say('Removed');
      render();
    } else act(name, list[i], items[i].abbr);
  };
  view.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const imported = store.parseDailyFile(await file.text());
    e.target.value = '';
    if (!imported?.length) { say('That is not a Daily Verses file'); return; }
    sheet('Import Daily Verses',
      `<p>The file has ${imported.length} ${imported.length === 1 ? 'entry' : 'entries'}. Your list has ${store.daily().length}.</p>` +
      `<div class="col">${button('merge', 'Add to my list')}${button('replace', 'Replace my whole list')}${button('close', 'Cancel')}</div>`,
      (choice) => {
        const count = store.addDaily(imported, choice === 'replace');
        closeSheet();
        say(choice === 'replace' ? `List replaced: ${count} entries` : `${count} added`);
        render();
      });
  };
}

/* ---- Help and About ---- */

function renderHelp() {
  view.innerHTML = '<h1>Help / உதவி</h1>' + Object.entries(HELP).map(([language, topics], i) =>
    `<details${i ? '' : ' open'}><summary>${esc(language)}</summary>` +
    topics.map(([title, text]) => `<h3>${esc(title)}</h3><p>${esc(text)}</p>`).join('') + '</details>').join('') + footer();
}

async function renderAbout(turn) {
  const infos = await Promise.all(catalog.bibles.map((b) => loadInfo(b.abbr)));
  if (turn !== renderTurn) return;
  const row = (label, value) => (value && value.length
    ? `<tr><td>${label}</td><td>${[].concat(value).map(esc).join('<br>')}</td></tr>` : '');
  view.innerHTML = '<h1>About these Bibles</h1>' + infos.map(({ info }, i) => {
    const bible = catalog.bibles[i];
    return `<details><summary>${esc(bible.abbr)} – ${esc(languageOf(bible.lang).name)}</summary><table class="info">` +
      row('Name', info.longName || info.commonName) + row('Year', info.publishedYear) + row('Published by', info.publishedBy) +
      row('Translated by', info.translatedBy) + row('Copyright', info.copyRight) + '</table></details>';
  }).join('') + footer();
}

function footer() {
  return '<footer class="site"><p>“Freely you have received; Freely give” — Matt 10:8</p>' +
    '<p>Each Bible text belongs to its owner: see <a href="#/about">About these Bibles</a>.</p>' +
    '<p>Powered by <a href="https://wordofgod.in/" target="_blank" rel="noopener">WordOfGod.in</a></p></footer>';
}

/* ---- routes ---- */

async function render() {
  const turn = ++renderTurn;
  const [, name = 'read', book, chapter, verses] = location.hash.split('/');
  const changed = screen !== name;
  screen = name;
  view.onclick = view.onchange = view.oninput = view.onkeydown = null;
  if (name !== 'read') { selbar.hidden = true; stopSpeaking(); }
  if (changed) closeSheet();
  let focus = false;
  if (name === 'read' && book) {
    if (place.book !== +book || place.chapter !== +chapter) selected.clear();
    place.book = +book;
    place.chapter = +chapter;
    if (verses) {
      selected.clear();
      verses.split(',').forEach((n) => selected.add(+n));
      focus = true;
      history.replaceState(null, '', `#/read/${book}/${chapter}`);
    }
  }
  try {
    if (name === 'today') await renderToday(turn);
    else if (name === 'daily') await renderDaily(turn);
    else if (name === 'settings') await renderSettings(view);
    else if (name === 'help') renderHelp();
    else if (name === 'about') await renderAbout(turn);
    else await renderRead(turn, focus);
    if (changed && !focus) scrollTo(0, 0);
  } catch (error) {
    console.error(error);
    if (turn === renderTurn) view.innerHTML = '<p>This page could not be loaded. Check the internet connection and reload.</p>';
  }
}

/* ---- swipe between chapters ---- */

let touch = null;
addEventListener('touchstart', (e) => {
  touch = screen === 'read' && e.touches.length === 1 && e.target.closest('#view') && !e.target.closest('.chips, select')
    ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now() } : null;
}, { passive: true });
addEventListener('touchend', (e) => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.x;
  const dy = e.changedTouches[0].clientY - touch.y;
  const quick = Date.now() - touch.at < 700;
  touch = null;
  if (quick && Math.abs(dx) > 90 && Math.abs(dx) > 2.2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
}, { passive: true });

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

loadCatalog().then(() => {
  buildBar();
  addEventListener('hashchange', render);
  render();
}).catch((error) => {
  console.error(error);
  view.innerHTML = '<p>The Bibles could not be loaded. Open the app from a web server, not as a file.</p>';
});
