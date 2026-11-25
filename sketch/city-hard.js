// Sketch (2026-11-25): how forgiving Cities Click Hard is on the World map.
// The game counts a click within placeKm (100 km) of the city, by ground
// distance, so on the whole world unzoomed it is only a few pixels. This
// page shows, for every city at the current zoom, the circle that would
// count under each rule (km, pixels, or whichever is more generous), and a
// practice mode that asks cities and says how far off each click was.

import { loadSet, placesInScope, scopeOf } from '../src/sets.js';
import { createMap } from '../src/map.js';
import { viewOf } from '../src/layout.js';

const $ = (sel) => document.querySelector(sel);
const R = 6371;
const set = await loadSet('world');
const world = scopeOf(set, 'world');
const cities = placesInScope(set, 'world', 'city');
const map = createMap($('#map'), { places: set.places, shapes: set.shapes });
map.setView(viewOf(set, world, placesInScope(set, 'world').map((p) => p.id)));   // as a World round
map.setZoomable(true);
map.setPoints(cities.map((c) => ({ id: c.id, lonLat: c.at })));

const picked = { rule: 'max', zones: 'on', dots: 'off', theme: 'dark', borders: 'none' };
const limits = () => ({ km: Number($('#km').value), px: Number($('#px').value) });

// How far from a city a click may be, in screen pixels, at this zoom, and which rule decides.
function reach(city) {
  const { km, px } = limits();
  const kpp = map.kmPerPx(city.at);
  const kmPx = kpp ? km / kpp : 0;
  if (picked.rule === 'km') return { r: kmPx, by: 'km' };
  if (picked.rule === 'px') return { r: px, by: 'px' };
  return kmPx >= px ? { r: kmPx, by: 'km' } : { r: px, by: 'px' };
}

// ----- the circles -----

const NS = 'http://www.w3.org/2000/svg';
function drawZones() {
  const svg = $('#zones');
  svg.replaceChildren();
  if (picked.zones === 'on') {
    for (const c of cities) {
      const xy = map.project(c.at);
      if (!xy) continue;
      const { r, by } = reach(c);
      const el = document.createElementNS(NS, 'circle');
      el.setAttribute('cx', xy[0]);
      el.setAttribute('cy', xy[1]);
      el.setAttribute('r', Math.max(r, 0.5));
      el.setAttribute('class', 'zone ' + by);
      svg.append(el);
    }
  }
  // The scale at the middle of the map.
  const [w, h] = map.size;
  const mid = map.unproject([w / 2, h / 2]);
  const kpp = mid && map.kmPerPx(mid);
  const { km, px } = limits();
  $('#km-out').textContent = `${km} km`;
  $('#px-out').textContent = `${px} px`;
  $('#scale').textContent = kpp
    ? `Zoom ${map.k.toFixed(1)}×. In the middle of the map, 1 px ≈ ${Math.round(kpp)} km: ${px} px ≈ ${Math.round(px * kpp)} km, and ${km} km ≈ ${(km / kpp).toFixed(1)} px.`
    : '';
}
map.onZoom(drawZones);

// ----- practice -----

let asked = null;
let lastShown = null;
const tally = { hit: 0, miss: 0 };
function ask() {
  if (lastShown) for (const c of ['reveal', 'tint-1', 'tint-miss']) map.unmark(lastShown, c);
  asked = cities[Math.floor(Math.random() * cities.length)];
  $('#ask').textContent = `Click on ${asked.name}`;
  $('#said').textContent = '';
}
map.onClick((id, event, xy) => {
  if (!asked) return;
  const at = map.unproject(xy);
  const here = map.project(asked.at);
  if (!at || !here) return;
  const km = d3.geoDistance(at, asked.at) * R;
  const px = Math.hypot(xy[0] - here[0], xy[1] - here[1]);
  const lim = limits();
  const byKm = km <= lim.km, byPx = px <= lim.px;
  const hit = picked.rule === 'km' ? byKm : picked.rule === 'px' ? byPx : byKm || byPx;
  tally[hit ? 'hit' : 'miss'] += 1;
  map.ripple(at, hit ? 'ripple' : 'ripple miss');
  map.mark(asked.id, hit ? 'tint-1' : 'tint-miss');
  map.mark(asked.id, 'reveal');
  lastShown = asked.id;
  $('#said').textContent = `${hit ? 'Counts' : "Doesn't count"}: ${Math.round(km)} km, ${Math.round(px)} px off. `
    + `(Km only: ${byKm ? 'yes' : 'no'} · pixels only: ${byPx ? 'yes' : 'no'})`;
  $('#tally').textContent = `Practice: ${tally.hit} counted, ${tally.miss} didn't. Click "ask me a city" for the next.`;
  asked = null;
});
$('#practice').onclick = ask;
// Just the map: the controls, circles and question hidden (H toggles; the
// practice mode still answers clicks).
function setBare(on) {
  document.body.classList.toggle('bare', on);
  $('#show-all').hidden = !on;
}
$('#hide-all').onclick = () => setBare(true);
$('#show-all').onclick = () => setBare(false);
document.addEventListener('keydown', (e) => {
  if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey) setBare(!document.body.classList.contains('bare'));
});
$('#reset-zoom').onclick = () => map.resetZoom();

// ----- switches -----

const root = document.documentElement;
const APPLY = {
  rule: drawZones,
  zones: drawZones,
  dots: (v) => { if (v === 'on') delete root.dataset.points; else root.dataset.points = 'hidden'; },
  theme: (v) => { root.dataset.theme = v; },
  borders: (v) => { if (v === 'none') root.dataset.map = 'plain'; else delete root.dataset.map; },
};
function pick(name, value) {
  picked[name] = value;
  for (const b of document.querySelectorAll(`[data-pick="${name}"] button`)) {
    b.classList.toggle('pressed', b.dataset.value === value);
    b.setAttribute('aria-pressed', String(b.dataset.value === value));
  }
  APPLY[name](value);
}
for (const seg of document.querySelectorAll('[data-pick]')) {
  for (const b of seg.querySelectorAll('button')) b.onclick = () => pick(seg.dataset.pick, b.dataset.value);
}
for (const [name, value] of Object.entries(picked)) pick(name, value);
$('#km').oninput = drawZones;
$('#px').oninput = drawZones;
new ResizeObserver(drawZones).observe($('#stage'));
drawZones();
