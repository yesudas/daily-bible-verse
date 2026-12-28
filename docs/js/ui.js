// Small DOM helpers: escaping, icons, toast, bottom sheets, clipboard, downloads.

export const byId = (id) => document.getElementById(id);

export const esc = (t) =>
  String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const PATHS = {
  menu: 'M4 6h16M4 12h16M4 18h16', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7M12 8v11',
  close: 'M6 6l12 12M18 6L6 18', copy: 'M9 9h11v11H9zM5 15V4h11', share: 'M12 3v12M7 8l5-5 5 5M5 14v6h14v-6',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4', add: 'M12 5v14M5 12h14', save: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M4.2 7l2.6 1.5M17.2 15.5l2.6 1.5M4.2 17l2.6-1.5M17.2 8.5L19.800 7',
};

export const icon = (name) =>
  `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;

export const button = (act, label, iconName, extra = '') =>
  `<button class="btn" type="button" data-act="${act}" ${extra}>${iconName ? icon(iconName) : ''}${esc(label)}</button>`;

let toastTimer = 0;
export function say(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.className = 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = ''; }, 2200);
}

export function closeSheet() {
  byId('dialog')?.remove();
}

/** A bottom sheet. onAct(act, node) is called for clicks on [data-act]; data-act="close" closes it. */
export function sheet(title, html, onAct) {
  closeSheet();
  const box = document.createElement('div');
  box.id = 'dialog';
  box.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">` +
    `<div class="sh"><h3>${esc(title)}</h3><button class="btn" type="button" data-act="close" aria-label="Close">${icon('close')}</button></div>` +
    `${html}</div>`;
  box.addEventListener('click', (e) => {
    if (e.target === box) { closeSheet(); return; }
    const node = e.target.closest('[data-act]');
    if (!node) return;
    if (node.dataset.act === 'close') closeSheet();
    else onAct?.(node.dataset.act, node);
  });
  document.body.appendChild(box);
  return box;
}

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}

export async function copyText(text) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    ok = legacyCopy(text);
  }
  say(ok ? 'Copied to clipboard' : 'Could not copy');
}

export async function shareText(text) {
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const q = encodeURIComponent(text);
  sheet('Share', `<pre>${esc(text)}</pre><div class="opts">` +
    `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${q}">WhatsApp</a>` +
    `<a class="btn" target="_blank" rel="noopener" href="https://t.me/share/url?url=%20&amp;text=${q}">Telegram</a>` +
    `<a class="btn" href="mailto:?body=${q}">Email</a><a class="btn" href="sms:?&amp;body=${q}">SMS</a>` +
    `${button('copy', 'Copy', 'copy')}</div>`,
  (act) => { if (act === 'copy') copyText(text); });
}

export function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
