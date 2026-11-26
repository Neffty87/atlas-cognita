// Home page sketch, round 2 (2026-11-26): Plate. See home.html. Real data
// (the world set and the log the server reads); the settings are the
// game's own (src/settings.js), so a change here shows in the game too.

import { readKey } from '../src/storage.js';
import { loadSet, placesInScope, scopeOf } from '../src/sets.js';
import { createStore } from '../src/store.js';
import { readLog, localParts } from '../src/history.js';
import { applyFilter, summary, byPlace } from '../src/stats.js';
import { loadSettings, saveSettings, applySettings } from '../src/settings.js';
import { pct, num } from '../src/ui.js';

const $ = (s, root = document) => root.querySelector(s);
const d3 = window.d3;
const DOTS = ['none', 'capitals', 'cities', 'both'];
const WORLD_CENTRE = 10;   // the World scope's centre longitude (places.json)
const KM = 6371;

// ----- data -----

const set = await loadSet('world');
const places = placesInScope(set, 'world');
const placeById = new Map(places.map((p) => [p.id, p]));
let lines = [];
try { lines = await createStore().loadEvents(); } catch { /* no log: the page shows zeros */ }
const log = readLog(lines, { scopeSizes: Object.fromEntries(set.scopes.map((s) => [s.id, placesInScope(set, s.id).length])) });
const today = localParts(Date.now()).day;
const sum = summary(log.asks, log.rounds, today);
const placeStats = byPlace(applyFilter(log, set, {}).asks, places);   // Countries, click: as the stats page
const rateOf = (id) => placeStats.get(id)?.rate ?? null;
const N = { today: sum.today.asks, streak: sum.streak.current, days: sum.daysPlayed, total: log.asks.length };

// The region last picked on the menu (atlas-cognita.where), if it's a World one.
const lastScope = (() => {
  const [s, sc] = (readKey('where') || '').split(':');
  return s === 'world' && sc && sc !== 'world' && scopeOf(set, sc) ? scopeOf(set, sc) : null;
})();
const inLast = new Set(lastScope ? placesInScope(set, lastScope.id).map((p) => p.id) : []);

// Dots: every capital (a country with several has several), and the 75
// cities. With both, a city that is also a capital is drawn once.
const capitals = set.capitalTargets.filter((t) => t.askable)
  .map((t) => ({ name: t.capital.name, of: t.name, at: t.capital.at, kind: 'capital' }));
const cities = set.cities.map((c) => ({ name: c.name, of: set.byId.get(c.country)?.name ?? '', at: c.at, kind: 'city' }));
const nearAny = (p, list) => list.some((q) => d3.geoDistance(p.at, q.at) * KM < 25);
const DOT_LISTS = {
  none: [],
  capitals,
  cities,
  both: [...capitals, ...cities.filter((c) => !nearAny(c, capitals))],
};

// Shapes thinned for drawing (every second point; small rings whole).
function thin(f, k) {
  const ring = (r) => (r.length <= 12 ? r : r.filter((_, i) => i % k === 0 || i === r.length - 1));
  const g = f.geometry;
  const coordinates = g.type === 'Polygon' ? g.coordinates.map(ring) : g.coordinates.map((p) => p.map(ring));
  return { ...f, geometry: { ...g, coordinates } };
}
const drawn = set.shapes.features.map((f) => thin(f, 2));
const lakes = (set.lakes?.features ?? []).map((f) => thin(f, 2));
const graticule = d3.geoGraticule10();
const sphere = { type: 'Sphere' };

// ----- colours, read from the tokens (canvas can't use var()) -----

const probe = document.createElement('i');
probe.hidden = true;
document.body.append(probe);
function resolve(css) {
  probe.style.color = '';
  probe.style.color = css;
  return getComputedStyle(probe).color;
}
// Recall: the stats page's red → yellow → green, by the first-try rate.
function recallCss(r) {
  return r < 0.5
    ? `color-mix(in oklab, var(--recall-mid) ${Math.round(r * 200)}%, var(--recall-lo))`
    : `color-mix(in oklab, var(--recall-hi) ${Math.round((r - 0.5) * 200)}%, var(--recall-mid))`;
}
let C = {};
function readColours() {
  const v = (name) => resolve(`var(${name})`);
  C = {
    sea: v('--map-sea'), land: v('--map-land'), hover: v('--map-land-hover'), other: v('--map-other'),
    border: v('--map-border'), grat: v('--map-graticule'), tick: v('--map-tick'), look: v('--look-here'),
    point: v('--map-point'), pointHover: v('--map-point-hover'), pointRing: v('--map-point-ring'),
    recall: Array.from({ length: 101 }, (_, i) => resolve(recallCss(i / 100))),
  };
}

