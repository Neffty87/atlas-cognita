// Round 5 of the style workshop: three whole-screen sketches of the round
// (Plate, Page, Deck) on the real Europe map. Nothing here is the game: the
// states are fixed, and only the mouse box and the lat/long readout are live.

import { loadSet, scopeOf } from '../../src/sets.js';
import { createMap } from '../../src/map.js';

// Which place shows which state (the same cast as the dials page).
const STATES = [
  ['tint-1', ['FRA', 'NOR', 'POL', 'ROU', 'AND']],
  ['tint-2', ['ESP', 'FIN', 'MCO']],
  ['tint-3', ['ITA', 'GRC', 'SMR']],
  ['tint-miss', ['UKR', 'SRB', 'LIE']],
  ['wrong', ['HUN']],
  ['reveal', ['AUT']],
];

const deg = (v, pos, neg, digits = 1) => `${Math.abs(v).toFixed(digits)}°${v >= 0 ? pos : neg}`;
const latText = (lat, digits) => deg(lat, 'N', 'S', digits);
const lonText = (lon, digits) => deg(lon, 'E', 'W', digits);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const r1 = (v) => Math.round(v * 10) / 10;

// ----- the mouse box, one drawing per sketch -----
// Each gets the mouse position in the map's own pixels and places the label
// and whatever points from it to the mouse.

const CURSOR = {
  // A boxed label joined to a small square at the mouse by a thin line.
  plate({ svg, label, w, h }, [x, y]) {
    const lw = label.offsetWidth, lh = label.offsetHeight;
    let lx = x + 34, ly = y + 26;
    if (lx + lw > w - 6) lx = x - 34 - lw;
    if (ly + lh > h - 6) ly = y - 26 - lh;
    const cx = lx > x ? lx : lx + lw, cy = ly > y ? ly : ly + lh;
    const sx = x + 4 * Math.sign(cx - x), sy = y + 4 * Math.sign(cy - y);
    label.style.transform = `translate(${Math.round(lx)}px, ${Math.round(ly)}px)`;
    svg.innerHTML = `<line x1="${r1(sx)}" y1="${r1(sy)}" x2="${r1(cx)}" y2="${r1(cy)}"/>`
      + `<rect x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8"/>`;
  },

  // Words sitting on a line drawn out from the mouse, like a note on a diagram.
  page({ svg, label, w }, [x, y]) {
    const lw = label.offsetWidth, lh = label.offsetHeight;
    const right = x + 24 + lw < w - 6;
    const up = y - 24 - lh > 6;
    const ex = right ? x + 24 : x - 24;          // the elbow
    const ey = up ? y - 24 : y + 24 + lh;
    const end = right ? ex + lw : ex - lw;
    label.style.transform = `translate(${Math.round(right ? ex : end)}px, ${Math.round(ey - lh)}px)`;
    svg.innerHTML = `<polyline points="${r1(x)},${r1(y)} ${r1(ex)},${r1(ey)} ${r1(end)},${r1(ey)}"/>`
      + `<circle cx="${r1(x)}" cy="${r1(y)}" r="2.5"/>`;
  },

  // A crosshair across the whole map with its latitude and longitude at the
  // edges, and a light tile that points down at the mouse.
  deck({ svg, label, w, h }, [x, y], lonLat) {
    const lw = label.offsetWidth, lh = label.offsetHeight;
    const below = y - lh - 16 < 4;
    label.classList.toggle('below', below);
    const lx = clamp(x - lw / 2, 4, w - lw - 4);
    label.style.transform = `translate(${Math.round(lx)}px, ${Math.round(below ? y + 16 : y - lh - 16)}px)`;
    const X = Math.round(x) + 0.5, Y = Math.round(y) + 0.5;
    svg.innerHTML = `<line x1="0" y1="${Y}" x2="${w}" y2="${Y}"/><line x1="${X}" y1="0" x2="${X}" y2="${h}"/>`
      + `<rect x="${X - 5}" y="${Y - 5}" width="10" height="10"/>`
      + (lonLat ? `<text x="${w - 8}" y="${Y - 6}" text-anchor="end">${latText(lonLat[1])}</text>`
        + `<text x="${X + 8}" y="${h - 8}">${lonText(lonLat[0])}</text>` : '');
  },
};

