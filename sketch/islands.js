// Sketches for the map's fit and for small island countries (2026-11-18).
// Not the game: a comparison page. It reuses the game's map code and look.
//
// Round 1 (Tyler's verdicts in docs/decisions.md, "Map fit and islands"):
//   Now  the game today: each region's box fitted whole.
//   A    fit to what's asked (main part of each asked country).
//   B    A + inset panels.  C  A + zoom circles.  D  A + magnifier (Shift).
// Round 2: E and F are presets of three parts, each switchable:
//   fit      boxes  Now's region boxes; World fitted to its countries' main parts
//            tight  every region fitted to its countries' main parts
//   zoom     key    Space zooms to the predefined area under the mouse; Space
//                   again, or the right answer, zooms back out
//            scroll free scroll-zoom and drag in every region
//            off    as the game (World scrolls, regions don't)
//   islands  marks  every island of a small island country is marked, inside a
//                   soft outline that is its click area
//            frames magnified square frames tied to the map: a cluster shares
//                   one frame, a spread-out country gets its own
//            dots   as the game
//   E = boxes + key + marks.   F = tight + scroll + frames.
// Round 4: G = panels, after a version Tyler got elsewhere (Island Preview):
//   Now's fit; region views only (North America: Eastern Caribbean;
//   Oceania: South Pacific and Equatorial Pacific, both at once); no dots,
//   title, degree labels or frame inside a panel, only a dashed edge that
//   matches the dashed box marking its area on the main map; small islands
//   enlarged in place a little (capped); the main map keeps its dots; a
//   button (I) hides the panels.
// The Tune panel changes the zoom rule, the marks and the frames.
//
// A tiny quiz runs on top so each can be tried: "Click on X".

import { createMap, MAP_SETTINGS, mainPart } from '../src/map.js';
import { loadSet, scopeOf, placesInScope } from '../src/sets.js';

const $ = (sel) => document.querySelector(sel);
const set = await loadSet('world');
const featureById = new Map(set.shapes.features.map((f) => [f.id, f]));
const askable = set.places.filter((p) => p.askable);

// Island countries small enough to be dots somewhere.
const ISLANDS = new Set([
  'ATG', 'BHS', 'BRB', 'DMA', 'GRD', 'JAM', 'KNA', 'LCA', 'TTO', 'VCT',  // Caribbean
  'CPV', 'STP', 'COM', 'MUS', 'SYC',                                     // Africa
  'MDV', 'BHR', 'SGP', 'MLT',                                            // Asia, Europe
  'FJI', 'KIR', 'MHL', 'FSM', 'NRU', 'PLW', 'WSM', 'SLB', 'TON', 'TUV', 'VUT',  // Oceania
]);

