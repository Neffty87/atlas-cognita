// Sketches for the map's fit and for small island countries (2026-11-18).
// Not the game: a comparison page. It reuses the game's map code and look.
//
//   Now  the game today: each region's box fitted whole.
//   A    fit to what's asked: the main part of each asked country (not
//        Alaska, not French Guiana), cut to the region's box, fills the
//        screen. Open sea and big countries may run off the edges. On the
//        World map the edge can move into the empty Pacific.
//   B    A + inset panels: fixed boxes with their own zoom (Caribbean,
//        Pacific). On the World map, the Pacific inset lets the main map
//        leave the Pacific islands out of its fit.
//   C    A + a zoom circle for each small island country, tied to the map
//        (it follows zoom and drag); circles push each other apart.
//   D    A + a magnifier: hold Shift (or keep it on) and a lens follows
//        the mouse; clicks inside it count.
//
// A tiny quiz runs on top so each can be tried: "Click on X".

import { createMap, MAP_SETTINGS, mainPart } from '../src/map.js';
import { loadSet, scopeOf, placesInScope } from '../src/sets.js';

const $ = (sel) => document.querySelector(sel);
const set = await loadSet('world');
const featureById = new Map(set.shapes.features.map((f) => [f.id, f]));

// Island countries small enough to be dots somewhere.
const ISLANDS = new Set([
  'ATG', 'BHS', 'BRB', 'DMA', 'GRD', 'JAM', 'KNA', 'LCA', 'TTO', 'VCT',  // Caribbean
  'CPV', 'STP', 'COM', 'MUS', 'SYC',                                     // Africa
  'MDV', 'BHR', 'SGP', 'MLT',                                            // Asia, Europe
  'FJI', 'KIR', 'MHL', 'FSM', 'NRU', 'PLW', 'WSM', 'SLB', 'TON', 'TUV', 'VUT',  // Oceania
]);

// B: inset panels per region. box: [[west, south], [east, north]];
// at: where on the screen (CSS offsets); crop: leave its places out of
// the main map's fit.
const INSETS = {
// Placed on open sea at a 1280 × 680 map (measured, not by eye).
  world: [
    { name: 'Caribbean', box: [[-86, 9.5], [-59, 27.5]], at: { left: 16, top: 180 }, size: [220, 200] },
    { name: 'Pacific islands', box: [[130, -23], [-168, 16]], at: { left: 16, bottom: 16 }, size: [420, 250], crop: true },
  ],
  'north-america': [
    { name: 'Lesser Antilles', box: [[-63.4, 11.6], [-59.2, 17.9]], at: { right: 16, bottom: 16 }, size: [210, 290] },
  ],
  oceania: [
    { name: 'Micronesia', box: [[133, -1.5], [173.5, 15]], at: { left: 16, bottom: 16 }, size: [300, 140] },
    { name: 'Fiji, Tuvalu, Tonga, Samoa', box: [[176, -22.5], [-170.5, -5.5]], at: { right: 16, bottom: 16 }, size: [250, 290] },
  ],
};

const FIT_PAD = { top: 100, right: 16, bottom: 16, left: 16 };  // clear of the question and the counter
const CALLOUT = 58;   // C: circle size, px
const LENS = { r: 95, mag: 5 };

// ----- state (remembered in this browser) -----

const KEY = 'geo-trainer.sketch-islands';
let state = { sketch: 'a', scope: 'world', seam: true, hard: false, islandsOnly: true, dark: false };
try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* defaults */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* not kept */ } }

// ----- maps -----

const main = createMap($('#map'), { places: set.places, shapes: set.shapes });
main.onClick((id) => picked(id));
let extraMaps = [];   // insets, callout circles and the lens: all get the same marks

// The places, and the shapes near a lon/lat box (so small maps stay light).
function near([[w, s], [e, n]], margin = 4) {
  if (e < w) e += 360;
  const keep = set.shapes.features.filter((f) => {
    const [[a, b], [c, d]] = d3.geoBounds(f);
    if (d < s - margin || b > n + margin) return false;
    const spans = c < a ? [[a, c + 360]] : [[a, c]];
    return spans.some(([x0, x1]) => [-360, 0, 360].some((o) => x1 + o >= w - margin && x0 + o <= e + margin));
  });
  const ids = new Set(keep.map((f) => f.id));
  return { places: set.places.filter((p) => ids.has(p.id)), shapes: { type: 'FeatureCollection', features: keep } };
}

