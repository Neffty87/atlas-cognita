// Home page sketch (2026-11-26): three looks for a hub before the menu.
// See home.html for what each is. Real data (the world set and the log the
// server reads); the settings are the game's own (src/settings.js), so a
// change here shows in the game too. Nothing else is saved.

import { readKey } from '../src/storage.js';
import { loadSet, placesInScope, scopeOf } from '../src/sets.js';
import { createStore } from '../src/store.js';
import { readLog, localParts } from '../src/history.js';
import { applyFilter, summary, byPlace } from '../src/stats.js';
import { loadSettings, saveSettings, applySettings } from '../src/settings.js';
import { mainPart } from '../src/map.js';
import { pct, num, esc } from '../src/ui.js';

// Placeholders (Tyler's): the wording of the credit, and the repository
// (there is no remote yet, so the link goes to GitHub itself).
const REPO_URL = 'https://github.com/';
const CREDIT = 'Made by Tyler &amp; Claude';

const $ = (s, root = document) => root.querySelector(s);
const d3 = window.d3;
const VERSIONS = ['a', 'b', 'c'];
const REGION_ORDER = ['europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania'];
const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

// ----- data -----

const set = await loadSet('world');
const places = placesInScope(set, 'world');
const placeById = new Map(places.map((p) => [p.id, p]));
let lines = [];
try { lines = await createStore().loadEvents(); } catch { /* no log: the page shows no numbers */ }
const log = readLog(lines, { scopeSizes: Object.fromEntries(set.scopes.map((s) => [s.id, placesInScope(set, s.id).length])) });
const today = localParts(Date.now()).day;
const sum = summary(log.asks, log.rounds, today);
const click = applyFilter(log, set, {});            // Countries, click: what the stats page shows
const placeStats = byPlace(click.asks, places);
const lately = click.asks.slice(-200);
const N = {
  today: sum.today.asks,
  streak: sum.streak.current,
  days: sum.daysPlayed,
  since: sum.firstDay,
  lately: lately.length ? lately.filter((a) => a.firstTry).length / lately.length : null,
  seen: [...placeStats.values()].filter((p) => p.asked).length,
  places: places.length,
};
const rateOf = (id) => placeStats.get(id)?.rate ?? null;

// The region last picked on the menu (atlas-cognita.where), if it's a World one.
const lastScope = (() => {
  const [s, sc] = (readKey('where') || '').split(':');
  return s === 'world' && sc && sc !== 'world' && scopeOf(set, sc) ? scopeOf(set, sc) : null;
})();
const inLast = new Set(lastScope ? placesInScope(set, lastScope.id).map((p) => p.id) : []);

// Shapes thinned for the drawings that move (every third point; small rings whole).
function thin(f, k) {
  const ring = (r) => (r.length <= 12 ? r : r.filter((_, i) => i % k === 0 || i === r.length - 1));
  const g = f.geometry;
  const coordinates = g.type === 'Polygon' ? g.coordinates.map(ring) : g.coordinates.map((p) => p.map(ring));
  return { ...f, geometry: { ...g, coordinates } };
}
const drawn = set.shapes.features.map((f) => thin(f, 3));
const lakes = (set.lakes?.features ?? []).map((f) => thin(f, 2));
const graticule = d3.geoGraticule10();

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
    border: v('--map-border'), grat: v('--map-graticule'), tick: v('--map-tick'),
    ink: v('--ink'), inkMid: v('--ink-mid'), rule: v('--rule'), paper: v('--paper'), look: v('--look-here'),
    recall: Array.from({ length: 101 }, (_, i) => resolve(recallCss(i / 100))),
  };
}
const recallColour = (r) => C.recall[Math.round(r * 100)];

// ----- settings: the game's own -----

let view = applySettings(loadSettings());
readColours();
const TOGGLE_GROUPS = [
  ['Map', [['outlines', 'Country outlines'], ['graticule', 'Latitude/longitude lines'], ['latLabels', 'Latitude labels'], ['lonLabels', 'Longitude labels']]],
  ['Colours', [['muted', 'Muted colours']]],
  ['Tracking', [['trackingPaused', 'Pause tracking']]],
];
function settingsPanel(extraClass = '') {
  const box = document.createElement('div');
  box.className = `panel home-settings ${extraClass}`;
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
  current?.redraw?.();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColours(); current?.redraw?.(); });

