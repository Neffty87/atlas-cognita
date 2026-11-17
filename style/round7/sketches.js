// Round 7 of the style workshop: whole-screen sketches of the round on the
// real Europe map. The Deck layout four ways (light / dark, with and without
// notebook elements) and a switch between published answer-colour palettes.
// Nothing here is the game: the states are fixed, and only the mouse box and
// the lat/long readout are live.

import { loadSet, scopeOf } from '../../src/sets.js';
import { createMap } from '../../src/map.js';

const DECKS = [
  { tone: 'dark', nb: true, title: 'B. Dark, with notebook',
    note: 'Neutral grey, between round 5 and round 6 in darkness. Thin drawn borders, latitude and longitude lines, degrees along the left and bottom edges.' },
  { tone: 'light', nb: true, title: 'D. Light, with notebook',
    note: 'The same in neutral light grey.' },
  { tone: 'dark', nb: false, title: 'A. Dark, plain',
    note: 'For comparison: gaps instead of drawn borders, nothing behind the map.' },
  { tone: 'light', nb: false, title: 'C. Light, plain',
    note: 'For comparison.' },
];

// Which place shows which state. In Hard mode only the last answer keeps its
// colour, so that view shows one answer plus the wrong click and the reveal.
const STATES = {
  all: [
    ['tint-1', ['FRA', 'NOR', 'POL', 'ROU', 'AND']],
    ['tint-2', ['ESP', 'FIN', 'MCO']],
    ['tint-3', ['ITA', 'GRC', 'SMR']],
    ['tint-miss', ['UKR', 'SRB', 'LIE']],
    ['wrong', ['HUN']],
    ['reveal', ['AUT']],
  ],
  hard: [
    ['tint-2', ['ESP']],
    ['wrong', ['HUN']],
    ['reveal', ['AUT']],
  ],
};

const deg = (v, pos, neg, digits = 1) => `${Math.abs(v).toFixed(digits)}°${v >= 0 ? pos : neg}`;
const latText = (lat, digits) => (lat === 0 && digits === 0 ? '0°' : deg(lat, 'N', 'S', digits));
const lonText = (lon, digits) => (lon === 0 && digits === 0 ? '0°' : deg(lon, 'E', 'W', digits));
const r1 = (v) => Math.round(v * 10) / 10;

// ----- degrees at the edge -----

// Where a line of points first crosses x = value (axis 0) or y = value (axis 1).
function crossing(pts, axis, value) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (!a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 200) continue; // a jump round the back of the globe
    const da = a[axis] - value, db = b[axis] - value;
    if (da === 0 || da * db < 0) {
      const t = da / (da - db);
      return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    }
  }
  return null;
}

// Ticks and numbers where each 10° line meets the map's edge: longitude along
// the bottom, latitude down the left, keeping clear of the title.
function drawTicks(stage, map) {
  const svg = stage.querySelector('.sk-ticks');
  const wrap = stage.querySelector('.sk-mapwrap');
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const out = [];
  for (let lon = -180; lon < 180; lon += 10) {
    const pts = [];
    for (let lat = -85; lat <= 85; lat++) pts.push(map.project([lon, lat]));
    const p = crossing(pts, 1, h);
    if (!p || p[0] < 50 || p[0] > w - 24) continue;
    const x = r1(p[0]);
    out.push(`<line x1="${x}" y1="${h - 5}" x2="${x}" y2="${h}"/><text x="${x}" y="${h - 9}" text-anchor="middle">${lonText(lon, 0)}</text>`);
  }
  for (let lat = -80; lat <= 80; lat += 10) {
    const pts = [];
    for (let lon = -180; lon <= 180; lon++) pts.push(map.project([lon, lat]));
    const p = crossing(pts, 0, 0);
    if (!p || p[1] < 96 || p[1] > h - 24) continue;
    const y = r1(p[1]);
    out.push(`<line x1="0" y1="${y}" x2="5" y2="${y}"/><text x="9" y="${r1(y + 3.5)}">${latText(lat, 0)}</text>`);
  }
  svg.innerHTML = out.join('');
}

// ----- one stage -----

function setup(stage, set, view) {
  const wrap = stage.querySelector('.sk-mapwrap');
  const label = stage.querySelector('.sk-label');
  const coords = stage.querySelector('.sk-coords');
  const hasTicks = 'nb' in stage.dataset;
  const map = createMap(stage.querySelector('.sk-map'), { places: set.places, shapes: set.shapes });
  map.setView(view);

  function show(which) {
    map.clearMarks();
    for (const [cls, ids] of STATES[which]) for (const id of ids) {
      map.mark(id, cls);
      // Normal mode locks answered places; Hard mode leaves them clickable.
      if (which === 'all' && cls.startsWith('tint-')) map.mark(id, 'off');
    }
  }

  // With the mouse away, the box sits by Hungary, as if the mouse were there.
  let mouse = null;
  function redraw() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    const at = mouse || map.project(set.byId.get('HUN').anchor);
    if (!at) return;
    const lw = label.offsetWidth, lh = label.offsetHeight;
    const x = at[0] + 14 + lw > w - 4 ? at[0] - 10 - lw : at[0] + 14;
    const y = at[1] + 18 + lh > h - 4 ? at[1] - 10 - lh : at[1] + 18;
    label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    const lonLat = map.unproject(at);
    coords.textContent = lonLat ? `${latText(lonLat[1])}  ${lonText(lonLat[0])}` : '';
    if (hasTicks) drawTicks(stage, map);
  }
  wrap.addEventListener('mousemove', (e) => {
    const r = wrap.getBoundingClientRect();
    mouse = [e.clientX - r.left - wrap.clientLeft, e.clientY - r.top - wrap.clientTop];
    redraw();
  });
  wrap.addEventListener('mouseleave', () => { mouse = null; redraw(); });
  // The map redraws itself on resize; put the overlays back afterwards.
  new ResizeObserver(() => setTimeout(redraw, 30)).observe(wrap);
  document.fonts.ready.then(redraw);
  redraw();
  return { map, show };
}

async function boot() {
  const template = document.querySelector('#deck-template');
  for (const d of DECKS) {
    const node = template.content.cloneNode(true);
    node.querySelector('.ws-h').textContent = d.title;
    node.querySelector('.ws-note').textContent = d.note;
    const stage = node.querySelector('.sk-stage');
    stage.dataset.tone = d.tone;
    if (d.nb) stage.dataset.nb = '';
    document.querySelector('#decks').appendChild(node);
  }

  const set = await loadSet('world');
  const europe = scopeOf(set, 'europe');
  const stages = [...document.querySelectorAll('.sk-stage')].map((stage) => setup(stage, set, europe));
  window.sketches = stages;

  const pick = document.querySelector('#sk-show');
  const palette = document.querySelector('#sk-palette');
  const SAVE_KEY = 'geo-style-sketches-palette';
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    if ([...palette.options].some((o) => o.value === saved)) palette.value = saved;
  } catch { /* fine */ }
  const apply = () => {
    stages.forEach((s) => s.show(pick.value));
    for (const stage of document.querySelectorAll('.sk-stage')) stage.dataset.palette = palette.value;
    try { localStorage.setItem(SAVE_KEY, palette.value); } catch { /* fine */ }
  };
  pick.addEventListener('change', apply);
  palette.addEventListener('change', apply);
  apply();
}

boot().catch((err) => {
  document.querySelector('.ws-main').insertAdjacentHTML('afterbegin', `<p class="error">Couldn't load the map: ${err.message}</p>`);
});