// ----- settings: the game's own -----

let view = applySettings(loadSettings());
readColours();
const TOGGLE_GROUPS = [
  ['Map', [['outlines', 'Country outlines'], ['graticule', 'Latitude/longitude lines'], ['latLabels', 'Latitude labels'], ['lonLabels', 'Longitude labels']]],
  ['Colours', [['muted', 'Muted colours']]],
  ['Tracking', [['trackingPaused', 'Pause tracking']]],
];
function settingsPanel() {
  const box = document.createElement('div');
  box.className = 'panel home-settings';
  box.id = 'home-settings';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Settings');
  box.innerHTML = `
    <div class="setting"><div class="muted">Theme</div>
      <div class="seg">${[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]
        .map(([v, l]) => `<button data-theme-pick="${v}">${l}</button>`).join('')}</div></div>
    ${TOGGLE_GROUPS.map(([h, ts]) => `<div class="setting"><div class="muted">${h}</div>
      ${ts.map(([id, l]) => `<button class="check" data-toggle="${id}">${l}</button>`).join('')}</div>`).join('')}`;
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.themePick) change({ theme: b.dataset.themePick });
    if (b?.dataset.toggle) change({ [b.dataset.toggle]: !view[b.dataset.toggle] });
  });
  return box;
}
function syncSettings() {
  for (const b of document.querySelectorAll('[data-theme-pick], #dev [data-dev="theme"] button')) {
    const on = (b.dataset.themePick ?? b.dataset.value) === view.theme;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
  }
  for (const b of document.querySelectorAll('[data-toggle]')) b.setAttribute('aria-pressed', String(view[b.dataset.toggle]));
}
function change(c) {
  view = applySettings({ ...view, ...c });
  saveSettings(view);
  readColours();
  syncSettings();
  plate?.redraw();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColours(); plate?.redraw(); });

const big3 = (n) => String(n).padStart(3, '0');
const deg = (v, pos, neg) => `${Math.abs(Math.round(v))}°${v > 0 ? pos : v < 0 ? neg : ''}`;

// A canvas that fills its box at the screen's pixel density.
function fitCanvas(canvas) {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: r.width, h: r.height };
}

// Peeks: values that ease towards a target each frame (hovering or focusing an entry).
function easer(keys) {
  const now = Object.fromEntries(keys.map((k) => [k, 0]));
  const want = { ...now };
  return {
    now, want,
    step() {
      let moving = false;
      for (const k of keys) {
        const d = want[k] - now[k];
        if (Math.abs(d) < 0.01) now[k] = want[k];
        else { now[k] += d * 0.14; moving = true; }
      }
      return moving;
    },
  };
}

// =====================================================================
// the plate
// =====================================================================