function smallMap(container, box, padding = 6) {
  const m = createMap(container, { ...near(box), settings: { ...MAP_SETTINGS, padding } });
  let [[w], [e]] = box;
  if (e < w) e += 360;
  m.setView({ center: (w + e) / 2, view: box });
  m.onClick((id) => picked(id));
  return m;
}

// ----- views -----

function askedIds(scope) { return placesInScope(set, scope.id).map((p) => p.id); }

// The longitude of the widest stretch with no asked country's main part:
// putting the map's edge there keeps every group of countries in one piece.
function seamCenter(ids) {
  const spans = [];
  for (const id of ids) {
    const [[a], [c]] = d3.geoBounds(mainPart(featureById.get(id)));
    if (c < a) { spans.push([a, 180], [-180, c]); } else spans.push([a, c]);
  }
  spans.sort((p, q) => p[0] - q[0]);
  let best = { gap: -1, at: 0 }, reach = spans[0][1];
  for (const [a, c] of spans.slice(1)) {
    if (a > reach && a - reach > best.gap) best = { gap: a - reach, at: (a + reach) / 2 };
    reach = Math.max(reach, c);
  }
  const wrap = spans[0][0] + 360 - reach;   // the gap across the date line
  if (wrap > best.gap) best = { gap: wrap, at: reach + wrap / 2 };
  let center = best.at + 180;
  while (center > 180) center -= 360;
  return center;
}

function viewFor(scope) {
  if (state.sketch === 'now') return scope;
  let ids = askedIds(scope);
  if (state.sketch === 'b') {
    const cropped = new Set((INSETS[scope.id] || []).filter((i) => i.crop)
      .flatMap((i) => ids.filter((id) => inBox(set.byId.get(id).anchor, i.box))));
    ids = ids.filter((id) => !cropped.has(id));
  }
  const center = scope.id === 'world' && state.seam ? seamCenter(ids) : scope.center;
  return { ...scope, center, fit: { ids, pad: FIT_PAD } };
}

function inBox([lon, lat], [[w, s], [e, n]]) {
  if (lat < s || lat > n) return false;
  return e >= w ? lon >= w && lon <= e : lon >= w || lon <= e;
}

let currentView = null;

function draw() {
  document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
  if (state.hard) document.documentElement.dataset.map = 'plain';
  else delete document.documentElement.dataset.map;
  for (const b of document.querySelectorAll('[data-sketch]')) b.classList.toggle('pressed', b.dataset.sketch === state.sketch);
  for (const b of document.querySelectorAll('[data-scope]')) b.classList.toggle('pressed', b.dataset.scope === state.scope);
  for (const b of document.querySelectorAll('[data-flag]')) b.classList.toggle('pressed', Boolean(state[b.dataset.flag]));

  const scope = scopeOf(set, state.scope);
  currentView = viewFor(scope);
  clearExtras();
  main.setView(currentView);
  main.setZoomable(Boolean(scope.zoom));
  if (state.sketch === 'b') buildInsets(scope);
  if (state.sketch === 'd') buildLens();
  $('#caption').textContent = CAPTIONS[state.sketch] + ` · ${scope.name}`;
  $('#hint').textContent = main.zoomable ? 'Scroll to zoom, drag to move.' : '';
  overlay();
  nextQuestion();
}

const CAPTIONS = {
  now: 'Now (the game today)',
  a: 'A · fit to what is asked',
  b: 'B · A + inset panels',
  c: 'C · A + zoom circles',
  d: 'D · A + magnifier (hold Shift)',
};

function clearExtras() {
  $('#insets').innerHTML = '';
  $('#callouts').innerHTML = '';
  callouts.clear();
  extraMaps = [];
  $('#lens').hidden = true;
  $('#lens-map').innerHTML = '';
  $('#lens-ring')?.remove();
  lens = null;
}

// ----- B: insets -----

function buildInsets(scope) {
  for (const inset of INSETS[scope.id] || []) {
    const el = document.createElement('div');
    el.className = 'inset';
    Object.assign(el.style, Object.fromEntries(Object.entries(inset.at).map(([k, v]) => [k, v + 'px'])));
    el.style.width = inset.size[0] + 'px';
    el.style.height = inset.size[1] + 'px';
    el.innerHTML = `<div class="caption">${inset.name}</div><div class="inset-map"></div>`;
    $('#insets').appendChild(el);
    extraMaps.push(smallMap(el.querySelector('.inset-map'), inset.box));
  }
}

// ----- C: zoom circles -----

const callouts = new Map();   // id -> { el, map, x, y }

