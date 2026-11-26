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
const PLAY_LOOKS = ['regions', 'last'];   // hovering Play: every region at once, or the one last picked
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
const N = { today: sum.today.asks, days: sum.daysPlayed, total: log.asks.length };

// The region last picked on the menu (atlas-cognita.where), if it's a World one.
const lastScope = (() => {
  const [s, sc] = (readKey('where') || '').split(':');
  return s === 'world' && sc && sc !== 'world' && scopeOf(set, sc) ? scopeOf(set, sc) : null;
})();
const inLast = new Set(lastScope ? placesInScope(set, lastScope.id).map((p) => p.id) : []);

// The regions a round can be played in (one scope each), each with a spot
// for its name (by hand: the middle of a scope's frame is often sea).
const LABEL_AT = { europe: [22, 53], asia: [95, 45], africa: [20, 6], 'north-america': [-100, 45], 'south-america': [-60, -14], oceania: [134, -25] };
const REGIONS = set.scopes.filter((s) => s.regions?.length === 1)
  .map((s) => ({ id: s.regions[0], name: s.name, label: LABEL_AT[s.regions[0]] ?? s.view[0] }));
// A colour each, none of them the answers' green and reds or the blue.
const REGION_HUE = { europe: 300, asia: 55, africa: 95, 'north-america': 235, 'south-america': 170, oceania: 345 };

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
// The land that decides where the map is centred: pieces of at least about
// 40,000 km² (Cuba, Hokkaido and Tasmania count; Hawaii and Fiji don't).
const bigLand = [];
for (const f of drawn) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const p of polys) {
    if (d3.geoArea({ type: 'Polygon', coordinates: p }) < 1e-3) continue;
    p[0].forEach((pt, i) => { if (i % 4 === 0) bigLand.push(pt); });
  }
}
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
    ink: v('--ink'), paper: v('--paper'),
    regions: Object.fromEntries(Object.entries(REGION_HUE).map(([id, hue]) =>
      [id, resolve(`color-mix(in oklab, oklch(0.72 0.13 ${hue}) 55%, var(--map-land))`)])),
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
      <div class="plate-map">
        <canvas aria-hidden="true"></canvas>
        <div class="plate-tr" aria-label="So far">
          <div class="plate-num">${big3(N.today)}</div>
          <div class="caption">asked today</div>
          <div class="plate-facts">${num(N.days)} day${N.days === 1 ? '' : 's'} played<br>${num(N.total)} asked in all</div>
        </div>
        <div class="plate-bl">
          <h1 class="plate-title">Atlas Cognita</h1>
          <nav class="plate-nav" aria-label="Atlas Cognita">
            <a class="entry" href="../index.html" data-peek="play" data-key="1"><span class="no">01</span><span class="name">Play</span></a>
            <a class="entry" href="../stats.html" data-peek="stats" data-key="2"><span class="no">02</span><span class="name">Stats</span></a>
            <button class="entry" data-peek="settings" data-key="3" aria-expanded="false" aria-controls="home-settings"><span class="no">03</span><span class="name">Settings</span></button>
            <a class="entry" href="info.html" data-peek="info" data-key="4"><span class="no">04</span><span class="name">Info</span></a>
          </nav>
        </div>
      </div>
      <div class="plate-bar"><span class="readout"></span></div>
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
  setBtn.addEventListener('click', (e) => openSettings(panel.hidden, { focus: e.detail === 0 }));   // detail 0: Enter, Space or its number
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

  const projection = d3.geoEqualEarth();
  let ctx, w, h, path, hovered = null, hoveredDot = null, dirty = true, shown = [], centre = WORLD_CENTRE;
  let keepClear = [];   // the title's and the entries' boxes: no degrees behind them
  const clear = (x, y) => !keepClear.some((r) => x > r.left - 40 && x < r.right + 20 && y > r.top - 8 && y < r.bottom + 8);

  function fit() {
    ({ ctx, w, h } = fitCanvas(canvas));
    // The zoom it had while it drifted (round 1): the world fills the
    // window's height (poles cut a little), so the sides run off it...
    projection.rotate([0, 0]).fitSize([w, h], sphere);
    const [[x0, y0], [x1, y1]] = d3.geoPath(projection).bounds(sphere);
    projection.scale(projection.scale() * Math.max(w / (x1 - x0), h / (y1 - y0)) * 1.04).translate([w / 2, h / 2]);
    // ...and it is turned so the big land sits in the middle: the open
    // Pacific is cut off evenly on both sides (small islands may go).
    centre = bestCentre();
    projection.rotate([-centre, 0]);
    path = d3.geoPath(projection, ctx);
    const mr = canvas.getBoundingClientRect();
    keepClear = [$('.plate-title', box), $('.plate-nav', box)].map((e) => {
      const r = e.getBoundingClientRect();
      return { left: r.left - mr.left, right: r.right - mr.left, top: r.top - mr.top, bottom: r.bottom - mr.top };
    });
    dirty = true;
  }
  // The turn that leaves the least big land off the window's sides (then,
  // of those, the one with the land most evenly placed): what's cut off is
  // open Pacific, not Alaska or Japan.
  function bestCentre() {
    let best = WORLD_CENTRE, bestScore = Infinity;
    for (let c = -40; c <= 40; c += 1) {
      projection.rotate([-c, 0]);
      let off = 0, lo = Infinity, hi = -Infinity;
      for (const pt of bigLand) {
        const x = projection(pt)[0];
        if (x < 0 || x > w) off += 1;
        else { if (x < lo) lo = x; if (x > hi) hi = x; }
      }
      const score = off * 1000 + Math.abs(lo - (w - hi));
      if (score < bestScore) { bestScore = score; best = c; }
    }
    window.home && (window.home.centre = best);
    return best;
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
      if (play > 0) {
        if (playLook === 'regions' && askable) { ctx.globalAlpha = play; ctx.fillStyle = C.regions[placeById.get(f.id).region]; ctx.fill(); }
        if (playLook === 'last' && inLast.has(f.id)) { ctx.globalAlpha = play * 0.55; ctx.fillStyle = C.look; ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    ctx.beginPath(); for (const f of drawn) path(f);
    ctx.strokeStyle = C.border; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.beginPath(); for (const f of lakes) path(f); ctx.fillStyle = C.sea; ctx.fill();
    drawDots();
    if (play > 0 && playLook === 'regions') regionNames(play);
    ticks();
  }

  // All regions at once: each in its own colour, its name on it.
  function regionNames(a) {
    ctx.globalAlpha = a;
    ctx.font = '600 12px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = C.paper; ctx.fillStyle = C.ink;
    for (const reg of REGIONS) {
      const p = projection(reg.label);
      if (!p) continue;
      const t = reg.name.toUpperCase().split('').join(String.fromCharCode(8202));   // hair spaces: letter-spaced like the captions
      ctx.strokeText(t, p[0], p[1]); ctx.fillText(t, p[0], p[1]);
    }
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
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

  // Degrees along the left and bottom edges of the map, as in the game.
  function ticks() {
    ctx.font = '10px "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = C.tick;
    if (view.latLabels) {
      ctx.textBaseline = 'middle';
      for (let lat = -75; lat <= 75; lat += 15) {
        const y = projection([centre, lat])[1];   // parallels are straight: any longitude
        if (y > 12 && y < h - 20 && clear(6, y)) ctx.fillText(deg(lat, 'N', 'S'), 6, y);
      }
    }
    if (view.lonLabels) {
      const latB = projection.invert([w / 2, h - 8])[1];
      ctx.textBaseline = 'alphabetic';
      for (let l = -180; l < 180; l += 30) {
        const p = projection([l, latB]);
        if (p && p[0] > 34 && p[0] < w - 40 && clear(p[0] + 3, h - 10)) ctx.fillText(deg(l, 'E', 'W'), p[0] + 3, h - 6);
      }
    }
  }

  function frame() {
    const easing = ease.step();
    if (!dirty && !easing) return;
    draw();
    dirty = false;
  }

  // Under the mouse: the latitude and longitude, in the bar (and the
  // country, or the dot, lights up on the map).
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
    readout.textContent = onEarth ? `${deg(ll[1], 'N', 'S')} ${deg(ll[0], 'E', 'W')}` : '';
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
let playLook = PLAY_LOOKS.includes(q.get('play')) ? q.get('play') : 'regions';
const plate = mountPlate($('#home'));

function setParam(name, v) {
  const p = new URLSearchParams(location.search);
  p.set(name, v);
  history.replaceState(null, '', `${location.pathname}?${p}`);
}
function pressDev(name, v) {
  for (const b of document.querySelectorAll(`#dev [data-dev="${name}"] button`)) b.classList.toggle('pressed', b.dataset.value === v);
}
function setDots(v) { dots = v; pressDev('dots', v); setParam('dots', v); plate.redraw(); }
function setPlayLook(v) { playLook = v; pressDev('play', v); setParam('play', v); plate.redraw(); }
for (const b of document.querySelectorAll('#dev [data-dev="dots"] button')) b.onclick = () => setDots(b.dataset.value);
for (const b of document.querySelectorAll('#dev [data-dev="play"] button')) b.onclick = () => setPlayLook(b.dataset.value);
for (const b of document.querySelectorAll('#dev [data-dev="theme"] button')) b.onclick = () => change({ theme: b.dataset.value });

// 1-4 pick the entry with that number, as a click would; T flips the theme (sketch only).
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
  const entry = document.querySelector(`.entry[data-key="${e.key}"]`);
  if (entry) { e.preventDefault(); entry.focus(); entry.click(); }
  if (e.key === 't' || e.key === 'T') change({ theme: view.theme === 'dark' ? 'light' : 'dark' });
});
let resizeT = 0;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => plate.resize(), 120); });
function loop() { plate.frame(); requestAnimationFrame(loop); }
setDots(dots);
setPlayLook(playLook);
syncSettings();
requestAnimationFrame(loop);
window.home = { setDots, setPlayLook, N, log, get dots() { return dots; } };