function mountPlate(root) {
  root.innerHTML = `
    <div class="plate">
      <canvas aria-hidden="true"></canvas>
      <div class="plate-tr" aria-label="So far">
        <div class="plate-num">${big3(N.today)}</div>
        <div class="caption">asked today</div>
        <div class="plate-facts">${N.streak}-day streak<br>${num(N.days)} day${N.days === 1 ? '' : 's'} played<br>${num(N.total)} asked in all</div>
      </div>
      <div class="plate-bl">
        <h1 class="plate-title">Atlas Cognita</h1>
        <nav class="plate-nav" aria-label="Atlas Cognita">
          <a class="entry" href="../index.html" data-peek="play"><span class="no">01</span><span class="name">Play</span></a>
          <a class="entry" href="../stats.html" data-peek="stats"><span class="no">02</span><span class="name">Stats</span></a>
          <button class="entry" data-peek="settings" aria-expanded="false" aria-controls="home-settings"><span class="no">03</span><span class="name">Settings</span></button>
          <a class="entry" href="info.html" data-peek="info"><span class="no">04</span><span class="name">Info</span></a>
        </nav>
      </div>
      <div class="readout"></div>
    </div>`;
  const box = $('.plate', root);
  const canvas = $('canvas', box);

  // Settings: the panel sits right after its button, so Tab goes from
  // Settings into it and on to Info; Esc (or Settings again) closes it.
  const setBtn = $('[data-peek="settings"]', box);
  const panel = settingsPanel();
  panel.hidden = true;
  setBtn.after(panel);
  const openSettings = (open, { focus = false } = {}) => {
    panel.hidden = !open;
    setBtn.setAttribute('aria-expanded', String(open));
    setBtn.classList.toggle('open', open);
    if (open && focus) panel.querySelector('button.pressed, button')?.focus();
  };
  setBtn.addEventListener('click', (e) => openSettings(panel.hidden, { focus: e.detail === 0 }));   // detail 0: Enter or Space
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) { openSettings(false); setBtn.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !e.target.closest('#home-settings, [data-peek="settings"], #dev')) openSettings(false);
  });
  syncSettings();

  const ease = easer(['play', 'stats', 'settings', 'info']);
  for (const e of box.querySelectorAll('[data-peek]')) {
    const k = e.dataset.peek;
    const on = () => { ease.want[k] = 1; };
    const off = () => { ease.want[k] = 0; };
    e.addEventListener('mouseenter', on); e.addEventListener('mouseleave', off);
    e.addEventListener('focus', on); e.addEventListener('blur', off);
  }

  const projection = d3.geoEqualEarth().rotate([-WORLD_CENTRE, 0]);
  let ctx, w, h, path, hovered = null, hoveredDot = null, dirty = true, shown = [];
  let keepClear = [];   // the title's and the entries' boxes: no degrees behind them
  const clear = (x, y) => !keepClear.some((r) => x > r.left - 40 && x < r.right + 20 && y > r.top - 8 && y < r.bottom + 8);

  function fit() {
    ({ ctx, w, h } = fitCanvas(canvas));
    // The whole world in the window, a little in from the edges for the degrees.
    projection.fitExtent([[22, 14], [w - 22, h - 22]], sphere);
    path = d3.geoPath(projection, ctx);
    keepClear = [$('.plate-title', box), $('.plate-nav', box)].map((e) => e.getBoundingClientRect());
    dirty = true;
  }

  function draw() {
    ctx.fillStyle = C.sea; ctx.fillRect(0, 0, w, h);
    ctx.beginPath(); path(graticule); ctx.strokeStyle = C.grat;
    ctx.lineWidth = 0.5 + ease.now.settings * 0.6; ctx.stroke();
    const { stats, play } = ease.now;
    for (const f of drawn) {
      const askable = placeById.has(f.id);
      ctx.beginPath(); path(f);
      ctx.fillStyle = f.id === hovered ? C.hover : askable ? C.land : C.other;
      ctx.fill();
      const r = askable ? rateOf(f.id) : null;
      if (stats > 0 && r !== null) { ctx.globalAlpha = stats; ctx.fillStyle = C.recall[Math.round(r * 100)]; ctx.fill(); }
      if (play > 0 && inLast.has(f.id)) { ctx.globalAlpha = play * 0.55; ctx.fillStyle = C.look; ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    ctx.beginPath(); for (const f of drawn) path(f);
    ctx.strokeStyle = C.border; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.beginPath(); for (const f of lakes) path(f); ctx.fillStyle = C.sea; ctx.fill();
    drawDots();
    ticks();
  }

  // The game's dot: a circle lighter than the land with a darker edge,
  // bigger and lighter when the mouse is on it.
  function drawDots() {
    shown = DOT_LISTS[dots].map((d) => ({ ...d, xy: projection(d.at) })).filter((d) => d.xy);
    ctx.lineWidth = 1; ctx.strokeStyle = C.pointRing;
    for (const d of shown) {
      const big = hoveredDot && d.name === hoveredDot.name && d.of === hoveredDot.of;
      ctx.beginPath(); ctx.arc(d.xy[0], d.xy[1], 2.8 * (big ? 1.8 : 1.2), 0, 2 * Math.PI);
      ctx.fillStyle = big ? C.pointHover : C.point; ctx.fill(); ctx.stroke();
    }
  }

  // Degrees round the map's own edge (it doesn't fill every window):
  // latitudes at the left end of each parallel, longitudes under the
  // map's flat bottom, where each meridian meets the pole line.
  function ticks() {
    ctx.font = '10px "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = C.tick;
    if (view.latLabels) {
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      for (let lat = -75; lat <= 75; lat += 15) {
        const [x, y] = projection([WORLD_CENTRE - 179.999, lat]);   // the parallel's left end
        const at = Math.max(28, x - 5);
        if (y > 10 && clear(at, y)) ctx.fillText(deg(lat, 'N', 'S'), at, y);
      }
    }
    if (view.lonLabels) {
      const bottom = projection([WORLD_CENTRE, -90])[1];
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';
      for (let l = -150; l <= 180; l += 30) {
        const lon = ((l - WORLD_CENTRE + 540) % 360) - 180 + WORLD_CENTRE;   // keep each one on the map
        const [x] = projection([lon === WORLD_CENTRE + 180 ? lon - 0.001 : lon, -90]);
        const y = Math.min(h - 14, bottom + 6);
        if (clear(x, y + 5)) ctx.fillText(deg(l > 180 ? l - 360 : l, 'E', 'W'), x, y);
      }
    }
    ctx.textAlign = 'left';
  }

  function frame() {
    const easing = ease.step();
    if (!dirty && !easing) return;
    draw();
    dirty = false;
  }

  // Under the mouse: the dot (if one is within reach), else the country,
  // and the latitude and longitude.
  const readout = $('.readout', box);
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    const xy = [e.clientX - r.left, e.clientY - r.top];
    const ll = projection.invert(xy);
    const onEarth = ll && Number.isFinite(ll[0]) && d3.geoContains(sphere, ll);
    let near = null, best = 8;
    for (const d of shown) {
      const dist = Math.hypot(d.xy[0] - xy[0], d.xy[1] - xy[1]);
      if (dist < best) { best = dist; near = d; }
    }
    const f = !near && onEarth ? drawn.find((x) => placeById.has(x.id) && d3.geoContains(x, ll)) : null;
    if (near !== hoveredDot || (f?.id ?? null) !== hovered) dirty = true;
    hoveredDot = near; hovered = f?.id ?? null;
    if (!onEarth) { readout.textContent = ''; return; }
    const p = f && placeById.get(f.id), s = p && placeStats.get(p.id);
    const what = near ? ` · ${near.name}, ${near.of}${near.kind === 'capital' ? ' (capital)' : ''}`
      : p ? ` · ${p.name}` + (s?.asked ? ` · ${pct(s.rate)} first try` : '') : '';
    readout.textContent = `${deg(ll[1], 'N', 'S')} ${deg(ll[0], 'E', 'W')}${what}`;
  });
  canvas.addEventListener('mouseleave', () => { hovered = hoveredDot = null; readout.textContent = ''; dirty = true; });

  fit();
  return { frame, resize: fit, redraw: () => { dirty = true; } };
}