// B: inset panels per region (round 1). Placed on open sea at a 1280 × 680
// map (measured, not by eye).
const INSETS = {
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

// E: zoom areas. Every point on the map belongs to one: the smallest box
// that holds it, or else the nearest. [[west, south], [east, north]].
const ZOOM_AREAS = [
  ['Eastern Caribbean', [[-67.5, 9.8], [-59, 19]]],
  ['Greater Antilles and Bahamas', [[-85.5, 17], [-67.5, 27.5]]],
  ['Central America', [[-93, 7], [-77, 18.5]]],
  ['Mexico', [[-118, 14], [-86, 33]]],
  ['USA and Canada', [[-130, 24], [-52, 72]]],
  ['Alaska and Yukon', [[-170, 52], [-130, 72]]],
  ['Northern South America', [[-82, -6], [-50, 13]]],
  ['Middle South America', [[-82, -35], [-34, -6]]],
  ['Southern Cone', [[-76, -56], [-52, -35]]],
  ['Cape Verde', [[-26, 14], [-22, 18]]],
  ['West African coast', [[-18, 4], [3, 17]]],
  ['Gulf of Guinea', [[0, -6], [16, 14]]],
  ['Sahara and North Africa', [[-18, 17], [37, 38]]],
  ['Horn and East Africa', [[28, -12], [52, 18]]],
  ['Central Africa', [[12, -14], [32, 10]]],
  ['Southern Africa', [[11, -35], [41, -14]]],
  ['Western Indian Ocean', [[41, -26], [60, -3]]],
  ['Iberia', [[-10, 35.5], [4, 44]]],
  ['Benelux and the Alps', [[-6, 42], [17, 54]]],
  ['Italy and Malta', [[6, 35.5], [19, 47]]],
  ['British Isles and the North', [[-25, 49], [32, 72]]],
  ['Central and Eastern Europe', [[12, 44], [41, 60]]],
  ['Balkans', [[13, 39], [30, 47]]],
  ['Levant and Cyprus', [[32, 29], [38, 37]]],
  ['Caucasus', [[38, 38], [51, 44]]],
  ['Gulf states', [[46, 22], [57, 31]]],
  ['Middle East', [[25, 12], [63, 42]]],
  ['Central Asia', [[46, 35], [88, 56]]],
  ['South Asia', [[60, -1], [98, 37]]],
  ['Mainland Southeast Asia', [[92, 5], [110, 29]]],
  ['Maritime Southeast Asia', [[95, -11], [141, 21]]],
  ['East Asia', [[100, 18], [146, 54]]],
  ['Russia and the North', [[30, 45], [180, 78]]],
  ['Australia and New Zealand', [[112, -48], [179, -9]]],
  ['Melanesia', [[140, -23], [171, -1]]],
  ['Micronesia', [[130, 0], [175, 16]]],
  ['Fiji, Tonga, Samoa, Tuvalu', [[176, -22.5], [-170, -5]]],
  ['Central Pacific', [[-175, -12], [-148, 6]]],
].map(([name, box]) => ({ name, box }));

// F: frame groups. A cluster shares one frame; a spread-out country gets its own.
const FRAME_GROUPS = [
  ['ATG', 'KNA', 'DMA', 'LCA', 'VCT', 'GRD', 'BRB', 'TTO'],
  ['BHS'], ['JAM'], ['CPV'], ['STP'], ['COM'], ['MUS'], ['SYC'], ['MDV'], ['BHR'], ['SGP'], ['MLT'],
  ['PLW'], ['FSM'], ['MHL'], ['NRU'], ['KIR'], ['FJI', 'TON', 'WSM', 'TUV'], ['VUT'], ['SLB'],
].map((ids) => ({ ids }));

// G: panels per region. Each is shaped to its own box (so each has its own
// zoom; panels aren't compared with each other). box: the area it shows;
// at: which corner; width: [smallest px, % of the window, largest px];
// enlarge: × the Tune enlargement for this panel. Placed on open sea (or
// Australia's west edge and Hawaii, which Tyler doesn't mind), measured
// at 1280 and 1900 px wide.
const PANELS = {
  'north-america': [
    // Eastern Caribbean, Puerto Rico and east: taller than wide, with sea
    // round the islands; big, since the Pacific has room (Tyler).
    { box: [[-68.4, 9.1], [-58.3, 19.6]], at: { left: 16, bottom: 16 }, width: [300, 27, 470] },
  ],
  // Oceania in three (Tyler, round 7). enlargeById: × for one country.
  oceania: [
    // Palau and Micronesia: a long strip, bottom-left.
    // (round 8: a little less tall, less enlarged)
    { box: [[133.2, 4.5], [164, 10.2]], at: { left: 16, bottom: 16 }, width: [300, 30, 500], enlarge: 2.4 },
    // Marshall Islands, Nauru, Kiribati's Gilbert Islands: above the strip, a little less enlarged.
    { box: [[159.8, -3.6], [177.8, 15.2]], at: { left: 16 }, above: 0, width: [190, 15, 260], enlarge: 1.9 },
    // Vanuatu, Fiji, Tuvalu, Tonga, Samoa, bottom-right: 1.2 × the area in a
    // 1.2 × bigger panel (same zoom, more sea round them). Tuvalu enlarged
    // more; Vanuatu and Samoa less than before.
    { box: [[162.25, -26.35], [-167.25, -1.55]], at: { right: 16, bottom: 16 }, width: [300, 26.4, 456],
      enlarge: 1.4, enlargeById: { TUV: 2.2 } },
  ],
};

const PRESETS = {
  e: { fit: 'boxes', zoom: 'key', islands: 'marks' },
  f: { fit: 'tight', zoom: 'scroll', islands: 'frames' },
};

const TUNE_DEFAULTS = {
  zoomTarget: 20,    // px: zoom in until this many of the area's countries are at least this big
  zoomShare: 75,     // %: ... this share of them
  zoomMax: 16,       // the most a zoom may magnify
  zoomMs: 250,       // animation
  zoomWhole: true,   // never zoom past what fits the whole area
  showAreas: false,  // draw every zoom area's box
  hullPad: 6,        // px of outline around a country's islands
  markR: 0,          // px: a mark on each island (0: none, Tyler 2026-11-18)
  frameTarget: 20,   // px: magnify a frame until its countries reach this
  frameMax: 170,     // px: largest side of a frame
  frameMin: 56,      // px: smallest side
  panelSize: 100,    // G: % of each panel's planned size
  panelZoom: 1,      // G: 1 = the preview's areas; 2 = half as wide (twice the zoom)
  enlargeTo: 6,      // G: px: a small island is enlarged towards this size...
  enlargeMax: 2,     // G: ... but never more than this many times (1 = not at all)
  panelBuffer: 14,   // G: px: a click this close to an island in a panel counts
  panelLine: true,   // G: a line round each panel
  naZoom: 1.15,      // G: North America's main map, zoomed this much more than Now...
  naShiftX: -5,      // ... moved this % of the width (minus: left)...
  naShiftY: -6,      // ... and this % of the height (minus: up), so Panama stays
};

const FIT_PAD = { top: 100, right: 16, bottom: 16, left: 16 };  // A–D: clear of the question
const SMALL_PAD = { top: 16, right: 16, bottom: 16, left: 16 };  // E, F: the question may overlap the sea
const CALLOUT = 58;   // C: circle size, px
const LENS = { r: 95, mag: 5 };

// ----- state (remembered in this browser) -----

const KEY = 'geo-trainer.sketch-islands';
let state = { sketch: 'e', scope: 'world', seam: false, hard: false, islandsOnly: true, dark: false, panels: true, outlines: false,
              ...PRESETS.e, tune: { ...TUNE_DEFAULTS } };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  state = { ...state, ...saved, tune: { ...TUNE_DEFAULTS, ...(saved?.tune || {}) } };
  if (state.tune.markR === 1.8) state.tune.markR = 0;   // round 2's default; Tyler didn't like the marks
  if (state.tune.panelBuffer === 10) state.tune.panelBuffer = 14;   // round 7: a little wider (Tyler)
} catch { /* defaults */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* not kept */ } }
const isEF = () => state.sketch === 'e' || state.sketch === 'f';
const dim = (name) => (isEF() ? state[name] : null);

// ----- maps -----

const main = createMap($('#map'), { places: set.places, shapes: set.shapes });
main.onClick((id) => picked(id));
let extraMaps = [];   // insets, callouts, frames, the lens: all get the same marks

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

function smallMap(container, box, padding = 6, { dots = true, bufferPx = 0 } = {}) {
  const settings = { ...MAP_SETTINGS, padding, ...(dots ? {} : { dotBelowPx: 0 }) };
  const m = createMap(container, { ...near(box, 12), settings });
  let [[w], [e]] = box;
  if (e < w) e += 360;
  m.setView({ center: (w + e) / 2, view: box });
  m.onClick((under, ev, xy) => picked(m.resolveClick(under, xy, { bufferPx, askableOnly: true }).id));
  return m;
}

// ----- views -----

function askedIds(scope) { return placesInScope(set, scope.id).map((p) => p.id); }

// The longitude of the widest stretch with no asked country's main part.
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
  const wrap = spans[0][0] + 360 - reach;
  if (wrap > best.gap) best = { gap: wrap, at: reach + wrap / 2 };
  let center = best.at + 180;
  while (center > 180) center -= 360;
  return center;
}

