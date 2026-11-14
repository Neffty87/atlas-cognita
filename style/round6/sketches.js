// Rounds 5 and 6 of the style workshop: whole-screen sketches of the round on
// the real Europe map. Round 6 is the Deck layout four ways (light / dark,
// with and without notebook elements), with Plate kept for comparison.
// Nothing here is the game: the states are fixed, and only the mouse box and
// the lat/long readout are live.

import { loadSet, scopeOf } from '../../src/sets.js';
import { createMap } from '../../src/map.js';

const DECKS = [
  { tone: 'dark', nb: false, title: 'A. Dark, plain',
    note: 'Round 5\'s Deck, lighter. Slate tiles with gaps for borders, nothing behind the map.' },
  { tone: 'dark', nb: true, title: 'B. Dark, with notebook',
    note: 'The same layout on warm charcoal paper: thin drawn borders instead of gaps, latitude and longitude lines, degrees along the left and bottom edges.' },
  { tone: 'light', nb: false, title: 'C. Light, plain',
    note: 'A as a light mode: cool grey tiles with gaps.' },
  { tone: 'light', nb: true, title: 'D. Light, with notebook',
    note: 'Plate\'s paper, lines and degrees, in the Deck layout: full-screen map, title on top, bar below.' },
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

// Ticks where each 10° line meets the map's edge.
// Plate: outside the frame, numbers along the top and left.
// Deck: inside the edge, numbers along the bottom and left, keeping clear of the title.
function drawTicks(stage, map) {
  const svg = stage.querySelector('.sk-ticks');
  const wrap = stage.querySelector('.sk-mapwrap');
  const inside = stage.dataset.sketch === 'deck';
  const sr = svg.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
  const ox = wr.left - sr.left + wrap.clientLeft, oy = wr.top - sr.top + wrap.clientTop;
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const out = [];
  const line = (x1, y1, x2, y2) => out.push(`<line x1="${r1(ox + x1)}" y1="${r1(oy + y1)}" x2="${r1(ox + x2)}" y2="${r1(oy + y2)}"/>`);
  const text = (x, y, anchor, s) => out.push(`<text x="${r1(ox + x)}" y="${r1(oy + y)}" text-anchor="${anchor}">${s}</text>`);

  for (let lon = -180; lon < 180; lon += 10) {
    const pts = [];
    for (let lat = -85; lat <= 85; lat++) pts.push(map.project([lon, lat]));
    const top = crossing(pts, 1, 0), bottom = crossing(pts, 1, h);
    if (top && top[0] >= 0 && top[0] <= w && !inside) {
      line(top[0], -6, top[0], 0);
      text(top[0], -10, 'middle', lonText(lon, 0));
    }
    if (bottom && bottom[0] >= 0 && bottom[0] <= w) {
      if (!inside) line(bottom[0], h, bottom[0], h + 6);
      else if (bottom[0] > 50 && bottom[0] < w - 24) {
        line(bottom[0], h - 6, bottom[0], h);
        text(bottom[0], h - 10, 'middle', lonText(lon, 0));
      }
    }
  }
  for (let lat = -80; lat <= 80; lat += 10) {
    const pts = [];
    for (let lon = -180; lon <= 180; lon++) pts.push(map.project([lon, lat]));
    const left = crossing(pts, 0, 0), right = crossing(pts, 0, w);
    if (left && left[1] >= 0 && left[1] <= h) {
      if (!inside) {
        line(-6, left[1], 0, left[1]);
        text(-10, left[1] + 3.5, 'end', latText(lat, 0));
      } else if (left[1] > 96 && left[1] < h - 24) {
        line(0, left[1], 6, left[1]);
        text(10, left[1] + 3.5, 'start', latText(lat, 0));
      }
    }
    if (right && right[1] >= 0 && right[1] <= h && !inside) line(w, right[1], w + 6, right[1]);
  }
  svg.innerHTML = out.join('');
}

// ----- one stage -----

function setup(stage, set, view) {
  const wrap = stage.querySelector('.sk-mapwrap');
  const label = stage.querySelector('.sk-label');
  const coords = stage.querySelector('.sk-coords');
  const hasTicks = stage.dataset.sketch === 'plate' || 'nb' in stage.dataset;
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
  const apply = () => stages.forEach((s) => s.show(pick.value));
  pick.addEventListener('change', apply);
  apply();
}

boot().catch((err) => {
  document.querySelector('.ws-main').insertAdjacentHTML('afterbegin', `<p class="error">Couldn't load the map: ${err.message}</p>`);
});
