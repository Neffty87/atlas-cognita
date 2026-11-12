// The style workshop: the real map and the real interface pieces, with every
// state shown at once, and switches between the candidate looks in tokens.css.

import { loadSet, scopeOf } from '../src/sets.js';
import { createMap } from '../src/map.js';

const root = document.documentElement;
const $ = (s) => document.querySelector(s);

// ----- switches -----

const SAVE_KEY = 'geo-style-workshop';
const PIXEL = {
  silkscreen: { font: '"Silkscreen", var(--font-text)', num: '16px', title: '32px', weight: 'normal' },
  'silkscreen-num': { font: '"Silkscreen", var(--font-text)', num: '16px', titleText: true },
  vt323: { font: '"VT323", var(--font-text)', num: '20px', title: '40px', weight: 'normal' },
};
const controls = ['look', 'theme', 'text', 'num', 'cb'];
const dials = [...document.querySelectorAll('[data-dial]')];
// Starting points for the Notebook dials (missing = round 1). "num" is the pixel switch.
const PRESETS = {
  round1: { num: '' },
  between: { 'map-lines': 'charcoal', 'ui-lines': 'charcoal', paper: 'warm', grid: 'faint',
    edges: 'panels', num: 'silkscreen-num' },
  laidback: { 'map-lines': 'grey', 'map-weight': 'thin', 'ui-lines': 'grey', paper: 'placeholder',
    grid: 'wide', edges: 'none', answers: 'placeholder', num: 'silkscreen-num' },
};
const darkQuery = matchMedia('(prefers-color-scheme: dark)');

function read() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; }
}
function save(state) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* fine */ }
}

function apply() {
  const v = Object.fromEntries(controls.map((c) => [c, $('#ws-' + c).value]));
  for (const d of dials) v['dial:' + d.dataset.dial] = d.value;
  save(v);
  if (v.look) root.dataset.look = v.look; else delete root.dataset.look;
  root.dataset.theme = v.theme === 'system' ? (darkQuery.matches ? 'dark' : 'light') : v.theme;
  $('#ws-dials').hidden = v.look !== 'notebook';
  for (const d of dials) {
    const attr = 'data-' + d.dataset.dial;
    if (d.value) root.setAttribute(attr, d.value); else root.removeAttribute(attr);
  }

  const set = (name, value) => (value ? root.style.setProperty(name, value) : root.style.removeProperty(name));
  set('--font-text', v.text);
  const px = PIXEL[v.num];
  const same = v.num === 'text';
  const titleText = same || px?.titleText;
  set('--font-num', px ? px.font : same ? 'var(--font-text)' : '');
  set('--num-size', px ? px.num : same ? '1em' : '');
  set('--font-title', titleText ? 'var(--font-text)' : px ? px.font : '');
  set('--title-size', titleText ? '2em' : px ? px.title : '');
  set('--title-weight', titleText ? '600' : px ? px.weight : '');
  document.body.style.filter = v.cb ? `url(#cb-${v.cb})` : '';
  setTimeout(placeOverlays, 30);
}

$('#ws-preset').addEventListener('change', (e) => {
  const p = PRESETS[e.target.value];
  if (!p) return;
  for (const d of dials) d.value = p[d.dataset.dial] || '';
  $('#ws-num').value = p.num;
  e.target.value = '';
  apply();
});

const saved = read();
for (const c of controls) {
  const el = $('#ws-' + c);
  if (saved[c] !== undefined && [...el.options].some((o) => o.value === saved[c])) el.value = saved[c];
  el.addEventListener('change', apply);
}
for (const d of dials) {
  const val = saved['dial:' + d.dataset.dial];
  if (val !== undefined && [...d.options].some((o) => o.value === val)) d.value = val;
  d.addEventListener('change', apply);
}
darkQuery.addEventListener('change', apply);

// ----- the round -----