// =====================================================================
// switches and the loop
// =====================================================================

const q = new URLSearchParams(location.search);
let dots = DOTS.includes(q.get('dots')) ? q.get('dots') : 'none';
const plate = mountPlate($('#home'));

function setDots(v) {
  dots = v;
  for (const b of document.querySelectorAll('#dev [data-dev="dots"] button')) b.classList.toggle('pressed', b.dataset.value === v);
  const p = new URLSearchParams(location.search);
  p.set('dots', v);
  history.replaceState(null, '', `${location.pathname}?${p}`);
  plate.redraw();
}
for (const b of document.querySelectorAll('#dev [data-dev="dots"] button')) b.onclick = () => setDots(b.dataset.value);
for (const b of document.querySelectorAll('#dev [data-dev="theme"] button')) b.onclick = () => change({ theme: b.dataset.value });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const i = ['1', '2', '3', '4'].indexOf(e.key);
  if (i >= 0) setDots(DOTS[i]);
  if (e.key === 't' || e.key === 'T') change({ theme: view.theme === 'dark' ? 'light' : 'dark' });
});
let resizeT = 0;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => plate.resize(), 120); });
function loop() { plate.frame(); requestAnimationFrame(loop); }
setDots(dots);
syncSettings();
requestAnimationFrame(loop);
window.home = { setDots, N, log, get dots() { return dots; } };