const creditHtml = (cls = '') => `<p class="credit ${cls}">${CREDIT} · <a href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a></p>`;
const big3 = (n) => String(n).padStart(3, '0');
const deg = (v, pos, neg) => `${Math.abs(Math.round(v))}°${v > 0 ? pos : v < 0 ? neg : ''}`;
function dayName(day) {
  if (!day) return '–';
  return new Date(day + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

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

// Peeks: values that ease towards a target each frame (hovering an entry).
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
function peekOn(root, ease) {
  for (const e of root.querySelectorAll('[data-peek]')) {
    const k = e.dataset.peek;
    const on = () => { ease.want[k] = 1; };
    const off = () => { ease.want[k] = 0; };
    e.addEventListener('mouseenter', on); e.addEventListener('mouseleave', off);
    e.addEventListener('focus', on); e.addEventListener('blur', off);
  }
}

// One land fill per place: the land (or a territory's grey), Recall over it
// as `stats` rises, the last region in blue as `play` rises.
function fillPlace(ctx, path, f, { stats = 0, play = 0, hovered = null }) {
  const askable = placeById.has(f.id);
  ctx.beginPath(); path(f);
  ctx.fillStyle = f.id === hovered ? C.hover : askable ? C.land : C.other;
  ctx.fill();
  const r = askable ? rateOf(f.id) : null;
  if (stats > 0 && r !== null) { ctx.globalAlpha = stats; ctx.fillStyle = recallColour(r); ctx.fill(); }
  if (play > 0 && inLast.has(f.id)) { ctx.globalAlpha = play * 0.55; ctx.fillStyle = C.look; ctx.fill(); }
  ctx.globalAlpha = 1;
}

// =====================================================================
// A · Plate: the world drifting under the title
// =====================================================================

function mountPlate(root) {
  root.innerHTML = `
    <div class="plate">
      <div class="plate-map"><canvas></canvas></div>
      <div class="plate-tr" aria-label="Today">
        <div class="plate-num">${big3(N.today)}</div>
        <div class="caption">asked today</div>
        <div class="plate-facts">${N.lately === null ? 'no rounds yet' : `${pct(N.lately)} first try lately`}<br>${N.streak}-day streak</div>
      </div>
      <div class="plate-bl">
        <div class="caption">Plate I · The world · Equal Earth</div>
        <h1 class="plate-title">Atlas Cognita</h1>
        <nav class="plate-nav">
          <a class="entry" href="../index.html" data-peek="play"><span class="no">01</span><span class="name">Play</span>
            <span class="hint">${lastScope ? `last time: ${esc(lastScope.name)}` : 'pick a quiz and a region'}</span></a>
          <a class="entry" href="../stats.html" data-peek="stats"><span class="no">02</span><span class="name">Stats</span>
            <span class="hint">${N.seen} of ${N.places} asked · the map in Recall colours</span></a>
          <button class="entry" data-peek="settings" aria-expanded="false"><span class="no">03</span><span class="name">Settings</span>
            <span class="hint">theme, the map, tracking</span></button>
        </nav>
      </div>
      <div class="plate-bar"><span class="readout"></span>${creditHtml()}</div>
    </div>`;
  const plate = $('.plate', root);
  const canvas = $('canvas', plate);
  const panel = settingsPanel('plate-settings');
  panel.hidden = true;
  $('.plate-nav', plate).append(panel);
  const setBtn = $('[data-peek="settings"]', plate);
  setBtn.onclick = () => { panel.hidden = !panel.hidden; setBtn.setAttribute('aria-expanded', String(!panel.hidden)); setBtn.classList.toggle('open', !panel.hidden); };
  syncSettings();

  const ease = easer(['play', 'stats', 'settings']);
  peekOn(plate, ease);
  const projection = d3.geoEqualEarth();
  const sphere = { type: 'Sphere' };
  let ctx, w, h, path, lon = -10, hovered = null, dirty = true, last = 0;

  function fit() {
    ({ ctx, w, h } = fitCanvas(canvas));
    projection.rotate([lon, 0]).fitSize([w, h], sphere);
    const [[x0, y0], [x1, y1]] = d3.geoPath(projection).bounds(sphere);
    // Cover the window (the sides drift in and out of view), poles cut a little.
    const k = Math.max(w / (x1 - x0), h / (y1 - y0)) * 1.04;
    projection.scale(projection.scale() * k).translate([w / 2, h / 2]);
    path = d3.geoPath(projection, ctx);
    dirty = true;
  }

  function draw() {
    ctx.fillStyle = C.sea; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 0.5;
    ctx.beginPath(); path(graticule); ctx.strokeStyle = C.grat; ctx.globalAlpha = 1 + ease.now.settings * 1.5; ctx.stroke();
    ctx.globalAlpha = 1;
    const o = { stats: ease.now.stats, play: ease.now.play, hovered };
    for (const f of drawn) fillPlace(ctx, path, f, o);
    ctx.beginPath(); for (const f of drawn) path(f);
    ctx.strokeStyle = C.border; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.beginPath(); for (const f of lakes) path(f); ctx.fillStyle = C.sea; ctx.fill();
    ticks();
  }

  // Degrees along the left and bottom edges, as in the game.
  function ticks() {
    ctx.font = '10px "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = C.tick;
    if (view.latLabels) {
      ctx.textBaseline = 'middle';
      for (let lat = -60; lat <= 75; lat += 15) {
        const p = projection([-lon, lat]);   // parallels are straight: any longitude
        if (!p || p[1] < 70 || p[1] > h - 200) continue;   // not under the numbers or the title
        ctx.fillText(deg(lat, 'N', 'S'), 6, p[1]);
      }
    }
    if (view.lonLabels) {
      const latB = projection.invert([w / 2, h - 6])?.[1] ?? -60;
      ctx.textBaseline = 'alphabetic';
      for (let l = -180; l < 180; l += 30) {
        const p = projection([l, latB]);
        if (!p || p[0] < 460 || p[0] > w - 30) continue;   // clear of the title
        ctx.fillText(deg(l, 'E', 'W'), p[0] + 3, h - 6);
      }
    }
  }

  function frame(t) {
    const dt = last ? Math.min(100, t - last) : 0;
    const easing = ease.step();
    if (motionOK()) { lon += dt * 0.0012; dirty = true; }    // about 1.2° a second: once round in 5 minutes
    last = t;
    if (!dirty && !easing) return;
    projection.rotate([lon, 0]);
    draw();
    dirty = false;
  }

  const readout = $('.readout', plate);
  canvas.parentElement.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    const ll = projection.invert([e.clientX - r.left, e.clientY - r.top]);
    if (!ll || !Number.isFinite(ll[0])) { readout.textContent = ''; hovered = null; return; }
    const f = drawn.find((x) => placeById.has(x.id) && d3.geoContains(x, ll));
    hovered = f?.id ?? null;
    const p = f && placeById.get(f.id);
    const s = p && placeStats.get(p.id);
    readout.textContent = `${deg(ll[1], 'N', 'S')} ${deg(ll[0], 'E', 'W')}` + (p ? ` · ${p.name}` + (s?.asked ? ` · ${pct(s.rate)} first try` : '') : '');
    dirty = true;
  });
  canvas.parentElement.addEventListener('mouseleave', () => { hovered = null; readout.textContent = ''; dirty = true; });

  fit();
  return { frame, resize: fit, redraw: () => { dirty = true; } };
}

