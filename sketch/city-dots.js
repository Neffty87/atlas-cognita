// Sketch (2026-11-25): six small maps of Western Europe at about the game's
// scale, with the Cities dots drawn by the real map and styled by the real
// app.css; each map overrides only --map-city-ring (the dot's edge). Rows:
// the lighter edge (round 2: land mixed with ink) and the darker edge (now:
// land mixed with near-black). Columns: a step less visible, the current
// mix, a step more visible. Theme and borders switch the whole page.

import { loadSet, placesInScope, scopeOf } from '../src/sets.js';
import { createMap } from '../src/map.js';

const ROWS = [
  { name: 'Lighter edge (round 2)', mix: 'var(--ink)', word: 'ink', steps: [68, 55, 42] },
  { name: 'Darker edge (now)', mix: 'var(--grey-14)', word: 'near-black', steps: [70, 55, 40] },
];
const COLUMNS = ['A step less visible', 'Current', 'A step more visible'];
const HIT_PX = 30;   // as the game (CITY_HIT_PX)

const $ = (sel) => document.querySelector(sel);
const set = await loadSet('world');
const cities = placesInScope(set, 'europe', 'city').map((c) => ({ id: c.id, lonLat: c.at }));
// Western and central Europe, at about the game's Europe scale (~17 px a degree).
const view = { ...scopeOf(set, 'europe'), view: [[-6, 41], [21, 57]] };

const grid = $('#grid');
const maps = [];
for (const row of ROWS) {
  row.steps.forEach((land, i) => {
    const cell = document.createElement('section');
    cell.className = 'cell' + (i === 1 ? ' current' : '');
    const label = document.createElement('div');
    label.className = 'label';
    label.innerHTML = `<b>${row.name}</b> · ${COLUMNS[i]}<br><span class="muted">edge: land ${land}% + ${row.word} ${100 - land}%</span>`;
    const box = document.createElement('div');
    box.className = 'mapbox';
    box.style.setProperty('--map-city-ring', `color-mix(in oklab, var(--map-land) ${land}%, ${row.mix})`);
    cell.append(label, box);
    grid.append(cell);
    maps.push(box);
  });
}

for (const box of maps) {
  const map = createMap(box, { places: set.places, shapes: set.shapes });
  map.setView(view);
  map.setPointHitRadius(HIT_PX);
  map.setPoints(cities);
  // The city whose click area the mouse is in grows (app.css "hovered"), as in the game.
  let hovered = null;
  const hover = (id) => {
    if (id === hovered) return;
    if (hovered) map.unmark(hovered, 'hovered');
    hovered = id;
    if (id) map.mark(id, 'hovered');
  };
  box.addEventListener('mouseover', (e) => hover(e.target.closest?.('.point')?.getAttribute('data-id') ?? null));
  box.addEventListener('mouseleave', () => hover(null));
}

// ----- switches -----

const root = document.documentElement;
const APPLY = {
  theme: (v) => { root.dataset.theme = v; },
  borders: (v) => {
    delete root.dataset.map;
    delete root.dataset.outlines;
    if (v === 'gaps') root.dataset.outlines = 'off';
    if (v === 'none') root.dataset.map = 'plain';
  },
};
const picked = { theme: 'dark', borders: 'lines' };
function pick(name, value) {
  picked[name] = value;
  APPLY[name](value);
  for (const b of document.querySelectorAll(`[data-pick="${name}"] button`)) {
    b.classList.toggle('pressed', b.dataset.value === value);
    b.setAttribute('aria-pressed', String(b.dataset.value === value));
  }
}
for (const seg of document.querySelectorAll('[data-pick]')) {
  for (const b of seg.querySelectorAll('button')) b.onclick = () => pick(seg.dataset.pick, b.dataset.value);
}
for (const [name, value] of Object.entries(picked)) pick(name, value);