function windowFor(id) {
  const [[a, b], [c, d]] = d3.geoBounds(mainPart(featureById.get(id)));
  const e = c < a ? c + 360 : c;
  const cx = (a + e) / 2, cy = (b + d) / 2;
  const half = Math.max((e - a) * 0.7, (d - b) * 0.7, 0.12);
  return { center: [cx > 180 ? cx - 360 : cx, cy], box: [[cx - half, cy - half], [cx + half, cy + half]].map(([x, y]) => [x > 180 ? x - 360 : x, y]) };
}

function layoutCallouts() {
  if (state.sketch !== 'c') return;
  const asked = new Set(askedIds(scopeOf(set, state.scope)));
  const W = $('#map').clientWidth, H = $('#map').clientHeight;
  const dots = new Set(main.clickTargets().filter((t) => t.via === 'dot' && t.onScreen).map((t) => t.id));
  const nodes = [];
  for (const id of ISLANDS) {
    if (!asked.has(id) || !dots.has(id)) continue;
    const xy = main.project(set.byId.get(id).anchor);
    if (!xy) continue;
    const old = callouts.get(id);
    nodes.push({ id, x0: xy[0], y0: xy[1], x: old ? old.x : xy[0], y: old ? old.y : xy[1] });
  }
  const sim = d3.forceSimulation(nodes)
    .force('x', d3.forceX((d) => d.x0).strength(0.15))
    .force('y', d3.forceY((d) => d.y0).strength(0.15))
    .force('collide', d3.forceCollide(CALLOUT / 2 + 3).iterations(4))
    .stop();
  const r = CALLOUT / 2;
  for (let i = 0; i < 300; i++) {
    sim.tick();
    for (const n of nodes) {   // keep on screen, below the question
      n.x = Math.max(r, Math.min(W - r, n.x));
      n.y = Math.max(FIT_PAD.top, Math.min(H - r, n.y));
    }
  }
  const shown = new Set();
  for (const n of nodes) {
    let c = callouts.get(n.id);
    if (!c) {
      const el = document.createElement('div');
      el.className = 'callout';
      el.style.width = el.style.height = CALLOUT + 'px';
      el.innerHTML = '<div class="inset-map"></div>';
      $('#callouts').appendChild(el);
      c = { el, map: smallMap(el.querySelector('.inset-map'), windowFor(n.id).box, 2) };
      callouts.set(n.id, c);
      extraMaps.push(c.map);
      reapplyMarks(c.map);
    }
    Object.assign(c, { x: n.x, y: n.y, x0: n.x0, y0: n.y0 });
    c.el.style.transform = `translate(${n.x - r}px, ${n.y - r}px)`;
    c.el.hidden = false;
    shown.add(n.id);
  }
  for (const [id, c] of callouts) if (!shown.has(id)) c.el.hidden = true;
}

// ----- D: the magnifier -----

let lens = null, lensOn = false, lastMouse = null;

function buildLens() {
  lens = createMap($('#lens-map'), { places: set.places, shapes: set.shapes });
  lens.setView(currentView);
  lens.onClick((id) => picked(id));
  extraMaps.push(lens);
  const ring = document.createElement('div');
  ring.id = 'lens-ring';
  ring.hidden = true;
  $('#mapwrap').appendChild(ring);
}

function moveLens() {
  const show = Boolean(lens && lensOn && lastMouse);
  $('#lens').hidden = !show;
  if ($('#lens-ring')) $('#lens-ring').hidden = !show;
  if (!show) return;
  const [x, y] = lastMouse;
  const lonLat = main.unproject([x, y]);
  if (!lonLat) { $('#lens').hidden = true; $('#lens-ring').hidden = true; return; }
  lens.lookAt(lonLat, [x, y], main.k * LENS.mag);
  $('#lens').style.clipPath = `circle(${LENS.r}px at ${x}px ${y}px)`;
  const ring = $('#lens-ring');
  ring.style.width = ring.style.height = 2 * LENS.r + 'px';
  ring.style.transform = `translate(${x - LENS.r}px, ${y - LENS.r}px)`;
}

