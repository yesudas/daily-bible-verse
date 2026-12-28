// The Settings screen.

import { settings, saveSettings, logos, chosenLogo, addLogo, deleteLogo, restoreLogos } from './store.js';
import { catalog, allVersions, visibleVersions, visibleLanguages, defaultVersion, languageOf } from './data.js';
import { esc, icon, say, button } from './ui.js';

const toggle = (name, label, on, extra = '') =>
  `<label class="row-set"><span>${esc(label)}</span><input type="checkbox" class="switch" data-set="${name}" ${extra}${on ? ' checked' : ''}></label>`;

const select = (name, label, value, options, extra = '') =>
  `<label class="row-set"><span>${esc(label)}</span><select data-set="${name}" ${extra}>` +
  options.map(([v, t]) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(t)}</option>`).join('') +
  '</select></label>';

const text = (name, label, value, placeholder, extra = '') =>
  `<label class="row-set col"><span>${esc(label)}</span><input type="text" data-set="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${extra}></label>`;

const VERTICAL = [['top', 'Top'], ['bottom', 'Bottom']];
const HORIZONTAL = [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']];

function languageCard(language) {
  const code = language.code;
  const shown = !settings.hiddenLanguages.includes(code);
  const versions = allVersions(code);
  return `<section class="card-set"><h3>${esc(language.native)}${language.native === language.name ? '' : ` <small>${esc(language.name)}</small>`}</h3>` +
    toggle('language', 'Show this language', shown, `data-code="${code}"`) +
    select('default', 'Default Bible version', defaultVersion(code),
      visibleVersions(code).map((v) => [v.abbr, `${v.abbr} – ${v.short}`]), `data-code="${code}"`) +
    '<p class="sub">Bible versions shown</p>' +
    versions.map((v) => toggle('version', `${v.abbr} – ${v.short}`, !settings.hiddenVersions.includes(v.abbr), `data-abbr="${v.abbr}"`)).join('') +
    text('title', "Title text for Today's Verse", settings.share.titles[code] || '', 'Empty: no title', `data-code="${code}"`) +
    '</section>';
}

export async function renderSettings(view) {
  const share = settings.share;
  const mark = settings.watermark;
  const list = await logos();
  view.innerHTML = '<h1>Settings</h1>' +
    '<h2>Languages and Bibles</h2>' + catalog.languages.map(languageCard).join('') +
    "<h2>Share Today's Verse</h2><section class=\"card-set\">" +
    toggle('version-label', 'Show Bible version (like TOV2017)', share.version) +
    toggle('language-label', 'Show language', share.language) +
    toggle('caption', 'Full verse as caption of a picture', share.caption) +
    select('bookName', 'Bible reference', share.bookName, [['short', 'Short book name'], ['full', 'Full book name']]) +
    '<p class="muted">The first four also apply when you share selected verses. Title text is set per language above.</p></section>' +
    '<h2>Watermark on pictures</h2><section class="card-set">' +
    text('wm-text', 'Text', mark.text, 'Empty: no text watermark', 'maxlength="80"') +
    select('textV', 'Text: top or bottom', mark.textV, VERTICAL) +
    select('textH', 'Text: left, centre or right', mark.textH, HORIZONTAL) +
    '<hr>' +
    toggle('logo', 'Show logo', mark.logo) +
    `<div id="logolist">${logoList(list)}</div>` +
    '<div class="opts"><label class="btn">Add logo<input type="file" accept="image/*" id="logofile" hidden></label>' +
    `${button('logo-restore', 'Restore WOG logos')}</div>` +
    select('logoV', 'Logo: top or bottom', mark.logoV, VERTICAL) +
    select('logoH', 'Logo: left, centre or right', mark.logoH, HORIZONTAL) +
    '</section>';

  view.onchange = (e) => {
    const node = e.target;
    if (node.id === 'logofile') { upload(node.files[0], view).then(() => { node.value = ''; }); return; }
    const name = node.dataset.set;
    if (!name) return;
    const { code, abbr } = node.dataset;
    if (name === 'language' || name === 'version') {
      const list = name === 'language' ? settings.hiddenLanguages : settings.hiddenVersions;
      const key = name === 'language' ? code : abbr;
      const before = [...list];
      if (node.checked) list.splice(0, list.length, ...list.filter((x) => x !== key));
      else list.push(key);
      if (!visibleLanguages().length) {
        list.splice(0, list.length, ...before);
        node.checked = true;
        say('At least one language and version must stay visible');
        return;
      }
    } else if (name === 'default') settings.defaultVersion[code] = node.value;
    else if (name === 'version-label') share.version = node.checked;
    else if (name === 'language-label') share.language = node.checked;
    else if (name === 'caption') share.caption = node.checked;
    else if (name === 'bookName') share[name] = node.value;
    else if (name === 'title') share.titles[code] = node.value.trim();
    else if (name === 'wm-text') mark.text = node.value.trim();
    else if (name === 'logo') mark.logo = node.checked;
    else mark[name] = node.value;
    saveSettings();
    if (name === 'version') {
      const card = node.closest('.card-set');
      const language = languageOf(card.querySelector('[data-set="language"]').dataset.code);
      card.outerHTML = languageCard(language);
    }
  };
  view.oninput = (e) => {   // text boxes are saved while typing
    if (e.target.type === 'text') view.onchange(e);
  };
  view.onclick = async (e) => {
    const node = e.target.closest('[data-act]');
    if (!node) return;
    const name = node.dataset.act;
    if (name === 'logo-use') {
      mark.logoId = node.dataset.id;
      saveSettings();
    } else if (name === 'logo-delete') {
      if (!confirm('Delete this logo?')) return;
      await deleteLogo(node.dataset.id);
      say('Logo deleted');
    } else if (name === 'logo-restore') {
      restoreLogos();
      say('WOG logos restored');
    } else return;
    await refreshLogos(view);
  };
}

/** Each logo on a light and a dark half, so that white and dark logos can both be seen. */
function logoList(list) {
  const chosen = chosenLogo(list);
  if (!list.length) return '<p class="muted">No logos. Add one, or restore the WOG logos.</p>';
  return `<div class="logos">${list.map((l) =>
    `<div class="logo-item"><button class="logo-tile split${l === chosen ? ' on' : ''}" type="button" data-act="logo-use" data-id="${esc(l.id)}" aria-pressed="${l === chosen}" aria-label="Use ${esc(l.name)}">` +
    `<img src="${esc(l.src)}" alt=""></button><span>${esc(l.name)}</span>` +
    `<button class="btn" type="button" data-act="logo-delete" data-id="${esc(l.id)}" aria-label="Delete ${esc(l.name)}">${icon('trash')}</button></div>`).join('')}</div>`;
}

async function refreshLogos(view) {
  view.querySelector('#logolist').innerHTML = logoList(await logos());
}

/** Adds an uploaded logo, at most 400 pixels wide or high. */
async function upload(file, view) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
    const scale = Math.min(1, 400 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const name = file.name.replace(/\.[^.]*$/, '').slice(0, 30) || 'Logo';
    const ok = await addLogo(name, canvas.toDataURL('image/png'));
    if (ok) await refreshLogos(view);
    say(ok ? 'Logo added on this device' : 'The logo could not be saved');
  } catch {
    say('That file is not a picture');
  } finally {
    URL.revokeObjectURL(url);
  }
}
