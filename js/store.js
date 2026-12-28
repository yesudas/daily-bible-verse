// Everything kept on the device: settings, Daily Verses, reading place and the watermark logo.

const PREFIX = 'dbv.';
const BUILT_IN_LOGOS = [
  { id: 'white', name: 'WOG white', src: 'images/Logo_Only_White.png' },
  { id: 'green', name: 'WOG green', src: 'images/Logo_Only_Green.png' },
];
const LOGOS_KEY = 'user-logos';
const USER_CACHE = 'dbv-user';

export function get(key) {
  try { return localStorage.getItem(PREFIX + key); } catch { return null; }
}

export function set(key, value) {
  try { localStorage.setItem(PREFIX + key, value); return true; } catch { return false; }
}

function getJson(key, fallback) {
  try { return JSON.parse(get(key)) ?? fallback; } catch { return fallback; }
}

const DEFAULTS = {
  hiddenLanguages: [],
  hiddenVersions: [],
  defaultVersion: {},
  share: { version: true, language: false, caption: true, bookName: 'short', titles: {} },
  watermark: { text: '', textV: 'bottom', textH: 'center', logo: true, logoId: 'white', hiddenLogos: [], logoV: 'top', logoH: 'right' },
};

const saved = getJson('settings', {});
export const settings = {
  ...DEFAULTS,
  ...saved,
  share: { ...DEFAULTS.share, ...saved.share },
  watermark: { ...DEFAULTS.watermark, ...saved.watermark },
};

export const saveSettings = () => set('settings', JSON.stringify(settings));

/* ---- Daily Verses: [{book, chapter, verses: [n], bible, added}] ---- */

export const daily = () => getJson('daily', []);
export const saveDaily = (list) => set('daily', JSON.stringify(list));

const dailyKey = (i) => `${i.bible}:${i.book}:${i.chapter}:${i.verses.join(',')}`;

/** Adds the items that are not in the list yet; returns how many were added. */
export function addDaily(items, replace = false) {
  const list = replace ? [] : daily();
  const known = new Set(list.map(dailyKey));
  let added = 0;
  for (const item of items) {
    if (known.has(dailyKey(item))) continue;
    known.add(dailyKey(item));
    list.push(item);
    added++;
  }
  saveDaily(list);
  return added;
}

export function removeDaily(index) {
  const list = daily();
  list.splice(index, 1);
  saveDaily(list);
}

const isNumber = (n) => Number.isInteger(n) && n > 0;

/** The valid entries of an imported file, or null when it is not a Daily Verses file. */
export function parseDailyFile(text) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (data?.type !== 'daily-verses' || !Array.isArray(data.items)) return null;
  return data.items
    .filter((i) => i && isNumber(i.book) && i.book <= 66 && isNumber(i.chapter) &&
      Array.isArray(i.verses) && i.verses.length && i.verses.every(isNumber))
    .map((i) => ({ book: i.book, chapter: i.chapter, verses: i.verses, bible: String(i.bible || ''), added: String(i.added || '') }));
}

export const dailyFile = () =>
  JSON.stringify({ app: 'daily-bible-verse', type: 'daily-verses', version: 1, items: daily() }, null, 1);

/* ---- watermark logos: the built-in ones and those added here ---- */

// Added logos are one JSON list, in Cache Storage or, where that is not available, in localStorage.
async function userLogos() {
  if (get(LOGOS_KEY) === 'cache') {
    try {
      const found = await (await caches.open(USER_CACHE)).match(LOGOS_KEY);
      return found ? await found.json() : [];
    } catch { return []; }
  }
  return getJson(LOGOS_KEY, []);
}

async function saveUserLogos(list) {
  const json = JSON.stringify(list);
  try {
    await (await caches.open(USER_CACHE)).put(LOGOS_KEY, new Response(json));
    return set(LOGOS_KEY, 'cache');
  } catch {
    return set(LOGOS_KEY, json);
  }
}

/** [{id, name, src}] of every logo that can be chosen. */
export async function logos() {
  const hidden = settings.watermark.hiddenLogos;
  return [...BUILT_IN_LOGOS.filter((l) => !hidden.includes(l.id)), ...await userLogos()];
}

/** The chosen logo of a list, else the first one (undefined when the list is empty). */
export const chosenLogo = (list) => list.find((l) => l.id === settings.watermark.logoId) || list[0];

export async function addLogo(name, dataUrl) {
  const id = `user-${Date.now()}`;
  const ok = await saveUserLogos([...await userLogos(), { id, name, src: dataUrl }]);
  if (ok) {
    settings.watermark.logoId = id;
    saveSettings();
  }
  return ok;
}

export async function deleteLogo(id) {
  if (BUILT_IN_LOGOS.some((l) => l.id === id)) {
    settings.watermark.hiddenLogos = [...settings.watermark.hiddenLogos, id];
    saveSettings();
  } else await saveUserLogos((await userLogos()).filter((l) => l.id !== id));
}

export function restoreLogos() {
  settings.watermark.hiddenLogos = [];
  saveSettings();
}