// Which place shows which state. Small places show as dots at this size.
const STATES = [
  ['tint-1', '1st try', ['FRA', 'NOR', 'POL', 'ROU', 'AND']],
  ['tint-2', '2nd try', ['ESP', 'FIN', 'MCO']],
  ['tint-3', '3rd try', ['ITA', 'GRC', 'SMR']],
  ['tint-miss', 'missed or a guess', ['UKR', 'SRB', 'LIE']],
  ['wrong', 'wrong click', ['HUN']],
  ['reveal', 'revealed answer', ['AUT']],
  ['is-hover', 'hover', ['DEU']],
];
const SWATCH = { wrong: 'ws-swatch-wrong', reveal: 'ws-swatch-reveal', 'is-hover': 'ws-swatch-hover', 'tint-miss': 'ws-swatch-miss' };

let set, map, map2;

function legend() {
  const dots = new Set(map.clickTargets().filter((t) => t.via === 'dot').map((t) => t.id));
  const name = (id) => set.byId.get(id).name + (dots.has(id) ? ' (dot)' : '');
  const items = STATES.map(([cls, label, ids]) =>
    `<li><span class="tint-swatch ${SWATCH[cls] || cls}"></span>${label}: <span class="muted">${ids.map(name).join(', ')}</span></li>`);
  items.push('<li><span class="tint-swatch ws-swatch-land"></span>untouched</li>');
  items.push('<li><span class="tint-swatch ws-swatch-other"></span>never asked (Faroe Islands, Isle of Man…)</li>');
  $('#ws-legend').innerHTML = items.join('');
}

// The mouse box sits by Hungary, as if the mouse were there.
function placeOverlays() {
  if (!map) return;
  const at = map.project(set.byId.get('HUN').anchor);
  const top = $('#bar').offsetHeight;
  if (at) $('#cursor-box').style.transform = `translate(${Math.round(at[0] + 16)}px, ${Math.round(at[1] + top + 16)}px)`;
  drawPoints();
  legend();
}

// ----- later layers (stand-ins) -----

// Made-up amounts: a fixed pseudo-random step per country, so it doesn't change on reload.
function stepFor(id) {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 1009;
  return 1 + (h % 7);
}

const POINTS = [ // [lon, lat, made-up size]
  [4.41, 50.68, 30], [5.39, 49.16, 90], [2.7, 50.0, 100], [44.5, 48.7, 95], [35.8, 55.5, 45],
  [12.37, 51.34, 55], [16.76, 49.13, 25], [26.4, 40.2, 50], [36.2, 51.7, 70], [-0.6, 49.3, 40],
  [21.0, 52.2, 20], [-3.7, 40.4, 15],
];

function drawPoints() {
  if (!map2) return;
  const svg = $('#points');
  svg.innerHTML = POINTS.map(([lon, lat, v]) => {
    const p = map2.project([lon, lat]);
    return p ? `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${(3 + Math.sqrt(v) * 1.6).toFixed(1)}"></circle>` : '';
  }).join('');
}

function scaleLegend() {
  const steps = [1, 2, 3, 4, 5, 6, 7].map((i) => `<span class="step" style="background: var(--scale-${i})"></span>`).join('');
  $('#ws-scale').innerHTML = `<span>low</span><span class="steps">${steps}</span><span>high</span>`;
}

// ----- start -----

async function boot() {
  set = await loadSet('world');
  const europe = scopeOf(set, 'europe');

  map = createMap($('#map'), { places: set.places, shapes: set.shapes });
  map.setView(europe);
  for (const [cls, , ids] of STATES) for (const id of ids) {
    map.mark(id, cls);
    if (cls.startsWith('tint-')) map.mark(id, 'off'); // answered = locked in normal mode
  }

  map2 = createMap($('#map2'), { places: set.places, shapes: set.shapes });
  map2.setView(europe);
  for (const p of set.places) if (p.region === 'europe' && p.askable) map2.mark(p.id, 'scale-' + stepFor(p.id));
  scaleLegend();

  $('#ws-flash').addEventListener('click', () => map.flash('BEL', 'wrong', 900));
  // The maps redraw themselves on resize; put the overlays back afterwards.
  new ResizeObserver(() => setTimeout(placeOverlays, 30)).observe($('#map'));
  apply();
}

boot().catch((err) => {
  document.querySelector('.ws-main').insertAdjacentHTML('afterbegin', `<p class="error">Couldn't load the map: ${err.message}</p>`);
});
