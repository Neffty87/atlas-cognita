// The zoom tuning page: every country as a World typing round shows it, with
// a slider per area (src/zoom.js). Nothing here changes the game; Copy gives
// the numbers to paste into ZOOM_AREAS.
import { loadSet, placesInScope, pinSpots } from '../src/sets.js';
import { createMap, MAP_SETTINGS } from '../src/map.js';
import { viewOf, mainShapes } from '../src/layout.js';
import { ZOOM_AREAS, zoomAtSpot, zoomToFit } from '../src/zoom.js';
import { loadSettings, applySettings } from '../src/settings.js';

const $ = (s, r = document) => r.querySelector(s);
const d3 = window.d3;
applySettings(loadSettings());
const set = await loadSet('world');
const scope = set.scopes[0];
const places = placesInScope(set, scope.id);

// The game's own World map, off screen at the size of a maximised window on
// a 1440 x 900 screen: its projection and boxes are what the shots use.
const map = createMap($('#measure'), { places: set.places, shapes: mainShapes(set), lakes: set.lakes });
map.setView(viewOf(set, scope, places.map((p) => p.id)));
const [W, H] = map.size;
const at0 = map.baseXY([scope.center, 0]);
const raw = d3.geoEqualEarth().scale(1).translate([0, 0]);
const scale = (map.baseXY([scope.center + 60, 0])[0] - at0[0]) / raw([60, 0])[0];
const projection = d3.geoEqualEarth().rotate([-scope.center, 0]).scale(scale).translate(at0);
const path = d3.geoPath(projection);
const shapes = set.shapes.features.map((f) => ({ id: f.id, asked: set.byId.get(f.id)?.askable, p: new Path2D(path(f) || '') }));
const shapeOf = new Map(shapes.map((s) => [s.id, s]));
const lakes = (set.lakes?.features ?? []).map((f) => new Path2D(path(f) || ''));

let areas = ZOOM_AREAS.map((a) => ({ ...a }));
let mode = 'normal';
const css = (name) => { const i = document.createElement('i'); i.style.color = `var(${name})`; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; };
const C = { sea: css('--map-sea'), land: css('--map-land'), line: css('--ink'), blue: css('--blue') };

const seeded = new Map(places.map((p, i) => { const s = pinSpots(set, p.id); return [p.id, s[(i * 7) % s.length].slice(0, 2)]; }));
function shot(p) {   // the middle (at zoom 1) and the zoom, as main.js's zoomToQuestion
  if (mode === 'hard') { const s = seeded.get(p.id); return { at: map.baseXY(s), k: zoomAtSpot(s, areas) }; }
  const box = map.boxOf(p.id);
  const k = zoomToFit(p.anchor, box ? Math.max((box[2] - box[0]) / W, (box[3] - box[1]) / H) : 0, areas);
  const dot = map.sizeOf(p.id) * k < MAP_SETTINGS.dotBelowPx;
  return { at: box && !dot ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : map.baseXY(p.anchor), k, dot };
}
function draw(canvas, p, width) {
  const { at, k, dot } = shot(p);
  const dpr = Math.min(2, devicePixelRatio || 1), s = (width / W) * dpr;
  canvas.width = Math.round(W * s); canvas.height = Math.round(H * s);
  const c = canvas.getContext('2d');
  // Kept inside the map's edges, as the game's zoom is.
  const x = Math.min(0, Math.max(W - W * k, W / 2 - k * at[0])), y = Math.min(0, Math.max(H - H * k, H / 2 - k * at[1]));
  c.fillStyle = C.sea; c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(s * k, 0, 0, s * k, s * x, s * y);
  c.fillStyle = C.land; c.strokeStyle = C.land; c.lineWidth = 0.5 / k;
  for (const o of shapes) { c.fill(o.p); c.stroke(o.p); }
  c.fillStyle = C.sea; for (const l of lakes) c.fill(l);
  const mark = (r) => { c.setTransform(s, 0, 0, s, s * (x + k * at[0]), s * (y + k * at[1])); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = C.blue; c.fill(); };
  const least = width < 500 ? 16 : 0;   // a small shot draws the mark a little bigger, to be seen
  if (mode === 'hard') mark(Math.max(5, least));
  else {
    const o = shapeOf.get(p.id);
    c.fillStyle = C.blue; c.fill(o.p); c.strokeStyle = C.line; c.lineWidth = Math.max(1.2, least / 6) / k; c.stroke(o.p);
    if (dot) mark(Math.max(6, least));
  }
  return k;
}

const nearestArea = (p) => { const a = p.anchor; return d3.minIndex(areas, (x) => d3.geoDistance(a, x.at)); };
const groups = d3.group(places, nearestArea);
const cells = [];
for (const [i] of areas.entries()) {
  const g = groups.get(i);
  if (!g) continue;
  const h = document.createElement('h2');
  h.id = 'area-' + i; h.textContent = areas[i].name;
  const box = document.createElement('div');
  box.className = 'shots';
  for (const p of g) {
    const f = document.createElement('figure');
    f.innerHTML = `<canvas></canvas><figcaption>${p.name} <span></span></figcaption>`;
    f.onclick = () => { $('#big').hidden = false; $('#big p').textContent = p.name; draw($('#big canvas'), p, innerWidth); };
    box.append(f);
    cells.push({ p, f });
  }
  $('#sheet').append(h, box);
}
$('#big').onclick = () => { $('#big').hidden = true; };
addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#big').hidden = true; });

let queued = false;
function redraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    for (const { p, f } of cells) $('span', f).textContent = draw($('canvas', f), p, 220).toFixed(1) + 'x';
  });
}
function sliders() {
  $('#areas').replaceChildren(...areas.map((a, i) => {
    const l = document.createElement('label');
    l.innerHTML = `${a.name}<input type="range" min="1" max="10" step="0.1" value="${a.k}"><output>${a.k.toFixed(1)}</output>`;
    const input = $('input', l);
    input.oninput = () => { a.k = Number(input.value); $('output', l).textContent = a.k.toFixed(1); redraw(); };
    input.onpointerdown = () => $('#area-' + i)?.scrollIntoView({ block: 'start' });
    return l;
  }));
}
for (const b of document.querySelectorAll('#mode button')) b.onclick = () => { mode = b.dataset.v; sync(); };
function sync() {
  for (const b of document.querySelectorAll('#mode button')) b.classList.toggle('pressed', b.dataset.v === mode);
  redraw();
}
$('#reset').onclick = () => { areas = ZOOM_AREAS.map((a) => ({ ...a })); sliders(); redraw(); $('#said').textContent = 'Back to the game\'s own settings.'; };
$('#copy').onclick = async () => {
  const text = areas.map((a) => `${a.name}: ${a.k}`).join('\n');
  try { await navigator.clipboard.writeText(text); $('#said').textContent = 'Copied. Paste it to Claude.'; }
  catch { $('#said').textContent = text; }
};
sliders(); sync();
window.zoomPage = { shot, cells, setMode: (m) => { mode = m; sync(); } };