// =====================================================================
// B · Contents: a line globe beside a table of contents
// =====================================================================

function mountContents(root) {
  root.innerHTML = `
    <div class="contents">
      <figure class="globe">
        <canvas></canvas>
        <figcaption class="caption"><span class="centre"></span> · drag to turn</figcaption>
      </figure>
      <section class="toc-col">
        <div class="caption">A geography notebook</div>
        <h1 class="toc-title">Atlas Cognita</h1>
        <h2 class="caption toc-h">Contents</h2>
        <ol class="toc">
          <li><a class="toc-row" href="../index.html" data-peek="play"><span class="roman">I</span><span class="label">Play</span><span class="leader"></span><span class="page">01</span></a>
            <p class="sub">Countries, capitals, flags and cities; a region, or the whole world.${lastScope ? ` Last time: ${esc(lastScope.name)}.` : ''}</p></li>
          <li><a class="toc-row" href="../stats.html" data-peek="stats"><span class="roman">II</span><span class="label">Stats</span><span class="leader"></span><span class="page">02</span></a>
            <p class="sub">${N.seen} of ${N.places} countries asked${N.lately === null ? '' : `, ${pct(N.lately)} right first try lately`}.</p></li>
          <li><button class="toc-row" data-peek="settings" aria-expanded="false"><span class="roman">III</span><span class="label">Settings</span><span class="leader"></span><span class="page">03</span></button>
            <p class="sub">The theme, what the map shows, and tracking.</p>
            <div class="toc-settings" hidden></div></li>
        </ol>
        <table class="ledger" aria-label="So far">
          <tr><th>Today</th><td>${num(N.today)} asked</td></tr>
          <tr><th>Streak</th><td>${N.streak} day${N.streak === 1 ? '' : 's'}</td></tr>
          <tr><th>Days played</th><td>${N.days}</td></tr>
          <tr><th>Since</th><td>${dayName(N.since)}</td></tr>
        </table>
        <footer class="colophon"><span class="caption">Colophon</span>${creditHtml('inline')}</footer>
      </section>
    </div>`;
  const box = $('.contents', root);
  const canvas = $('canvas', box);
  const holder = $('.toc-settings', box);
  holder.append(settingsPanel('toc-panel'));
  const setBtn = $('[data-peek="settings"]', box);
  setBtn.onclick = () => { holder.hidden = !holder.hidden; setBtn.setAttribute('aria-expanded', String(!holder.hidden)); setBtn.classList.toggle('open', !holder.hidden); };
  syncSettings();

  const ease = easer(['play', 'stats', 'settings']);
  peekOn(box, ease);
  const projection = d3.geoOrthographic().clipAngle(90);
  let ctx, w, h, path, r, lam = -20, phi = -22, dirty = true, last = 0, drag = null;
  const target = lastScope ? [-lastScope.center, -(lastScope.view[0][1] + lastScope.view[1][1]) / 2] : null;

  function fit() {
    ({ ctx, w, h } = fitCanvas(canvas));
    r = Math.min(w, h) / 2 - 26;
    projection.scale(r).translate([w / 2, h / 2]);
    path = d3.geoPath(projection, ctx);
    dirty = true;
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    // The ring: a degree every 5°, longer every 30°, fixed like a stand's.
    ctx.strokeStyle = C.inkMid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let a = 0; a < 360; a += 5) {
      const t = (a * Math.PI) / 180, l = a % 30 === 0 ? 9 : 4;
      ctx.moveTo(cx + Math.cos(t) * (r + 6), cy + Math.sin(t) * (r + 6));
      ctx.lineTo(cx + Math.cos(t) * (r + 6 + l), cy + Math.sin(t) * (r + 6 + l));
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, 2 * Math.PI); ctx.strokeStyle = C.rule; ctx.stroke();

    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = C.sea; ctx.fill();
    ctx.beginPath(); path(graticule); ctx.strokeStyle = C.grat; ctx.lineWidth = 0.6; ctx.stroke();
    const o = { stats: ease.now.stats, play: ease.now.play };
    for (const f of drawn) fillPlace(ctx, path, f, o);
    ctx.beginPath(); for (const f of drawn) path(f); ctx.strokeStyle = C.border; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.beginPath(); for (const f of lakes) path(f); ctx.fillStyle = C.sea; ctx.fill();
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.stroke();
    $('.centre', box).textContent = `Centre ${deg(-lam, 'E', 'W')} ${deg(-phi, 'N', 'S')}`;
  }

  function frame(t) {
    const dt = last ? Math.min(100, t - last) : 0;
    last = t;
    const easing = ease.step();
    if (drag) { /* the hand turns it */ }
    else if (ease.want.play && target) {          // Play: turn to the region last picked
      const dl = ((target[0] - lam + 540) % 360) - 180;
      lam += dl * 0.08; phi += (target[1] - phi) * 0.08;
      dirty = dirty || Math.abs(dl) > 0.05;
    } else if (motionOK()) { lam += dt * 0.006; phi += (-22 - phi) * 0.02; dirty = true; }   // 6° a second
    if (!dirty && !easing) return;
    projection.rotate([lam, phi]);
    draw();
    dirty = false;
  }

  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    lam += (e.clientX - drag.x) * 0.35;
    phi = Math.max(-70, Math.min(70, phi - (e.clientY - drag.y) * 0.35));
    drag = { x: e.clientX, y: e.clientY };
    dirty = true;
  });
  const end = () => { drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  fit();
  return { frame, resize: fit, redraw: () => { dirty = true; } };
}