function viewFor(scope) {
  const ids = askedIds(scope);
  // G: Now's region boxes; World fitted to its countries, centred (the
  // question may overlap the map).
  if (state.sketch === 'g') {
    if (scope.id === 'world') return { ...scope, fit: { ids, pad: SMALL_PAD } };
    // North America: a little left and closer; Canada and Alaska may slip off the top (Tyler).
    if (scope.id === 'north-america') {
      const t = state.tune;
      return { ...scope, nudge: { k: t.naZoom, dx: t.naShiftX / 100, dy: t.naShiftY / 100 } };
    }
    return scope;
  }
  if (isEF()) {
    if (state.fit === 'boxes' && scope.id !== 'world') return scope;
    return { ...scope, fit: { ids, pad: SMALL_PAD } };
  }
  if (state.sketch === 'now') return scope;
  let fitIds = ids;
  if (state.sketch === 'b') {
    const cropped = new Set((INSETS[scope.id] || []).filter((i) => i.crop)
      .flatMap((i) => ids.filter((id) => inBox(set.byId.get(id).anchor, i.box))));
    fitIds = ids.filter((id) => !cropped.has(id));
  }
  const center = scope.id === 'world' && state.seam ? seamCenter(fitIds) : scope.center;
  return { ...scope, center, fit: { ids: fitIds, pad: FIT_PAD } };
}

function inBox([lon, lat], [[w, s], [e, n]]) {
  if (lat < s || lat > n) return false;
  return e >= w ? lon >= w && lon <= e : lon >= w || lon <= e;
}

let currentView = null;

function applyLook() {
  document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
  document.documentElement.toggleAttribute('data-panel-edges', Boolean(state.tune.panelLine));
  // Country outlines: the game's own setting (Settings > Map), off here by default (Tyler, round 8).
  if (state.outlines) document.documentElement.removeAttribute('data-outlines');
  else document.documentElement.setAttribute('data-outlines', 'off');
  if (state.hard) document.documentElement.dataset.map = 'plain';
  else delete document.documentElement.dataset.map;
}

function draw() {
  applyLook();
  for (const b of document.querySelectorAll('[data-sketch]')) b.classList.toggle('pressed', b.dataset.sketch === state.sketch);
  for (const b of document.querySelectorAll('[data-scope]')) b.classList.toggle('pressed', b.dataset.scope === state.scope);
  for (const b of document.querySelectorAll('[data-flag]')) b.classList.toggle('pressed', Boolean(state[b.dataset.flag]));
  for (const b of document.querySelectorAll('[data-dim]')) b.classList.toggle('pressed', state[b.dataset.dim] === b.dataset.val);
  $('#dims').hidden = !isEF();
  $('[data-flag="seam"]').hidden = isEF() || state.sketch === 'g';
  $('[data-flag="panels"]').hidden = state.sketch !== 'g';

  const scope = scopeOf(set, state.scope);
  currentView = viewFor(scope);
  clearExtras();
  zoomedFrom = null;
  $('#map').classList.toggle('marks-on', dim('islands') === 'marks');
  main.setView(currentView);
  main.setZoomable(Boolean(scope.zoom) || dim('zoom') === 'scroll');
  if (state.sketch === 'b') buildInsets(scope);
  if (state.sketch === 'd') buildLens();
  if (state.sketch === 'g' && state.panels) buildPanels(scope);
  if (dim('islands') === 'frames') buildFrames();
  $('#caption').textContent = captionFor() + ` · ${scope.name}`;
  $('#hint').textContent = dim('zoom') === 'key' ? 'Space: zoom to this area (again: back).'
    : main.zoomable ? 'Scroll to zoom, drag to move.' : '';
  afterZoom();
  nextQuestion();
}

const CAPTIONS = {
  now: 'Now (the game today)',
  a: 'A · fit to what is asked',
  b: 'B · A + inset panels',
  c: 'C · A + zoom circles',
  d: 'D · A + magnifier (hold Shift)',
  g: 'G · panels (I: hide or show)',
};
function captionFor() {
  if (!isEF()) return CAPTIONS[state.sketch];
  const p = PRESETS[state.sketch];
  const changed = ['fit', 'zoom', 'islands'].some((k) => state[k] !== p[k]);
  return `${state.sketch.toUpperCase()}${changed ? ' (changed)' : ''} · fit ${state.fit}, zoom ${state.zoom}, islands ${state.islands}`;
}

function clearExtras() {
  $('#insets').innerHTML = '';
  $('#callouts').innerHTML = '';
  $('#frames').innerHTML = '';
  $('#marks').innerHTML = '';
  $('#panels').innerHTML = '';
  panels = [];
  callouts.clear();
  frames = [];
  extraMaps = [];
  $('#lens').hidden = true;
  $('#lens-map').innerHTML = '';
  $('#lens-ring')?.remove();
  lens = null;
}

// Everything drawn on top of the map is redrawn once a zoom or drag has
// finished. While it moves, the drawn layers just follow (onMove), which
// costs almost nothing.
function afterZoom() {
  layoutCallouts();
  layoutFrames();
  drawMarks();
  overlay();
  moveLens();
}
main.onZoomEnd(afterZoom);
main.onZoom(onMove);

// The transform that takes what was drawn at `a` to where it belongs at `b`.
function between(a, b) {
  const s = b.k / a.k;
  return { x: b.x - a.x * s, y: b.y - a.y * s, k: s };
}

function onMove(t) {
  for (const el of [$('#marks'), $('#overlay')]) {
    const g = el.querySelector(':scope > g.follow');
    if (!g || !el.drawnAt) continue;
    const r = between(el.drawnAt, t);
    g.setAttribute('transform', `translate(${r.x},${r.y}) scale(${r.k})`);
  }
  moveLens();
}

// A layer of an svg that follows the main map between redraws.
function followRoot(svgEl) {
  const sel = d3.select(svgEl);
  sel.selectAll('*').remove();
  svgEl.drawnAt = main.transform;
  return sel.append('g').attr('class', 'follow');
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

// ----- C: zoom circles (round 1) -----

const callouts = new Map();   // id -> { el, map, x, y }

function windowFor(id) {
  const [[a, b], [c, d]] = d3.geoBounds(mainPart(featureById.get(id)));
  const e = c < a ? c + 360 : c;
  const cx = (a + e) / 2, cy = (b + d) / 2;
  const half = Math.max((e - a) * 0.7, (d - b) * 0.7, 0.12);
  return { box: [[cx - half, cy - half], [cx + half, cy + half]].map(([x, y]) => [x > 180 ? x - 360 : x, y]) };
}

function dotsNow(m = main) {
  return new Set(m.clickTargets().filter((t) => t.via === 'dot').map((t) => t.id));
}

function layoutCallouts() {
  if (state.sketch !== 'c') return;
  const asked = new Set(askedIds(scopeOf(set, state.scope)));
  const [W, H] = main.size;
  const dots = new Set(main.clickTargets().filter((t) => t.via === 'dot' && t.onScreen).map((t) => t.id));
  const nodes = [];
  for (const id of ISLANDS) {
    if (!asked.has(id) || !dots.has(id)) continue;
    const xy = main.project(set.byId.get(id).anchor);
    if (!xy) continue;
    const old = callouts.get(id);
    nodes.push({ id, x0: xy[0], y0: xy[1], x: old ? old.x : xy[0], y: old ? old.y : xy[1], r: CALLOUT / 2 });
  }
  spread(nodes, W, H, 0.15);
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
    c.el.style.transform = `translate(${n.x - n.r}px, ${n.y - n.r}px)`;
    c.el.hidden = false;
    shown.add(n.id);
  }
  for (const [id, c] of callouts) if (!shown.has(id)) c.el.hidden = true;
}

