// The settings page mock-up: see settings.html.
import { loadSettings, saveSettings, applySettings, DEFAULT_SETTINGS } from '../src/settings.js';
import { readKey, writeKey } from '../src/storage.js';
import { drawExample } from './example.js';

let view = loadSettings();
let panels = readKey('panels') !== 'off';
const frame = document.querySelector('iframe');

const tick = (id, title, about = '') => `<div class="row" data-row="${id}"><span id="l-${id}"><b>${title}</b>${about ? `<p>${about}</p>` : ''}</span><button class="tick" role="switch" data-tick="${id}" aria-labelledby="l-${id}"></button></div>`;
document.querySelector('#groups').innerHTML = `
  <section><h2 class="caption">Look</h2><div>
    <div class="row"><span><b>Theme</b><p>Auto follows Windows.</p></span><div class="seg">${[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['warm', 'Warm']].map(([v, l]) => `<button data-theme-pick="${v}">${l}</button>`).join('')}</div></div>
    ${tick('muted', 'Muted colours', 'Softer greens, reds, and blues.')}
  </div></section>
  <section><h2 class="caption">Map</h2><div>
    ${tick('outlines', 'Country outlines')}
    ${tick('graticule', 'Latitude and longitude lines')}
    ${tick('latLabels', 'Latitude numbers', 'Down the left edge.')}
    ${tick('lonLabels', 'Longitude numbers', 'Along the bottom edge.')}
    ${tick('panels', 'Island close-ups', 'Small panels for tiny islands, in North America and Oceania.')}
  </div></section>
  <section><h2 class="caption">Your data</h2><div>
    ${tick('trackingPaused', 'Pause tracking', 'Rounds play as usual, but nothing is saved.')}
    <div class="row"><span><b>Export</b><p>Everything you’ve answered.</p></span><div class="two"><button data-export>Spreadsheet</button><button data-export>Full log</button></div></div>
    <p id="said" role="status" hidden></p>
  </div></section>
  <section><h2 class="caption">Keys</h2><dl>
    <dt>Ctrl+Z</dt><dd>Undo</dd><dt>Ctrl+S</dt><dd>Skip</dd><dt>Ctrl+I</dt><dd>Island close-ups</dd><dt>Esc</dt><dd>Pause</dd><dt>Ctrl+X</dt><dd>Leave the round, while paused</dd>
  </dl></section>
  <section><h2 class="caption">Reset</h2><div><div class="row"><span><b>Back to the defaults</b><p>Only what’s on this page. Your history stays.</p></span><button data-reset>Reset</button></div></div></section>`;

function sync() {
  applySettings(view);
  if (frame.contentDocument?.documentElement) applySettings(view, frame.contentDocument.documentElement);
  for (const b of document.querySelectorAll('[data-theme-pick]')) {
    b.classList.toggle('pressed', b.dataset.themePick === view.theme);
    b.setAttribute('aria-pressed', String(b.dataset.themePick === view.theme));
  }
  for (const b of document.querySelectorAll('[data-tick]')) b.setAttribute('aria-checked', String(b.dataset.tick === 'panels' ? panels : view[b.dataset.tick]));
  parent.postMessage('settings', location.origin);   // the menu beside it follows
}
function change(c) { view = { ...view, ...c }; saveSettings(view); sync(); }
const flip = (id) => { if (id === 'panels') { panels = !panels; writeKey('panels', panels ? 'on' : 'off'); sync(); } else change({ [id]: !view[id] }); };
document.querySelector('#groups').addEventListener('click', (e) => {
  const b = e.target.closest('button'), row = e.target.closest('[data-row]');
  if (b?.dataset.themePick) change({ theme: b.dataset.themePick });
  else if (b?.dataset.reset !== undefined) { panels = true; writeKey('panels', 'on'); change({ ...DEFAULT_SETTINGS }); }
  else if (b?.dataset.export !== undefined) { const s = document.querySelector('#said'); s.hidden = false; s.textContent = 'In the real page this saves the file, as Export on the stats page does now.'; }
  else if (row) flip(row.dataset.row);
});
const shot = document.querySelector('.shot');
new ResizeObserver(() => { frame.style.transform = `scale(${shot.clientWidth / 1120})`; }).observe(shot);
sync();
drawExample(frame, { set: 'world', scope: 'europe', layer: 'location', qtype: 'locate', mode: 'easy' }).then(sync);
