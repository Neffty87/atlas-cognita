// The settings page (settings.html): the theme and the map (src/settings.js),
// the island panels, pausing tracking, Export, and back to the defaults. A
// change is saved and applied at once; the example beside it, and any other
// open page of the game, hear of it from the browser (main.js, readSettings).

import { readKey, writeKey } from './storage.js';  // moves the old storage keys first
import { loadSettings, saveSettings, applySettings, DEFAULT_SETTINGS } from './settings.js';
import { createStore } from './store.js';
import { readLog, localParts } from './history.js';
import { exportPlay } from './export.js';
import { createExample } from './example.js';
import { mountSide } from './side.js';

const $ = (s) => document.querySelector(s);
let view = loadSettings();
const panelsOn = () => readKey('panels') !== 'off';   // the island panels' own key (main.js)

// Each switch: the [x] at the end of its row (the row takes the click too).
for (const row of document.querySelectorAll('[data-toggle]')) {
  const b = document.createElement('button');
  b.className = 'tick';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-labelledby', `l-${row.dataset.toggle}`);
  row.append(b);
}

function sync() {
  for (const b of document.querySelectorAll('[data-theme-pick]')) {
    const on = b.dataset.themePick === view.theme;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
  }
  for (const row of document.querySelectorAll('[data-toggle]')) {
    const id = row.dataset.toggle;
    row.querySelector('.tick').setAttribute('aria-checked', String(id === 'panels' ? panelsOn() : view[id]));
  }
}
function change(c) {
  view = applySettings({ ...view, ...c });
  saveSettings(view);
  sync();
}
function reload() {
  view = applySettings(loadSettings());
  sync();
}

for (const b of document.querySelectorAll('[data-theme-pick]')) b.onclick = () => change({ theme: b.dataset.themePick });
for (const row of document.querySelectorAll('[data-toggle]')) {
  row.onclick = () => {
    const id = row.dataset.toggle;
    if (id !== 'panels') return change({ [id]: !view[id] });
    writeKey('panels', panelsOn() ? 'off' : 'on');
    sync();
  };
}
$('#reset').onclick = () => {
  writeKey('panels', 'on');
  change({ ...DEFAULT_SETTINGS });
};
for (const b of document.querySelectorAll('[data-export]')) {
  b.onclick = async () => {
    const said = $('#said');
    said.hidden = false;
    said.textContent = 'Saving…';
    try {
      const lines = await createStore().loadEvents();
      said.textContent = await exportPlay(b.dataset.export, { lines, asks: readLog(lines).asks, day: localParts(Date.now()).day });
    } catch (err) {
      said.textContent = `Couldn't save it: ${err.message ?? err}`;
    }
  };
}
addEventListener('storage', reload);   // changed in another window
addEventListener('pageshow', (e) => { if (e.persisted) reload(); });

mountSide('settings');
applySettings(view);
sync();
// Easy keeps every answer, so all the colours show; Oceania has the island panels.
createExample($('#shot')).show({ set: 'world', scope: 'oceania', layer: 'location', qtype: 'locate', mode: 'easy' });