// Push boxes (nodes with x0, y0 home, r size) apart, keeping them on screen
// and below the question.
function spread(nodes, W, H, pull) {
  const sim = d3.forceSimulation(nodes)
    .force('x', d3.forceX((d) => d.x0).strength(pull))
    .force('y', d3.forceY((d) => d.y0).strength(pull))
    .force('collide', d3.forceCollide((d) => d.r + 3).iterations(4))
    .stop();
  for (let i = 0; i < 300; i++) {
    sim.tick();
    for (const n of nodes) {
      const rx = n.w ? n.w / 2 : n.r, ry = n.h ? n.h / 2 : n.r;
      n.x = Math.max(rx + 2, Math.min(W - rx - 2, n.x));
      n.y = Math.max(Math.max(ry + 2, 96), Math.min(H - ry - 2, n.y));
    }
  }
}

// ----- D: the magnifier (round 1) -----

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
  lensOn = e.shiftKey && state.sketch === 'd';
  moveLens();
});
$('#mapwrap').addEventListener('mouseleave', () => { lastMouse = null; moveLens(); });

// ----- E: zoom to the area under the mouse (Space) -----

let zoomedFrom = null;   // the zoom to go back to, while zoomed in
let zoomedArea = null;

function boxPoints([[w, s], [e, n]], steps = 12) {
  if (e < w) e += 360;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const lon = w + ((e - w) * i) / steps, lat = s + ((n - s) * i) / steps;
    pts.push([lon, s], [lon, n], [w, lat], [e, lat]);
  }
  return pts.map(([x, y]) => [x > 180 ? x - 360 : x, y]);
}

function areaAt(lonLat) {
  const holding = ZOOM_AREAS.filter((a) => inBox(lonLat, a.box));
  const degArea = ({ box: [[w, s], [e, n]] }) => ((e < w ? e + 360 : e) - w) * (n - s);
  if (holding.length) return holding.sort((a, b) => degArea(a) - degArea(b))[0];
  const dist = ({ box: [[w, s], [e, n]] }) => {
    const ee = e < w ? e + 360 : e;
    let lon = lonLat[0];
    if (lon < w - 180) lon += 360;
    const dx = Math.max(w - lon, 0, lon - ee), dy = Math.max(s - lonLat[1], 0, lonLat[1] - n);
    return Math.hypot(dx, dy);
  };
  return ZOOM_AREAS.slice().sort((a, b) => dist(a) - dist(b))[0];
}

// How far to zoom into an area: until `share` of its countries are at
// least `target` px (a few specks never get there), within the limits.
function zoomFor(area) {
  const t = state.tune;
  const sizes = askable.filter((p) => inBox(p.anchor, area.box))
    .map((p) => main.sizeOf(p.id)).filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (!sizes.length) return 2;
  const s = sizes[Math.min(sizes.length - 1, Math.floor((1 - t.zoomShare / 100) * sizes.length))];
  return Math.max(1.5, Math.min(t.zoomMax, t.zoomTarget / s));
}

function zoomIn(xy) {
  const lonLat = main.unproject(xy);
  if (!lonLat) return;
  const area = areaAt(lonLat);
  let k = zoomFor(area);
  const [W, H] = main.size;
  // The area's box at zoom 1; if the map's edge cuts it, keep the side with the mouse.
  const here = main.baseXY(lonLat);
  let pts = boxPoints(area.box).map((p) => main.baseXY(p)).filter(Boolean);
  const xs = pts.map((p) => p[0]);
  if (Math.max(...xs) - Math.min(...xs) > W * 0.6) pts = pts.filter((p) => Math.abs(p[0] - here[0]) < W * 0.4);
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
  const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
  // Keep the whole area in view: no more zoom than fits its box (tiny
  // islands then stay small, and their marks carry them).
  if (state.tune.zoomWhole) k = Math.max(1.5, Math.min(k, 0.92 * Math.min(W / (x1 - x0), (H - 90) / (y1 - y0))));
  // Small areas: always the same frame (the box's middle). Big ones: around
  // the mouse, kept inside the box.
  const fit = (lo, hi, at, view) => (hi - lo) * k <= view ? (lo + hi) / 2
    : Math.max(lo + view / 2 / k, Math.min(hi - view / 2 / k, at));
  const cx = fit(x0, x1, here[0], W), cy = fit(y0, y1, here[1], H);
  zoomedFrom = main.transform;
  zoomedArea = area;
  animateTo({ x: W / 2 - k * cx, y: H / 2 - k * cy, k });
  $('#hint').textContent = `${area.name} · Space: back.`;
}

function zoomOut() {
  if (!zoomedFrom) return;
  animateTo(zoomedFrom);
  zoomedFrom = null;
  zoomedArea = null;
  $('#hint').textContent = 'Space: zoom to this area (again: back).';
}

