// Island panels: small fixed maps of island areas (Eastern Caribbean,
// Micronesia, the South Pacific…) laid over open sea in some regions. Each
// is its own map at its own zoom; the main map keeps its dots, and a dashed
// line on it marks what each panel shows. No questions here: a click in a
// panel is handed back as a place id, and every highlight on the main map
// (answer colours, wrong flash, revealed answer, locked) is mirrored.
//
// Small islands are drawn again a little bigger, in place (scaled about
// their own middle), so they can be seen and clicked; a click within
// PANEL_SETTINGS.bufferPx of an island counts, and the mouse becomes a hand
// wherever it would.

import { createMap, MAP_SETTINGS } from './map.js';
import { PANEL_SETTINGS, ISLAND_COUNTRIES, panelsOf } from './layout.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// main: the main map. container: where the panels go. areas: an <svg> over
// the main map for the dashed lines.
//   onClick(id, near)   a place was clicked in a panel
//   clickRule()         { bufferPx, prefer } for the current question
//   onMove(e, lonLat)   the mouse moved over a panel (lonLat or null)
export function createPanels({ main, set, container, areas, onClick, clickRule = () => ({}), onMove = () => {} },
                             d3 = window.d3) {
  let panels = [];               // { el, map, def, enlarged: Map id -> [path] }
  const marks = new Map();       // id -> Set of classes, as on the main map
  const styles = new Map();      // id -> { CSS property: value }, as on the main map

  // ----- mirror the main map's highlights -----

  const orig = { mark: main.mark, unmark: main.unmark, clearMarks: main.clearMarks, flash: main.flash,
                 setStyle: main.setStyle, clearStyles: main.clearStyles };
  const styleEl = (el, id) => { el.removeAttribute('style'); for (const [k, v] of Object.entries(styles.get(id) || {})) el.style.setProperty(k, v); };
  main.setStyle = (id, prop, value) => {
    orig.setStyle(id, prop, value);
    const st = styles.get(id) || {};
    if (value === null || value === undefined) delete st[prop]; else st[prop] = String(value);
    styles.set(id, st);
    each((p) => { p.map.setStyle(id, prop, value); for (const el of enlargedOf(p, id)) styleEl(el, id); });
  };
  main.clearStyles = () => {
    orig.clearStyles();
    const ids = [...styles.keys()];
    styles.clear();
    each((p) => { p.map.clearStyles(); for (const id of ids) for (const el of enlargedOf(p, id)) el.removeAttribute('style'); });
  };
  const each = (fn) => { for (const p of panels) fn(p); };
  const enlargedOf = (p, id) => p.enlarged.get(id) || [];
  main.mark = (id, cls) => {
    orig.mark(id, cls);
    if (!marks.has(id)) marks.set(id, new Set());
    marks.get(id).add(cls);
    each((p) => { p.map.mark(id, cls); for (const el of enlargedOf(p, id)) el.classList.add(cls); });
  };
  main.unmark = (id, cls) => {
    orig.unmark(id, cls);
    marks.get(id)?.delete(cls);
    each((p) => { p.map.unmark(id, cls); for (const el of enlargedOf(p, id)) el.classList.remove(cls); });
  };
  main.clearMarks = () => {
    orig.clearMarks();
    const ids = [...marks.keys()];
    marks.clear();
    each((p) => {
      p.map.clearMarks();
      for (const id of ids) for (const el of enlargedOf(p, id)) el.setAttribute('class', el.dataset.base);
      islandish(p);
    });
  };
  main.flash = (id, cls, ms) => {
    orig.flash(id, cls, ms);
    each((p) => {
      p.map.flash(id, cls, ms);
      for (const el of enlargedOf(p, id)) { el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
    });
  };

  // Island countries get a stronger land colour in panels (app.css).
  function islandish(p) { for (const id of ISLAND_COUNTRIES) p.map.mark(id, 'islandish'); }

  // ----- building -----

  // The places, and the shapes near a lon/lat box (so panel maps stay light).
  function near([[w, s], [e, n]], margin = 12) {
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

  // Width ÷ height of a lon/lat box once drawn.
  function boxAspect([[w, s], [e, n]]) {
    if (e < w) e += 360;
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const lon = w + ((e - w) * i) / 12, lat = s + ((n - s) * i) / 12;
      pts.push([lon, s], [lon, n], [w, lat], [e, lat]);
    }
    const p = d3.geoEqualEarth().rotate([-(w + e) / 2, 0]);
    const [[x0, y0], [x1, y1]] = d3.geoPath(p).bounds({ type: 'MultiPoint', coordinates: pts.map(([x, y]) => [x > 180 ? x - 360 : x, y]) });
    return (x1 - x0) / (y1 - y0);
  }

  // Where a click at clientX/Y on a panel lands, as a place (or null).
  function resolve(p, under, e) {
    const r = p.el.querySelector('.panel-map').getBoundingClientRect();
    const { bufferPx = 0, prefer = null } = clickRule();
    return p.map.resolveClick(under, [e.clientX - r.left, e.clientY - r.top], {
      bufferPx: Math.max(PANEL_SETTINGS.bufferPx, bufferPx), prefer: bufferPx ? prefer : null,
    });
  }

  function build(def) {
    const el = document.createElement('div');
    el.className = 'island-panel';
    Object.assign(el.style, Object.fromEntries(Object.entries(def.at).map(([k, v]) => [k, v + 'px'])));
    const [min, vw, max] = def.width;
    el.style.width = `clamp(${min}px, ${vw}vw, ${max}px)`;
    el.style.aspectRatio = String(boxAspect(def.box));
    el.innerHTML = '<div class="panel-map"></div><svg class="enlarged"></svg>';
    container.appendChild(el);
    const data = near(def.box);
    const map = createMap(el.querySelector('.panel-map'), { ...data, settings: { ...MAP_SETTINGS, padding: 4, dotBelowPx: 0 } });
    let [[w], [e]] = def.box;
    if (e < w) e += 360;
    map.setView({ center: (w + e) / 2, view: def.box });
    const p = { el, map, def, data, enlarged: new Map() };
    map.onClick((under, ev) => { const { id, near: n } = resolve(p, under, ev); if (id) onClick(id, n); });
    const svg = el.querySelector('.enlarged');
    svg.addEventListener('click', (ev) => {
      const under = ev.target.closest('[data-id]')?.getAttribute('data-id');
      if (!under) return;
      ev.stopPropagation();
      const { id, near: n } = resolve(p, under, ev);
      if (id) onClick(id, n);
    });
    el.addEventListener('mousemove', (ev) => {
      const under = ev.target.closest('[data-id]')?.getAttribute('data-id') || null;
      el.style.cursor = resolve(p, under, ev).id ? 'pointer' : '';
      const r = el.querySelector('.panel-map').getBoundingClientRect();
      onMove(ev, map.unproject([ev.clientX - r.left, ev.clientY - r.top]));
    });
    islandish(p);
    for (const [id, set_] of marks) for (const cls of set_) map.mark(id, cls);
    for (const [id, st] of styles) for (const [k, v] of Object.entries(st)) map.setStyle(id, k, v);
    drawEnlarged(p, svg);
    return p;
  }

  // Small islands drawn again bigger, in place: towards enlargeTo px, at most
  // enlargeMax × the panel's (and the country's) factor.
  function drawEnlarged(p, svg) {
    const [W, H] = p.map.size;
    const out = [];
    for (const f of p.data.shapes.features) {
      const place = set.byId.get(f.id);
      const more = (p.def.enlarge ?? 1) * (p.def.enlargeById?.[f.id] ?? 1);
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      let d = '';
      for (const poly of polys) {
        const rings = poly.map((ring) => ring.map((pt) => p.map.baseXY(pt)).filter(Boolean));
        const outer = rings[0];
        if (!outer || outer.length < 3) continue;
        const xs = outer.map((q) => q[0]), ys = outer.map((q) => q[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        if (x1 < 0 || x0 > W || y1 < 0 || y0 > H) continue;
        const k = Math.min(PANEL_SETTINGS.enlargeMax * more, (PANEL_SETTINGS.enlargeTo * more) / Math.max(x1 - x0, y1 - y0, 0.01));
        if (k <= 1.05) continue;
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        for (const ring of rings) d += 'M' + ring.map(([x, y]) => `${cx + k * (x - cx)},${cy + k * (y - cy)}`).join('L') + 'Z';
      }
      if (!d) continue;
      const base = ['place', place?.askable ? 'askable' : 'other', ISLAND_COUNTRIES.has(f.id) ? 'islandish' : ''].join(' ').trim();
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('data-id', f.id);
      path.dataset.base = base;
      path.setAttribute('class', [base, ...(marks.get(f.id) || [])].join(' '));
      styleEl(path, f.id);
      svg.appendChild(path);
      out.push(path);
      if (!p.enlarged.has(f.id)) p.enlarged.set(f.id, []);
      p.enlarged.get(f.id).push(path);
    }
    return out;
  }

  // ----- the dashed line on the main map: exactly what each panel shows -----

  function drawAreas() {
    areas.replaceChildren();
    for (const p of panels) {
      const [W, H] = p.map.size;
      const edge = [];
      for (let i = 0; i <= 16; i++) edge.push([W * i / 16, 0]);
      for (let i = 0; i <= 16; i++) edge.push([W, H * i / 16]);
      for (let i = 0; i <= 16; i++) edge.push([W * (1 - i / 16), H]);
      for (let i = 0; i <= 16; i++) edge.push([0, H * (1 - i / 16)]);
      const xy = edge.map((q) => p.map.unproject(q)).filter(Boolean).map((ll) => main.project(ll)).filter(Boolean);
      let d = '';
      xy.forEach((q, i) => { d += (i && Math.abs(q[0] - xy[i - 1][0]) < 200 ? 'L' : 'M') + q.join(','); });
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('class', 'panel-area');
      path.setAttribute('d', d + 'Z');
      areas.appendChild(path);
    }
  }
  main.onZoom(drawAreas);   // the main map was redrawn (new view, resize)

  // ----- showing -----

  // Show the panels for a scope (none if it has none, or on is false).
  function show(scopeId, on = true) {
    container.replaceChildren();
    panels = [];
    if (on) {
      for (const def of panelsOf(set, scopeId)) {
        const p = build(def);
        if (def.above !== undefined) {
          const below = panels[def.above].el;
          p.el.style.bottom = (parseFloat(below.style.bottom) || 16) + below.offsetHeight + 12 + 'px';
        }
        panels.push(p);
      }
    }
    drawAreas();
  }

  return {
    show,
    has: (scopeId) => panelsOf(set, scopeId).length > 0,
    get panels() { return panels; },
  };
}
