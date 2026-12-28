// The verse picture: drawing on a canvas and the Picture pop-up.

import { settings, saveSettings, logos, chosenLogo, set, get } from './store.js';
import {
  bibleOf, visibleLanguages, visibleVersions, defaultVersion, passage, reference, shareBody, titleFor, verseLines,
} from './data.js';
import { byId, esc, say, sheet, button, downloadBlob } from './ui.js';

const SIZE = 1080;
const PAD = 90;
const LOGO = 110;

const CARDS = [
  ['#a35a0c', '#4a2604', '#ffffff'], ['#fffdf8', '#efe3c8', '#2a2118'], ['#1d2b3a', '#0c141d', '#f3efe4'],
  ['#2f6b4f', '#16392a', '#ffffff'], ['#1b5e20', '#0b2e0f', '#ffffff'], ['#7a1f2b', '#3b0d14', '#ffffff'],
  ['#4b2e83', '#24143f', '#ffffff'], ['#0f766e', '#064e48', '#ffffff'], ['#dbeafe', '#93c5fd', '#12263f'],
  ['#fde2e4', '#f9b4bd', '#4a1f27'], ['#f4ecd8', '#e0cfa6', '#3b2f20'], ['#2b2b2b', '#0e0e0e', '#f3efe4'],
];
// 108 more styles: 18 hues in 6 tones, from dark to light.
for (const [s1, l1, s2, l2, fg] of [
  [45, 24, 50, 8], [55, 34, 60, 15], [65, 46, 70, 28], [80, 58, 75, 38], [55, 72, 50, 56, [60, 12]], [70, 93, 65, 80, [50, 15]],
]) {
  for (let h = 0; h < 360; h += 20) {
    CARDS.push([`hsl(${h},${s1}%,${l1}%)`, `hsl(${h},${s2}%,${l2}%)`, fg ? `hsl(${h},${fg[0]}%,${fg[1]}%)` : '#ffffff']);
  }
}

const loadImage = (src) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

function wrap(ctx, text, width) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(test).width > width) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** Draws the watermarks; returns the height they need at the top and at the bottom. */
function watermarks(ctx, logo, family) {
  const mark = settings.watermark;
  const text = mark.text.trim();
  const used = { top: 0, bottom: 0 };
  const margin = 40;
  const x = (h, width) => (h === 'left' ? margin : h === 'right' ? SIZE - margin - width : (SIZE - width) / 2);
  if (mark.logo && logo) {
    const scale = LOGO / Math.max(logo.width, logo.height);
    const w = logo.width * scale;
    const h = logo.height * scale;
    ctx.drawImage(logo, x(mark.logoH, w), mark.logoV === 'top' ? margin : SIZE - margin - h, w, h);
    used[mark.logoV] = h + 10;
  }
  if (text) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.textAlign = 'left';
    ctx.font = `30px ${family}`;
    const w = Math.min(ctx.measureText(text).width, SIZE - 2 * margin);
    // In the same place as the logo, the text goes on the inner side of it.
    const stacked = used[mark.textV] && mark.logoV === mark.textV && mark.logoH === mark.textH;
    const offset = stacked ? used[mark.textV] : 0;
    const y = mark.textV === 'top' ? margin + offset : SIZE - margin - offset - 34;
    ctx.fillText(text, x(mark.textH, w), y, SIZE - 2 * margin);
    ctx.restore();
    used[mark.textV] = Math.max(used[mark.textV], offset + 44);
  }
  return used;
}