// A zoom is animated as one picture (the browser only slides an image, so
// it stays smooth), and the map is drawn once, sharp, at the new zoom.
// In: the current view is blown up, then the new view is drawn over it.
// Out: the new view is drawn first, starts blown up to match the old one,
// and shrinks into place. Either way the screen stays full.
let animTimer = null;
function animateTo(t1) {
  const ms = state.tune.zoomMs;
  const stage = $('#stage');
  const css = (r) => `translate(${r.x}px, ${r.y}px) scale(${r.k})`;
  clearTimeout(animTimer);
  stage.style.transition = 'none';
  stage.style.transform = '';
  const t0 = main.transform;
  if (!ms) { main.setTransform(t1); return; }
  stage.style.willChange = 'transform';
  if (t1.k >= t0.k) {
    stage.getBoundingClientRect();
    stage.style.transition = `transform ${ms}ms ease-in-out`;
    stage.style.transform = css(between(t0, t1));
    animTimer = setTimeout(() => finish(() => main.setTransform(t1)), ms);
  } else {
    main.setTransform(t1);
    stage.style.transform = css(between(t1, t0));
    stage.getBoundingClientRect();
    stage.style.transition = `transform ${ms}ms ease-in-out`;
    stage.style.transform = 'none';
    animTimer = setTimeout(() => finish(() => {}), ms);
  }
  function finish(draw) {
    stage.style.transition = 'none';
    draw();
    stage.style.transform = '';
    stage.style.willChange = '';
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === ' ' && dim('zoom') === 'key') {
    e.preventDefault();
    if (e.repeat) return;
    if (zoomedFrom) zoomOut();
    else zoomIn(lastMouse || main.size.map((v) => v / 2));
  }
  if (e.key === 'Shift' && state.sketch === 'd') { lensOn = true; moveLens(); }
  if (e.key.toLowerCase() === 'n' && !e.repeat) showMe();
  if (e.key.toLowerCase() === 'i' && !e.repeat && state.sketch === 'g') $('[data-flag="panels"]').click();
});
document.addEventListener('keyup', (e) => { if (e.key === 'Shift') { lensOn = false; moveLens(); } });

// ----- E: island marks with a soft outline around each country's islands -----

// Each island country's pieces, as [lon, lat] middles.
const pieces = new Map([...ISLANDS].map((id) => {
  const g = featureById.get(id).geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return [id, polys.map((coordinates) => d3.geoCentroid({ type: 'Polygon', coordinates }))];
}));

// The main map's own dots for island countries are hidden while marks show.
document.head.insertAdjacentHTML('beforeend', `<style>${[...ISLANDS]
  .map((id) => `.marks-on .dot[data-id="${id}"]`).join(',')} { display: none; }</style>`);

// Draw the island countries that are dots on map m into svg: a soft shape
// round each country's islands (its click area), cut where it meets a
// neighbour's so they never stack (each spot goes to the nearest islands).
let clipCount = 0;
function marksFor(m, svg, only = null) {
  const root = svg === $('#marks') ? followRoot(svg) : d3.select(svg).call((sel) => sel.selectAll('*').remove()).append('g');
  const t = state.tune;
  const dots = dotsNow(m);
  const [W, H] = m.size;
  const groups = [];
  for (const id of ISLANDS) {
    if (!dots.has(id) || (only && !only.has(id))) continue;
    let pts = pieces.get(id).map((c) => m.project(c)).filter(Boolean);
    if (!pts.length) continue;
    // A country cut by the map's edge: keep the side with most of it.
    const xs = pts.map((p) => p[0]);
    if (Math.max(...xs) - Math.min(...xs) > W * 0.5) {
      const mid = (Math.max(...xs) + Math.min(...xs)) / 2;
      const left = pts.filter((p) => p[0] < mid), right = pts.filter((p) => p[0] >= mid);
      pts = left.length >= right.length ? left : right;
    }
    if (!pts.some(([x, y]) => x > -40 && x < W + 40 && y > -40 && y < H + 40)) continue;
    groups.push({ id, pts });
  }
  // Each country's share of the space: the cells of its islands.
  const all = groups.flatMap((g, gi) => g.pts.map(([x, y]) => [x, y, gi]));
  const vor = groups.length > 1 ? d3.Delaunay.from(all, (p) => p[0], (p) => p[1]).voronoi([-2 * W, -2 * H, 3 * W, 3 * H]) : null;
  const defs = root.append('defs');
  for (const [gi, { id, pts }] of groups.entries()) {
    const hull = pts.length >= 3 ? d3.polygonHull(pts) : pts;
    const d = 'M' + hull.map((p) => p.join(',')).join('L') + (hull.length >= 3 ? 'Z' : 'l0.01,0');
    let clip = null;
    if (vor) {
      let cd = '';
      all.forEach((p, i) => {
        if (p[2] !== gi) return;
        const cell = vor.cellPolygon(i);
        if (cell) cd += 'M' + cell.map((q) => q.join(',')).join('L') + 'Z';
      });
      if (cd) {
        clip = `isl-clip-${++clipCount}`;
        defs.append('clipPath').attr('id', clip).append('path').attr('d', cd);
      }
    }
    const g = root.append('g').attr('data-id', id).attr('class', 'island ' + classesOf(id));
    if (clip) g.attr('clip-path', `url(#${clip})`);
    g.append('path').attr('class', 'hull-look').attr('d', d).attr('stroke-width', 2 * t.hullPad);
    g.append('path').attr('class', 'hull-hit').attr('d', d).attr('stroke-width', 2 * t.hullPad + 4);
    if (t.markR > 0) for (const [x, y] of pts) g.append('circle').attr('class', 'island-mark').attr('cx', x).attr('cy', y).attr('r', t.markR);
    g.datum(pts);
  }
}

function drawMarks() {
  for (const p of panels) drawEnlarged(p);
  if (dim('islands') === 'marks') marksFor(main, $('#marks'));
  for (const f of frames) if (f.svg && !f.el.hidden) marksFor(f.map, f.svg, f.ids);
}

// A click on an outline: where outlines overlap, the country whose islands are nearest.
function onMarksClick(e) {
  const hits = document.elementsFromPoint(e.clientX, e.clientY).filter((el) => el.classList?.contains('hull-hit'));
  if (!hits.length) return;
  e.stopPropagation();
  let best = null, bestD = Infinity;
  for (const h of hits) {
    const g = h.parentNode;
    const r = g.ownerSVGElement.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;   // (only clicked once drawn, so no follow offset)
    const d = Math.min(...d3.select(g).datum().map(([px, py]) => Math.hypot(px - x, py - y)));
    if (d < bestD) { best = g.getAttribute('data-id'); bestD = d; }
  }
  picked(best);
}
$('#marks').addEventListener('click', onMarksClick);

// ----- F: frames, tied to the map -----

let frames = [];   // { ids, box, el, map, svg, w, h, x, y, x0, y0 }
let frameTimer = null;