// =====================================================================
// C · Specimens: every country on its own, coloured by Recall
// =====================================================================

// A country's silhouette, in a 100 × 100 box: its biggest piece and the
// pieces near it (the United States without Alaska and Hawaii, France
// without Guiana), on an equal-area projection centred on it. A scatter of
// small islands (the Maldives, Kiribati) would be specks, so where the
// biggest piece is small beside the whole group, it is drawn alone.
const silhouettes = new Map();
function silhouette(f) {
  if (silhouettes.has(f.id)) return silhouettes.get(f.id);
  const main = mainPart(f);
  const c = d3.geoCentroid(main);
  const fitted = (geometry) => {
    const feat = { type: 'Feature', geometry };
    return [feat, d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[12, 12], [88, 88]], feat)];
  };
  let [feat, proj] = fitted(main.geometry);
  if (f.geometry.type === 'MultiPolygon') {
    const near = f.geometry.coordinates.filter((p) => d3.geoDistance(d3.geoCentroid({ type: 'Polygon', coordinates: p }), c) < 0.5);
    const [gFeat, gProj] = fitted({ type: 'MultiPolygon', coordinates: near.length ? near : [main.geometry.coordinates] });
    const [[x0, y0], [x1, y1]] = d3.geoPath(gProj).bounds(main);
    if (Math.max(x1 - x0, y1 - y0) >= 22) [feat, proj] = [gFeat, gProj];
  }
  const d = d3.geoPath(proj).digits(1)(feat);
  silhouettes.set(f.id, d);
  return d;
}
const SHORT = { 'north-america': 'N. America', 'south-america': 'S. America' };