function draw(p, style, title, logo, text) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const [from, to, fg] = CARDS[style % CARDS.length];
  const gradient = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SIZE, SIZE);
  const family = getComputedStyle(document.body).fontFamily || 'serif';
  ctx.fillStyle = fg;
  ctx.textBaseline = 'top';
  const used = watermarks(ctx, logo, family);
  let top = Math.max(PAD, used.top + 70);
  const bottom = SIZE - Math.max(PAD, used.bottom + 70);
  const width = SIZE - 2 * PAD;
  ctx.textAlign = 'center';

  if (title) {
    ctx.font = `bold 52px ${family}`;
    for (const line of wrap(ctx, title, width).slice(0, 2)) {
      ctx.fillText(line, SIZE / 2, top);
      top += 72;
    }
    ctx.fillRect(SIZE / 2 - 60, top + 4, 120, 3);
    top += 34;
  }

  ctx.font = `bold 40px ${family}`;
  const refLines = wrap(ctx, `— ${reference(p)}`, width);
  const room = bottom - top - refLines.length * 56 - 30;
  let size = 68;
  let lines;
  let height;
  for (;;) {
    ctx.font = `${size}px ${family}`;
    height = Math.round(size * 1.45);
    lines = wrap(ctx, text, width);
    if (lines.length * height <= room || size <= 20) break;
    size -= 2;
  }
  if (lines.length * height > room) return null;
  let y = top + (room - lines.length * height) / 2;
  for (const line of lines) {
    ctx.fillText(line, SIZE / 2, y);
    y += height;
  }
  y += 30;
  ctx.font = `bold 40px ${family}`;
  ctx.globalAlpha = 0.9;
  for (const line of refLines) {
    ctx.fillText(line, SIZE / 2, y);
    y += 56;
  }
  return canvas;
}

/** "<reference>-<abbr>-<Language>.png", e.g. "யோவா 3_16-TOV2017-Tamil.png". */
export function pictureName(p) {
  const name = p.short.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').replace(/^[\s.]+|[\s.]+$/g, '');
  return `${name || 'verse'}-${p.abbr.replace(/[\\/:*?"<>|\s]/g, '')}-${p.language.name}.png`;
}

const gradientOf = (style) => {
  const [from, to] = CARDS[style % CARDS.length];
  return `linear-gradient(135deg,${from},${to})`;
};

/** Takes out notes in (round) or [square] brackets, nested ones too. */
export function withoutBrackets(text) {
  let out = text;
  let before;
  do {
    before = out;
    out = out.replace(/\([^()]*\)|\[[^[\]]*\]/g, '');
  } while (out !== before);
  return out.replace(/[ \t]{2,}/g, ' ').replace(/ +([,.;:!?])/g, '$1').replace(/^[ \t]+|[ \t]+$/gm, '');
}