// The box round all of a group's islands (whole countries, not main parts).
function groupBox(ids) {
  let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity, ref = null;
  for (const id of ids) {
    let [[a, b], [c, d]] = d3.geoBounds(featureById.get(id));
    if (c < a) c += 360;
    if (ref === null) ref = (a + c) / 2;
    while ((a + c) / 2 - ref > 180) { a -= 360; c -= 360; }
    while ((a + c) / 2 - ref < -180) { a += 360; c += 360; }
    w = Math.min(w, a); e = Math.max(e, c); s = Math.min(s, b); n = Math.max(n, d);
  }
  const padX = Math.max((e - w) * 0.12, 0.15), padY = Math.max((n - s) * 0.12, 0.15);
  w -= padX; e += padX; s -= padY; n += padY;
  const wrap = (x) => ((x + 540) % 360) - 180;
  return [[wrap(w), s], [wrap(e), n]];
}

function buildFrames() {
  $('#frames').innerHTML = '';
  frames = frames.filter(() => false);
  extraMaps = extraMaps.filter((m) => !m.isFrame);
  const t = state.tune;
  const asked = new Set(askedIds(scopeOf(set, state.scope)));
  const dots = dotsNow(main);
  for (const g of FRAME_GROUPS) {
    const ids = g.ids.filter((id) => asked.has(id));
    if (!ids.length || !ids.some((id) => dots.has(id))) continue;
    const box = groupBox(ids);
    // How much to magnify: until most of its countries reach the target size.
    const sizes = ids.map((id) => main.sizeOf(id) * main.k).sort((a, b) => a - b);
    const mag = t.frameTarget / sizes[Math.floor(sizes.length * 0.25)];
    if (!(mag > 1.4)) continue;
    // The box's size on the main map, near its middle.
    let [[w, s], [e, n]] = box;
    if (e < w) e += 360;
    const c = [(w + e) / 2 > 180 ? (w + e) / 2 - 360 : (w + e) / 2, (s + n) / 2];
    const p0 = main.project(c), px = main.project([c[0] + 0.5, c[1]]), py = main.project([c[0], c[1] + 0.5]);
    if (!p0 || !px || !py) continue;
    let fw = Math.hypot(px[0] - p0[0], px[1] - p0[1]) * 2 * (e - w) * mag;
    let fh = Math.hypot(py[0] - p0[0], py[1] - p0[1]) * 2 * (n - s) * mag;
    const shrink = Math.min(1, t.frameMax / Math.max(fw, fh));
    fw = Math.max(t.frameMin, fw * shrink); fh = Math.max(t.frameMin, fh * shrink);
    const el = document.createElement('div');
    el.className = 'frame';
    el.style.width = Math.round(fw) + 'px';
    el.style.height = Math.round(fh) + 'px';
    el.innerHTML = '<div class="inset-map"></div><svg class="frame-marks"></svg>';
    $('#frames').appendChild(el);
    const m = smallMap(el.querySelector('.inset-map'), box, 3);
    m.isFrame = true;
    el.querySelector('.inset-map').classList.add('marks-on');
    extraMaps.push(m);
    reapplyMarks(m);
    const svg = el.querySelector('.frame-marks');
    svg.addEventListener('click', onMarksClick);
    frames.push({ ids: new Set(ids), anchorLonLat: c, box, el, map: m, svg, w: fw, h: fh, x: null, y: null });
  }
  layoutFrames();
}

function layoutFrames() {
  if (dim('islands') !== 'frames') return;
  const [W, H] = main.size;
  const nodes = [];
  for (const f of frames) {
    const xy = main.project(f.anchorLonLat);
    if (!xy || xy[0] < -100 || xy[0] > W + 100 || xy[1] < -100 || xy[1] > H + 100) { f.el.hidden = true; continue; }
    f.x0 = xy[0]; f.y0 = xy[1];
    nodes.push({ f, x0: xy[0], y0: xy[1], x: f.x ?? xy[0], y: f.y ?? xy[1], w: f.w, h: f.h, r: Math.hypot(f.w, f.h) / 2 });
  }
  spread(nodes, W, H, 0.1);
  for (const n of nodes) {
    Object.assign(n.f, { x: n.x, y: n.y });
    n.f.el.hidden = false;
    n.f.el.style.transform = `translate(${n.x - n.f.w / 2}px, ${n.y - n.f.h / 2}px)`;
  }
  // A zoom changes how much each frame needs to magnify: rebuild when it settles.
  clearTimeout(frameTimer);
  if (frames.length && Math.abs((frames.k ?? main.k) - main.k) > 0.01) frameTimer = setTimeout(() => { buildFrames(); frames.k = main.k; drawMarks(); overlay(); }, 300);
  frames.k = main.k;
}

// ----- G: panels -----

let panels = [];   // { el, map, svg }

function buildPanels(scope) {
  const defs = PANELS[scope.id] || [];
  for (const def of defs) {
    const el = document.createElement('div');
    el.className = 'gpanel';
    Object.assign(el.style, Object.fromEntries(Object.entries(def.at).map(([k, v]) => [k, v + 'px'])));
    const box = zoomedBox(def.box, state.tune.panelZoom);
    const [min, vw, max] = def.width.map((v) => v * state.tune.panelSize / 100);
    el.style.width = `clamp(${min}px, ${vw}vw, ${max}px)`;
    el.style.aspectRatio = String(boxAspect(box));   // the panel takes its box's shape
    el.innerHTML = '<div class="inset-map"></div><svg class="enlarged"></svg>';
    $('#panels').appendChild(el);
    const map = smallMap(el.querySelector('.inset-map'), box, 4,
                         { dots: false, bufferPx: state.tune.panelBuffer });
    for (const id of ISLANDS) map.mark(id, 'islandish');   // the stronger land colour (islands.css)
    extraMaps.push(map);
    reapplyMarks(map);
    const p = { el, map, svg: el.querySelector('.enlarged'), def };
    // The hand shows wherever a click would count, the buffer round small islands included.
    el.addEventListener('mousemove', (e) => {
      const r = el.querySelector('.inset-map').getBoundingClientRect();
      const under = e.target.closest('[data-id]')?.getAttribute('data-id') || null;
      const hit = map.resolveClick(under, [e.clientX - r.left, e.clientY - r.top],
                                   { bufferPx: state.tune.panelBuffer, askableOnly: true }).id;
      el.style.cursor = hit ? 'pointer' : '';
    });
    p.svg.addEventListener('click', (e) => {
      const g = e.target.closest('[data-id]');
      if (g) { e.stopPropagation(); picked(g.getAttribute('data-id')); }
    });
    panels.push(p);
    if (def.above !== undefined) {
      const below = panels[def.above].el;
      el.style.bottom = (parseFloat(below.style.bottom) || 16) + below.offsetHeight + 12 + 'px';
    }
    drawEnlarged(p);
  }
}