$('#mapwrap').addEventListener('mousemove', (e) => {
  const r = $('#map').getBoundingClientRect();
  lastMouse = [e.clientX - r.left, e.clientY - r.top];
  lensOn = e.shiftKey;
  moveLens();
});
$('#mapwrap').addEventListener('mouseleave', () => { lastMouse = null; moveLens(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Shift') { lensOn = true; moveLens(); } });
document.addEventListener('keyup', (e) => { if (e.key === 'Shift') { lensOn = false; moveLens(); } });

// ----- the overlay: inset boxes on the main map (B), leader lines (C) -----

function overlay() {
  const svg = d3.select('#overlay');
  svg.selectAll('*').remove();
  if (state.sketch === 'b') {
    for (const inset of INSETS[state.scope] || []) {
      let [[w, s], [e, n]] = inset.box;
      if (e < w) e += 360;
      const pts = [];
      for (let i = 0; i <= 20; i++) pts.push([w + (e - w) * i / 20, s]);
      for (let i = 0; i <= 20; i++) pts.push([e, s + (n - s) * i / 20]);
      for (let i = 0; i <= 20; i++) pts.push([e - (e - w) * i / 20, n]);
      for (let i = 0; i <= 20; i++) pts.push([w, n - (n - s) * i / 20]);
      const xy = pts.map(([x, y]) => main.project([x > 180 ? x - 360 : x, y])).filter(Boolean);
      svg.append('path').attr('class', 'box').attr('d', 'M' + xy.map((p) => p.join(',')).join('L') + 'Z');
    }
  }
  if (state.sketch === 'c') {
    for (const c of callouts.values()) {
      if (c.el.hidden) continue;
      const dx = c.x - c.x0, dy = c.y - c.y0, d = Math.hypot(dx, dy);
      if (d <= CALLOUT / 2) continue;
      const ex = c.x - (dx / d) * (CALLOUT / 2), ey = c.y - (dy / d) * (CALLOUT / 2);
      svg.append('line').attr('class', 'leader').attr('x1', c.x0).attr('y1', c.y0).attr('x2', ex).attr('y2', ey);
    }
  }
}

main.onZoom(() => {
  layoutCallouts();
  overlay();
  moveLens();
});

// ----- the quiz -----

let target = null, right = 0, asked = 0, marked = [];

function everyMap() { return [main, ...extraMaps]; }
function markAll(id, cls) { for (const m of everyMap()) m.mark(id, cls); marked.push([id, cls]); }
function clearAll() { for (const m of everyMap()) m.clearMarks(); marked = []; }
function reapplyMarks(m) { for (const [id, cls] of marked) m.mark(id, cls); }

function nextQuestion() {
  clearAll();
  const scope = scopeOf(set, state.scope);
  let pool = placesInScope(set, scope.id);
  const islands = pool.filter((p) => ISLANDS.has(p.id));
  if (state.islandsOnly && islands.length) pool = islands;
  target = pool[Math.floor(Math.random() * pool.length)];
  $('#prompt').innerHTML = `Click on <b>${target.name}</b>`;
  $('#feedback').textContent = '';
  $('#feedback').className = '';
  $('#progress').innerHTML = `<span class="n">${right}</span><span class="of">/${asked}</span>`;
}

function picked(id) {
  if (!target) return;
  if (id === target.id) {
    asked += 1; right += 1;
    markAll(id, 'tint-1');
    $('#feedback').textContent = `Yes: ${target.name}.`;
    target = null;
    setTimeout(nextQuestion, 700);
  } else {
    for (const m of everyMap()) m.flash(id, 'wrong', 900);
    $('#feedback').textContent = `That's ${set.byId.get(id)?.name || id}.`;
    $('#feedback').className = 'wrong';
  }
}

function showMe() {
  if (!target) return;
  asked += 1;
  markAll(target.id, 'reveal');
  main.ensureVisible(target.id);
  $('#feedback').textContent = `${target.name} is here.`;
  $('#feedback').className = 'reveal';
  target = null;
  setTimeout(nextQuestion, 1600);
}

// ----- the switches -----

for (const scope of set.scopes) {
  const b = document.createElement('button');
  b.dataset.scope = scope.id;
  b.textContent = scope.name;
  b.onclick = () => { state.scope = scope.id; save(); draw(); };
  $('#pick-scope').appendChild(b);
}
for (const b of document.querySelectorAll('[data-sketch]')) b.onclick = () => { state.sketch = b.dataset.sketch; save(); draw(); };
for (const b of document.querySelectorAll('[data-flag]')) {
  b.onclick = () => {
    state[b.dataset.flag] = !state[b.dataset.flag];
    save();
    if (b.dataset.flag === 'dark' || b.dataset.flag === 'hard') {
      document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
      if (state.hard) document.documentElement.dataset.map = 'plain'; else delete document.documentElement.dataset.map;
      b.classList.toggle('pressed', Boolean(state[b.dataset.flag]));
    } else draw();
  };
}
$('#next').onclick = showMe;
document.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'n' && !e.repeat) showMe(); });

draw();
window.sketch = { main, state, get extraMaps() { return extraMaps; }, draw, seamCenter, callouts };