// ----- degrees in the plate's margin -----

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

// Ticks where each 10° line meets the frame; numbers on the top and left.
function drawTicks(stage, map) {
  const plate = stage.querySelector('.sk-plate');
  const wrap = stage.querySelector('.sk-mapwrap');
  const pr = plate.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
  const ox = wr.left - pr.left + wrap.clientLeft, oy = wr.top - pr.top + wrap.clientTop;
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const out = [];
  for (let lon = -180; lon < 180; lon += 10) {
    const pts = [];
    for (let lat = -85; lat <= 85; lat++) pts.push(map.project([lon, lat]));
    const top = crossing(pts, 1, 0), bottom = crossing(pts, 1, h);
    const text = lon === 0 ? '0°' : lonText(lon, 0);
    if (top && top[0] >= 0 && top[0] <= w) {
      const x = r1(ox + top[0]);
      out.push(`<line x1="${x}" y1="${oy - 6}" x2="${x}" y2="${oy}"/><text x="${x}" y="${oy - 10}" text-anchor="middle">${text}</text>`);
    }
    if (bottom && bottom[0] >= 0 && bottom[0] <= w) {
      const x = r1(ox + bottom[0]);
      out.push(`<line x1="${x}" y1="${oy + h}" x2="${x}" y2="${oy + h + 6}"/>`);
    }
  }
  for (let lat = -80; lat <= 80; lat += 10) {
    const pts = [];
    for (let lon = -180; lon <= 180; lon++) pts.push(map.project([lon, lat]));
    const left = crossing(pts, 0, 0), right = crossing(pts, 0, w);
    const text = lat === 0 ? '0°' : latText(lat, 0);
    if (left && left[1] >= 0 && left[1] <= h) {
      const y = r1(oy + left[1]);
      out.push(`<line x1="${ox - 6}" y1="${y}" x2="${ox}" y2="${y}"/><text x="${ox - 10}" y="${y + 3.5}" text-anchor="end">${text}</text>`);
    }
    if (right && right[1] >= 0 && right[1] <= h) {
      const y = r1(oy + right[1]);
      out.push(`<line x1="${ox + w}" y1="${y}" x2="${ox + w + 6}" y2="${y}"/>`);
    }
  }
  stage.querySelector('.sk-ticks').innerHTML = out.join('');
}

// ----- one stage -----

function setup(stage, set, view) {
  const kind = stage.dataset.sketch;
  const wrap = stage.querySelector('.sk-mapwrap');
  const parts = {
    svg: stage.querySelector('.sk-over svg'),
    label: stage.querySelector('.sk-label'),
    w: 0, h: 0,
  };
  const coords = stage.querySelector('.sk-coords');
  const map = createMap(stage.querySelector('.sk-map'), { places: set.places, shapes: set.shapes });
  map.setView(view);
  for (const [cls, ids] of STATES) for (const id of ids) {
    map.mark(id, cls);
    if (cls.startsWith('tint-')) map.mark(id, 'off');
  }

  // With the mouse away, the box sits by Hungary, as if the mouse were there.
  let mouse = null;
  function redraw() {
    parts.w = wrap.clientWidth;
    parts.h = wrap.clientHeight;
    const at = mouse || map.project(set.byId.get('HUN').anchor);
    if (!at) return;
    const lonLat = map.unproject(at);
    CURSOR[kind](parts, at, lonLat);
    if (coords) coords.textContent = lonLat ? `${latText(lonLat[1])}  ${lonText(lonLat[0])}` : '';
    if (kind === 'plate') drawTicks(stage, map);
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
  return map;
}

async function boot() {
  const set = await loadSet('world');
  const europe = scopeOf(set, 'europe');
  window.sketches = {};
  for (const stage of document.querySelectorAll('.sk-stage')) {
    window.sketches[stage.dataset.sketch] = setup(stage, set, europe);
  }
}

boot().catch((err) => {
  document.querySelector('.ws-main').insertAdjacentHTML('afterbegin', `<p class="error">Couldn't load the map: ${err.message}</p>`);
});