function mountSpecimens(root) {
  const byRegion = REGION_ORDER.map((reg) => ({
    reg, scope: set.scopes.find((s) => s.regions?.length === 1 && s.regions[0] === reg),
    places: places.filter((p) => p.region === reg).sort((a, b) => a.name.localeCompare(b.name)),
  }));
  const shapeOf = new Map(set.shapes.features.map((f) => [f.id, f]));
  const tile = (p) => {
    const r = rateOf(p.id);
    const fill = r === null ? '' : ` style="--fill:${recallCss(r)}"`;
    return `<div class="sp${r === null ? ' unseen' : ''}" data-id="${p.id}"><svg viewBox="0 0 100 100" aria-hidden="true"><path${fill} d="${silhouette(shapeOf.get(p.id))}"/></svg><span class="sp-name">${esc(p.name)}</span></div>`;
  };
  const lead = 'Each country, coloured by how often you get it first try.';
  root.innerHTML = `
    <div class="specimens">
      <div class="sp-grid">
        <div class="hub hub-title"><h1>Atlas Cognita</h1>
          <p class="readout">${lead}</p>
          <div class="key"><span class="key-bar"></span><span>first try: rarely → always</span><span class="key-grey"></span><span>not asked yet</span></div></div>
        <a class="hub hub-play" href="../index.html"><span class="hub-big">Play</span><span class="caption">${lastScope ? `last: ${esc(lastScope.name)}` : 'the menu'} ›</span></a>
        <a class="hub hub-stats" href="../stats.html"><span class="hub-num">${N.lately === null ? '–' : pct(N.lately)}</span><span class="caption">first try ›</span></a>
        <div class="hub hub-today"><span class="hub-num">${big3(N.today)}</span><span class="caption">today</span></div>
        <button class="hub hub-settings" aria-expanded="false"><span class="hub-word">Settings</span><span class="caption">theme · map</span></button>
        ${byRegion.map(({ reg, scope, places: ps }) => `
          <a class="sp-region" href="../index.html?set=world&play=${scope.id}" title="Play ${esc(scope.name)}">
            <span class="caption">${esc(SHORT[reg] ?? scope.name)}</span><span class="sp-count">${ps.length}</span><span class="sp-go">play ›</span></a>
          ${ps.map(tile).join('')}`).join('')}
        <div class="hub hub-credit">${creditHtml()}</div>
      </div>
    </div>`;
  const box = $('.specimens', root);
  const grid = $('.sp-grid', box);
  const panel = settingsPanel('sp-settings');
  panel.hidden = true;
  box.append(panel);
  const setBtn = $('.hub-settings', box);
  setBtn.onclick = () => {
    panel.hidden = !panel.hidden;
    setBtn.setAttribute('aria-expanded', String(!panel.hidden));
    setBtn.classList.toggle('open', !panel.hidden);
    const b = setBtn.getBoundingClientRect();
    panel.style.left = Math.min(b.left, innerWidth - 300) + 'px';
    panel.style.top = (b.bottom + 6) + 'px';
  };
  syncSettings();

  const readout = $('.readout', box);
  grid.addEventListener('mouseover', (e) => {
    const t = e.target.closest('.sp');
    if (!t) return;
    const p = placeById.get(t.dataset.id), s = placeStats.get(p.id);
    readout.innerHTML = `<b>${esc(p.name)}</b> · ${esc(p.subregion ?? '')}<br>` + (s.asked
      ? `asked ${s.asked} · ${pct(s.rate)} first try` + (s.clickedInstead[0] ? ` · mixed up with ${esc(set.byId.get(s.clickedInstead[0].id)?.name ?? '?')}` : '')
      : 'not asked yet');
  });
  grid.addEventListener('mouseleave', () => { readout.textContent = lead; });

  // The cell size: as big as lets every tile fit the window.
  function fit() {
    const cells = grid.children.length + 11 + 3 + 1 + 1 + 1 + 1;   // the hubs' extra cells (title 4×3, play 2×2, four 2×1s)
    const W = box.clientWidth - 24, H = box.clientHeight - 24;
    let s = 30;
    for (let size = 140; size >= 30; size -= 1) {
      const cols = Math.floor((W + 1) / (size + 1));
      if (cols < 6) continue;
      const rows = Math.ceil(cells / cols) + 1;
      if (rows * (size + 1) <= H) { s = size; break; }
    }
    const cols = Math.max(6, Math.floor((W + 1) / (s + 1)));
    grid.style.setProperty('--cell', s + 'px');
    grid.style.gridTemplateColumns = `repeat(${cols}, var(--cell))`;
    grid.classList.toggle('small', s < 64);
  }
  fit();
  return { resize: fit };
}