// Width ÷ height of a lon/lat box once projected (as smallMap will draw it).
function boxAspect([[w, s], [e, n]]) {
  if (e < w) e += 360;
  const p = d3.geoEqualEarth().rotate([-(w + e) / 2, 0]);
  const [[x0, y0], [x1, y1]] = d3.geoPath(p).bounds({ type: 'MultiPoint', coordinates: boxPoints([[w, s], [e > 180 ? e - 360 : e, n]]) });
  return (x1 - x0) / (y1 - y0);
}

// A box shrunk round its middle by zoom (2: half as wide and tall).
function zoomedBox([[w, s], [e, n]], zoom) {
  if (e < w) e += 360;
  const cx = (w + e) / 2, cy = (s + n) / 2, hw = (e - w) / 2 / zoom, hh = (n - s) / 2 / zoom;
  const wrap = (x) => ((x + 540) % 360) - 180;
  return [[wrap(cx - hw), cy - hh], [wrap(cx + hw), cy + hh]];
}

// Small islands drawn again a little bigger, in place (about their own
// middle), over the panel's map: up to enlargeMax times, towards enlargeTo px.
function drawEnlarged(p) {
  const t = state.tune;
  const sel = d3.select(p.svg);
  sel.selectAll('*').remove();
  if (t.enlargeMax <= 1) return;
  const [W, H] = p.map.size;
  for (const f of near(p.def.box, 12).shapes.features) {
    const place = set.byId.get(f.id);
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let d = '';
    for (const poly of polys) {
      const rings = poly.map((ring) => ring.map((pt) => p.map.baseXY(pt)).filter(Boolean));
      const outer = rings[0];
      if (!outer || outer.length < 3) continue;
      const xs = outer.map((q) => q[0]), ys = outer.map((q) => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      if (x1 < 0 || x0 > W || y1 < 0 || y0 > H) continue;
      const size = Math.max(x1 - x0, y1 - y0);
      const more = (p.def.enlarge ?? 1) * (p.def.enlargeById?.[f.id] ?? 1);
      const k = Math.min(t.enlargeMax * more, (t.enlargeTo * more) / Math.max(size, 0.01));
      if (k <= 1.05) continue;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      for (const ring of rings) d += 'M' + ring.map(([x, y]) => `${cx + k * (x - cx)},${cy + k * (y - cy)}`).join('L') + 'Z';
    }
    if (!d) continue;
    const cls = ['place', place?.askable ? 'askable' : 'other', ISLANDS.has(f.id) ? 'islandish' : '', classesOf(f.id)].join(' ');
    sel.append('path').attr('class', cls).attr('data-id', f.id).attr('d', d);
  }
}

// The panel's edge, drawn on the main map: exactly what the panel shows.
function panelOutline(svg, p) {
  const [W, H] = p.map.size;
  const edge = [];
  for (let i = 0; i <= 16; i++) edge.push([W * i / 16, 0]);
  for (let i = 0; i <= 16; i++) edge.push([W, H * i / 16]);
  for (let i = 0; i <= 16; i++) edge.push([W * (1 - i / 16), H]);
  for (let i = 0; i <= 16; i++) edge.push([0, H * (1 - i / 16)]);
  const xy = edge.map((q) => p.map.unproject(q)).filter(Boolean).map((ll) => main.project(ll)).filter(Boolean);
  let d = '';
  xy.forEach((q, i) => { d += (i && Math.abs(q[0] - xy[i - 1][0]) < 200 ? 'L' : 'M') + q.join(','); });
  svg.append('path').attr('class', 'panel-box').attr('d', d + 'Z');
}

// ----- the overlay: inset boxes (B), leader lines (C, F), zoom areas (E) -----

function boxPath(svg, box, cls) {
  let [[w, s], [e, n]] = box;
  if (e < w) e += 360;
  const pts = [];
  for (let i = 0; i <= 20; i++) pts.push([w + (e - w) * i / 20, s]);
  for (let i = 0; i <= 20; i++) pts.push([e, s + (n - s) * i / 20]);
  for (let i = 0; i <= 20; i++) pts.push([e - (e - w) * i / 20, n]);
  for (let i = 0; i <= 20; i++) pts.push([w, n - (n - s) * i / 20]);
  const xy = pts.map(([x, y]) => main.project([x > 180 ? x - 360 : x, y])).filter(Boolean);
  // Break the line where the map's edge cuts the box.
  let d = '';
  xy.forEach((p, i) => { d += (i && Math.abs(p[0] - xy[i - 1][0]) < 200 ? 'L' : 'M') + p.join(','); });
  svg.append('path').attr('class', cls).attr('d', d);
}

function leader(svg, x0, y0, f) {
  // From the group's spot to the nearest point on the frame's edge.
  const ex = Math.max(f.x - f.w / 2, Math.min(f.x + f.w / 2, x0));
  const ey = Math.max(f.y - f.h / 2, Math.min(f.y + f.h / 2, y0));
  if (Math.hypot(ex - x0, ey - y0) < 4) return;
  svg.append('line').attr('class', 'leader').attr('x1', x0).attr('y1', y0).attr('x2', ex).attr('y2', ey);
}

function overlay() {
  const svg = followRoot($('#overlay'));
  if (state.sketch === 'b') for (const inset of INSETS[state.scope] || []) boxPath(svg, inset.box, 'box');
  if (state.sketch === 'c') {
    for (const c of callouts.values()) {
      if (c.el.hidden) continue;
      const dx = c.x - c.x0, dy = c.y - c.y0, d = Math.hypot(dx, dy);
      if (d <= CALLOUT / 2) continue;
      svg.append('line').attr('class', 'leader').attr('x1', c.x0).attr('y1', c.y0)
        .attr('x2', c.x - (dx / d) * (CALLOUT / 2)).attr('y2', c.y - (dy / d) * (CALLOUT / 2));
    }
  }
  if (dim('islands') === 'frames') {
    for (const f of frames) {
      if (f.el.hidden) continue;
      boxPath(svg, f.box, 'box');
      leader(svg, f.x0, f.y0, f);
    }
  }
  for (const p of panels) panelOutline(svg, p);
  if (dim('zoom') === 'key' && state.tune.showAreas) for (const a of ZOOM_AREAS) boxPath(svg, a.box, 'area');
}

// ----- the quiz -----

let target = null, right = 0, asked = 0, marked = [];

function everyMap() { return [main, ...extraMaps]; }
function classesOf(id) { return marked.filter(([i]) => i === id).map(([, c]) => c).join(' '); }
function markAll(id, cls) { for (const m of everyMap()) m.mark(id, cls); marked.push([id, cls]); drawMarks(); }
function clearAll() {
  for (const m of everyMap()) m.clearMarks();
  for (const p of panels) for (const id of ISLANDS) p.map.mark(id, 'islandish');   // not a quiz mark: keep it
  marked = []; drawMarks();
}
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
  if (!target || !id || !set.byId.get(id)?.askable) return;   // territories aren't answers
  if (id === target.id) {
    asked += 1; right += 1;
    markAll(id, 'tint-1');
    $('#feedback').textContent = `Yes: ${target.name}.`;
    target = null;
    setTimeout(() => { zoomOut(); nextQuestion(); }, 700);
  } else {
    for (const m of everyMap()) m.flash(id, 'wrong', 900);
    marked.push([id, 'wrong']); drawMarks();
    setTimeout(() => { marked = marked.filter(([i, c]) => !(i === id && c === 'wrong')); drawMarks(); }, 900);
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
  setTimeout(() => { zoomOut(); nextQuestion(); }, 1600);
}

// ----- the switches and the Tune panel -----

for (const scope of set.scopes) {
  const b = document.createElement('button');
  b.dataset.scope = scope.id;
  b.textContent = scope.name;
  b.onclick = () => { state.scope = scope.id; save(); draw(); };
  $('#pick-scope').appendChild(b);
}
for (const b of document.querySelectorAll('[data-sketch]')) {
  b.onclick = () => {
    state.sketch = b.dataset.sketch;
    if (PRESETS[state.sketch]) Object.assign(state, PRESETS[state.sketch]);
    save(); draw();
  };
}
for (const b of document.querySelectorAll('[data-dim]')) {
  b.onclick = () => { state[b.dataset.dim] = b.dataset.val; save(); draw(); };
}
for (const b of document.querySelectorAll('[data-flag]')) {
  b.onclick = () => {
    state[b.dataset.flag] = !state[b.dataset.flag];
    save();
    if (b.dataset.flag === 'dark' || b.dataset.flag === 'hard' || b.dataset.flag === 'outlines') {
      applyLook();
      b.classList.toggle('pressed', Boolean(state[b.dataset.flag]));
    } else draw();
  };
}
// Space and N belong to the sketch, not to whichever button was clicked last.
for (const b of document.querySelectorAll('#bar button, #tune button')) b.addEventListener('mouseup', () => b.blur());
$('#next').onclick = showMe;

const TUNES = [
  ['Zoom key (E)'],
  ['zoomTarget', 'countries at least (px)', 6, 60, 1],
  ['zoomShare', 'share of the area\'s countries (%)', 25, 100, 5],
  ['zoomMax', 'most zoom (×)', 2, 40, 1],
  ['zoomMs', 'animation (ms)', 0, 800, 50],
  ['zoomWhole', 'keep the whole area in view'],
  ['showAreas', 'show the zoom areas'],
  ['Island marks (E)'],
  ['hullPad', 'outline round the islands (px)', 2, 16, 1],
  ['markR', 'mark on each island (px, 0 = none)', 0, 4, 0.2],
  ['Frames (F)'],
  ['frameTarget', 'countries at least (px)', 6, 60, 1],
  ['frameMax', 'largest frame side (px)', 80, 320, 10],
  ['frameMin', 'smallest frame side (px)', 30, 120, 2],
  ['Panels (G)'],
  ['panelSize', 'panel size (%)', 60, 160, 5],
  ['panelZoom', 'panel zoom (× the preview areas)', 1, 3, 0.1],
  ['enlargeMax', 'enlarge small islands up to (×, 1 = off)', 1, 6, 0.25],
  ['enlargeTo', '... towards this size (px)', 2, 20, 1],
  ['panelBuffer', 'click counts within (px)', 0, 30, 1],
  ['panelLine', 'a line round each panel'],
  ['naZoom', 'North America map: zoom (×)', 1, 1.6, 0.05],
  ['naShiftX', 'North America map: move left/right (%)', -20, 20, 1],
  ['naShiftY', 'North America map: move up/down (%)', -20, 20, 1],
];
function buildTune() {
  const panel = $('#tune-body');
  panel.innerHTML = '';
  for (const [key, label, min, max, step] of TUNES) {
    if (!label) { panel.insertAdjacentHTML('beforeend', `<h3 class="caption">${key}</h3>`); continue; }
    const row = document.createElement('label');
    row.className = 'tune-row';
    if (min === undefined) {
      row.innerHTML = `<input type="checkbox" ${state.tune[key] ? 'checked' : ''}> ${label}`;
      row.querySelector('input').onchange = (e) => { state.tune[key] = e.target.checked; save(); overlay(); applyLook(); };
    } else {
      row.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${state.tune[key]}"><output>${state.tune[key]}</output>`;
      const input = row.querySelector('input');
      input.oninput = () => {
        state.tune[key] = Number(input.value);
        row.querySelector('output').textContent = input.value;
        save();
        if (key.startsWith('frame')) { buildFrames(); drawMarks(); overlay(); }
        if (key === 'panelSize' || key === 'panelBuffer' || key === 'panelZoom' || key.startsWith('na')) draw();
        if (key.startsWith('enlarge')) drawMarks();
        if (key === 'hullPad' || key === 'markR') drawMarks();
      };
    }
    panel.appendChild(row);
  }
}
$('#tune-toggle').onclick = () => { $('#tune').hidden = !$('#tune').hidden; $('#tune-toggle').classList.toggle('pressed', !$('#tune').hidden); };
$('#tune-reset').onclick = () => { state.tune = { ...TUNE_DEFAULTS }; save(); buildTune(); draw(); };
buildTune();

draw();
window.sketch = { main, state, get extraMaps() { return extraMaps; }, get frames() { return frames; }, draw, seamCenter,
                  callouts, areaAt, zoomIn, zoomOut, zoomFor, ZOOM_AREAS };
