// The Bibles in data/ and the text built from them for reading and sharing.

import { settings, get } from './store.js';

export let catalog = { languages: [], bibles: [] };
const files = new Map();

function load(path) {
  if (!files.has(path)) {
    files.set(path, fetch(path).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    }).catch((e) => { files.delete(path); throw e; }));
  }
  return files.get(path);
}

export async function loadCatalog() {
  catalog = await load('data/bibles.json');
}

export const loadInfo = (abbr) => load(`data/${abbr}/info.json`);
export const loadBook = (abbr, book) => load(`data/${abbr}/${book}.json`);

export const bibleOf = (abbr) => catalog.bibles.find((b) => b.abbr === abbr);
export const languageOf = (code) => catalog.languages.find((l) => l.code === code);
export const allVersions = (code) => catalog.bibles.filter((b) => b.lang === code);
export const visibleVersions = (code) => allVersions(code).filter((b) => !settings.hiddenVersions.includes(b.abbr));
export const visibleLanguages = () =>
  catalog.languages.filter((l) => !settings.hiddenLanguages.includes(l.code) && visibleVersions(l.code).length);

export function defaultVersion(code) {
  const visible = visibleVersions(code);
  return (visible.find((b) => b.abbr === settings.defaultVersion[code]) || visible[0] || allVersions(code)[0])?.abbr;
}

/** abbr when it may be shown, else the default version of the first visible language. */
export function usableVersion(abbr) {
  const bible = bibleOf(abbr);
  if (bible && visibleLanguages().some((l) => l.code === bible.lang) && !settings.hiddenVersions.includes(abbr)) return abbr;
  return defaultVersion(visibleLanguages()[0].code);
}

const placeholder = (text) => !text.replace(/[-\s]/g, '');

/**
 * The verses of a chapter as blocks {from, to, text}. Some Bibles give one text for several
 * verses and mark the others "- - -": those are one block here.
 */
export async function chapterBlocks(abbr, book, chapter) {
  const verses = (await loadBook(abbr, book))[chapter] || [];
  const blocks = [];
  for (const [n, text] of verses) {
    if (placeholder(text) && blocks.length) blocks[blocks.length - 1].to = n;
    else blocks.push({ from: n, to: n, text: placeholder(text) ? '' : text });
  }
  return blocks;
}

export function ranges(numbers) {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const parts = [];
  let start = sorted[0];
  sorted.forEach((n, i) => {
    if (sorted[i + 1] === n + 1) return;
    parts.push(start === n ? `${n}` : `${start}-${n}`);
    start = sorted[i + 1];
  });
  return parts.join(',');
}

/** The chosen verses in one Bible, with its own book names. */
export async function passage(abbr, book, chapter, numbers) {
  const bible = bibleOf(abbr);
  const info = await loadInfo(abbr);
  const names = info.books.find((b) => b.n === book);
  const blocks = (await chapterBlocks(abbr, book, chapter))
    .filter((b) => numbers.some((n) => n >= b.from && n <= b.to));
  if (!names || !blocks.length) return null;
  const all = [];
  for (const b of blocks) for (let n = b.from; n <= b.to; n++) all.push(n);
  const place = `${chapter}:${ranges(all)}`;
  const long = `${names.name} ${place}`;
  const short = `${names.short} ${place}`;
  return {
    abbr,
    lang: bible.lang,
    language: languageOf(bible.lang),
    book, chapter, numbers: all, blocks, long, short,
    ref: settings.share.bookName === 'full' ? long : short,
  };
}

/** "John 3:16 (NIV2011, English)", as the share settings say. */
export function reference(p) {
  const extra = [settings.share.version && p.abbr, settings.share.language && p.language.native].filter(Boolean);
  return p.ref + (extra.length ? ` (${extra.join(', ')})` : '');
}

export const verseLines = (p) =>
  p.blocks.map((b) => (p.blocks.length > 1 ? `${b.from}${b.to > b.from ? `-${b.to}` : ''} ${b.text}` : b.text));

export function shareBody(p, title = '', text = verseLines(p).join('\n')) {
  return `${title ? `${title}\n\n` : ''}${text}\n— ${reference(p)}`;
}

export const titleFor = (code) => (settings.share.titles[code] || '').trim();

const dayOfYear = () => {
  const now = new Date();
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 864e5);
};

/** {book, chapter, verses} for today, from the built-in list. */
export async function todaysVerse() {
  const list = await load('data/verse-of-day.json');
  const [book, chapter, first, last] = list[(dayOfYear() - 1) % list.length];
  const verses = [];
  for (let n = first; n <= Math.max(first, last); n++) verses.push(n);
  return { book, chapter, verses };
}

export const currentVersion = () => usableVersion(get('version'));