/** The Picture pop-up. It stays open after Save and Share, so another language can be chosen next. */
export async function showPicture({ book, chapter, verses }, startAbbr, { today = false } = {}) {
  let abbr = startAbbr;
  let style = parseInt(get('style'), 10) || 0;
  let current = null; // {blob, p, text}
  let shown = null; // the passage of abbr
  let turn = 0;
  const edits = new Map(); // abbr -> edited text, while the pop-up is open
  const list = await logos();
  const images = new Map(await Promise.all(list.map(async (l) => [l.id, await loadImage(l.src)])));
  let logoId = settings.watermark.logo ? chosenLogo(list)?.id || '' : '';

  const swatches = CARDS.map((card, i) =>
    `<button class="sw${i === style ? ' on' : ''}" type="button" data-act="style" data-i="${i}" aria-label="Style ${i + 1}"` +
    ` style="background:${gradientOf(i)}"></button>`).join('');
  const marks = [{ id: '', name: 'No logo' }, ...list].map((l) =>
    `<button class="logo-tile${l.id === logoId ? ' on' : ''}" type="button" data-act="logo" data-id="${esc(l.id)}" aria-pressed="${l.id === logoId}" aria-label="${esc(l.name)}" title="${esc(l.name)}">` +
    `${l.src ? `<img src="${esc(l.src)}" alt="">` : '<span>None</span>'}</button>`).join('');

  const box = sheet('Verse picture',
    '<div class="chips" id="plang" aria-label="Language"></div><div class="chips" id="pver" aria-label="Bible version"></div>' +
    '<div class="preview"><img class="card" id="pimg" alt="Preview of the verse picture"><p class="muted" id="pmsg" hidden></p></div>' +
    `<div class="opts">${button('shareimg', 'Share', 'share')}${button('saveimg', 'Save', 'save')}</div>` +
    '<p class="sub">Background</p>' +
    `<div class="swatches" aria-label="Styles">${swatches}</div>` +
    '<p class="sub">Watermark logo: pick the one that shows best</p>' +
    `<div class="pmarks" id="pmarks">${marks}</div>` +
    '<label class="sub" for="ptext">Text on the picture (edit to remove notes)</label>' +
    '<textarea id="ptext" rows="5"></textarea>' +
    `<div class="opts">${button('brackets', 'Remove (…) and […]')}${button('reset', 'Reset text')}</div>`,
    (act, node) => {
      if (act === 'lang') { abbr = defaultVersion(node.dataset.code); load(); }
      else if (act === 'ver') { abbr = node.dataset.abbr; load(); }
      else if (act === 'style') {
        style = Number(node.dataset.i);
        set('style', String(style));
        box.querySelectorAll('.sw').forEach((s) => s.classList.toggle('on', s === node));
        paint();
      } else if (act === 'logo') {
        logoId = node.dataset.id;
        settings.watermark.logo = !!logoId;
        if (logoId) settings.watermark.logoId = logoId;
        saveSettings();
        box.querySelectorAll('#pmarks .logo-tile').forEach((b) => {
          b.classList.toggle('on', b === node);
          b.setAttribute('aria-pressed', String(b === node));
        });
        paint();
      } else if (act === 'brackets' && shown) {
        const cleaned = withoutBrackets(area.value);
        if (cleaned === area.value) { say('No brackets found'); return; }
        area.value = cleaned;
        edits.set(abbr, cleaned);
        paint();
      } else if (act === 'reset' && shown) {
        edits.delete(abbr);
        area.value = original(shown);
        paint();
      } else if (act === 'saveimg' && current?.blob) {
        downloadBlob(current.blob, pictureName(current.p));
        say('Picture saved');
      } else if (act === 'shareimg' && current?.blob) share(current);
    });

  const area = byId('ptext');
  const original = (p) => verseLines(p).join(p.blocks.length > 1 ? '\n' : ' ');
  area.addEventListener('input', () => {
    if (!shown) return;
    edits.set(abbr, area.value);
    paint();
  });

  async function share({ blob, p, text }) {
    const title = today ? titleFor(p.lang) : '';
    const caption = settings.share.caption ? shareBody(p, title, text) : [title, reference(p)].filter(Boolean).join('\n');
    const file = new File([blob], pictureName(p), { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text: caption }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    downloadBlob(blob, file.name);
    say('Sharing is not available here. Picture saved.');
  }

  /** Draws the preview of the loaded passage with the chosen style, logo and text. */
  function paint() {
    const mine = ++turn;
    current = null;
    const p = shown;
    const text = area.value.trim();
    box.querySelector('#pmarks').style.setProperty('--card-bg', gradientOf(style));
    const canvas = p && text && draw(p, style, today ? titleFor(p.lang) : '', images.get(logoId), text);
    const img = byId('pimg');
    const message = byId('pmsg');
    img.hidden = !canvas;
    message.hidden = !!canvas;
    if (!canvas) {
      message.textContent = !p ? 'These verses are not available in this Bible.'
        : !text ? 'The text is empty.' : 'Too much text for a picture. Shorten it or select fewer verses.';
      return;
    }
    img.src = canvas.toDataURL('image/png');
    img.dataset.name = pictureName(p);
    // The file is made now, so that Share can use it at once (browsers ask for a fresh tap).
    canvas.toBlob((blob) => { if (mine === turn) current = { blob, p, text }; }, 'image/png');
  }

  async function load() {
    const mine = ++turn;
    current = shown = null;
    area.value = '';
    area.disabled = true;
    const lang = bibleOf(abbr).lang;
    byId('plang').innerHTML = visibleLanguages().map((l) =>
      `<button class="chip${l.code === lang ? ' on' : ''}" type="button" data-act="lang" data-code="${l.code}" aria-pressed="${l.code === lang}">${esc(l.native)}</button>`).join('');
    const versions = visibleVersions(lang);
    byId('pver').innerHTML = versions.length > 1 ? versions.map((v) =>
      `<button class="chip small${v.abbr === abbr ? ' on' : ''}" type="button" data-act="ver" data-abbr="${v.abbr}" aria-pressed="${v.abbr === abbr}">${esc(v.abbr)}</button>`).join('') : '';

    let p = null;
    try { p = await passage(abbr, book, chapter, verses); } catch { /* offline, not downloaded */ }
    if (mine !== turn || !box.isConnected) return;
    shown = p;
    area.disabled = !p;
    area.value = p ? edits.get(abbr) ?? original(p) : '';
    paint();
  }

  await load();
}