// =====================================================================
// switching
// =====================================================================

const MOUNT = { a: mountPlate, b: mountContents, c: mountSpecimens };
let current = null;
let version = VERSIONS.includes(new URLSearchParams(location.search).get('v')) ? new URLSearchParams(location.search).get('v') : 'a';

function show(v) {
  version = v;
  const root = $('#home');
  root.dataset.v = v;
  root.replaceChildren();
  current = MOUNT[v](root);
  for (const b of document.querySelectorAll('#dev [data-dev="v"] button')) b.classList.toggle('pressed', b.dataset.value === v);
  const q = new URLSearchParams(location.search);
  q.set('v', v);
  history.replaceState(null, '', `${location.pathname}?${q}`);
}

for (const b of document.querySelectorAll('#dev [data-dev="v"] button')) b.onclick = () => show(b.dataset.value);
for (const b of document.querySelectorAll('#dev [data-dev="theme"] button')) b.onclick = () => change({ theme: b.dataset.value });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const i = ['1', '2', '3'].indexOf(e.key);
  if (i >= 0) show(VERSIONS[i]);
  if (e.key === 't' || e.key === 'T') change({ theme: view.theme === 'dark' ? 'light' : 'dark' });
});
let resizeT = 0;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => current?.resize?.(), 120); });
function loop(t) { current?.frame?.(t); requestAnimationFrame(loop); }
show(version);
syncSettings();
requestAnimationFrame(loop);
window.home = { show, get version() { return version; }, N, log };
