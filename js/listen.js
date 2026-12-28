// Listen to the chapter on screen with the device's own speech voices.

import { get, set } from './store.js';
import { byId, esc, say, sheet, closeSheet, button } from './ui.js';

let speaking = false;

export function stopSpeaking() {
  speaking = false;
  window.speechSynthesis?.cancel();
  document.querySelectorAll('.verse.speak').forEach((el) => el.classList.remove('speak'));
}

const saved = () => {
  try { return { voice: '', rate: 1, pitch: 1, ...JSON.parse(get('tts')) }; } catch { return { voice: '', rate: 1, pitch: 1 }; }
};

function utterance(text, lang) {
  const choice = saved();
  const u = new SpeechSynthesisUtterance(text);
  const voice = speechSynthesis.getVoices().find((v) => v.voiceURI === choice.voice && v.lang.startsWith(lang));
  if (voice) u.voice = voice;
  u.lang = voice?.lang || lang;
  u.rate = choice.rate;
  u.pitch = choice.pitch;
  return u;
}

function start(lang) {
  const verses = [...document.querySelectorAll('.verse')];
  let i = 0;
  speaking = true;
  const next = () => {
    if (!speaking || i >= verses.length || !verses[i].isConnected) { stopSpeaking(); return; }
    const el = verses[i];
    el.classList.add('speak');
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const u = utterance(el.querySelector('.vt').textContent, lang);
    u.onend = () => { el.classList.remove('speak'); i++; next(); };
    u.onerror = stopSpeaking;
    speechSynthesis.speak(u);
  };
  next();
}

export function showListen(lang) {
  if (speaking) { stopSpeaking(); say('Stopped listening'); return; }
  if (!window.speechSynthesis) { say('Listening is not available on this device'); return; }
  const choice = saved();
  const voices = () => '<option value="">Automatic</option>' + speechSynthesis.getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith(lang))
    .map((v) => `<option value="${esc(v.voiceURI)}"${v.voiceURI === choice.voice ? ' selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`)
    .join('');
  sheet('Listen to this chapter',
    `<label class="fld">Voice<select id="ttsvoice">${voices()}</select></label>` +
    `<label class="fld">Speed<input id="ttsrate" type="range" min="0.5" max="2" step="0.1" value="${choice.rate}"></label>` +
    `<label class="fld">Pitch<input id="ttspitch" type="range" min="0.5" max="2" step="0.1" value="${choice.pitch}"></label>` +
    `<div class="opts">${button('start', 'Start listening')}</div>` +
    '<p class="muted">Choose Listen to this chapter in the menu again to stop.</p>',
    (act) => {
      if (act !== 'start') return;
      set('tts', JSON.stringify({ voice: byId('ttsvoice').value, rate: +byId('ttsrate').value, pitch: +byId('ttspitch').value }));
      closeSheet();
      speechSynthesis.cancel();
      start(lang);
    });
  speechSynthesis.onvoiceschanged = () => { if (byId('ttsvoice')) byId('ttsvoice').innerHTML = voices(); };
}

addEventListener('pagehide', stopSpeaking);
