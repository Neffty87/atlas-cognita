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
//
// Points (setPoints: the capitals) are drawn over each panel too, moved
// with their island's enlargement like the pin.
//
// An inset (layout.js, `inset`: Alaska and Hawaii on the US map) is the
// only place its state is drawn: it is always shown, [I] leaves it alone,
// and it has no dashed area on the main map.

import { createMap, MAP_SETTINGS, hitCells, pointMark, spreadPoints, leaderPath } from './map.js';
import { PANEL_SETTINGS, ISLAND_COUNTRIES, panelsOf } from './layout.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// main: the main map. container: where the panels go. areas: an <svg> over
// the main map for the dashed lines.
//   onClick(id, near, lonLat)  a place was clicked in a panel; id null with
//                       lonLat: a click on nothing that counts (points judged
//                       by distance, capitals Hard)
//   clickRule()         { bufferPx, placeKm, prefer, points } for the current
//                       question; points: 'hidden' (a click is judged by its
//                       distance to the points: placing a capital, within
//                       bufferPx or placeKm, whichever is more) or absent (places)
//   onMove(e, lonLat)   the mouse moved over a panel (lonLat or null)
export function createPanels({ main, set, container, areas, onClick, clickRule = () => ({}), onMove = () => {} },
                             d3 = window.d3) {
  let panels = [];               // { el, map, def, data, ids (its places), enlarged: Map id -> [path],
                                 //   scales: Map id -> [{ box, cx, cy, k }] (how each piece was enlarged) }
  let pin = null;                // typing mode's pin: { lonLat, id }, shown in the panels too
  let points = [];               // { id, lonLat }: the main map's points, drawn in the panels too

  // ----- mirror the main map's highlights -----

  // The main map is the one record of what is highlighted: whenever a
  // place's marks or styles change there (a mark, a flash ending, a clear),
  // each panel copies that place's from it. Island countries also get a
  // stronger land colour in panels ('islandish', app.css).
  function copyPlace(p, id) {
    const cls = main.marksOf(id);
    const style = main.styleOf(id);
    p.map.setMarks(id, ISLAND_COUNTRIES.has(id) ? [...cls, 'islandish'] : cls);
    p.map.setStyles(id, style);
    for (const el of p.enlarged.get(id) || []) {
      el.setAttribute('class', [el.dataset.base, ...cls].join(' '));
      styleEl(el, style);
    }
    const pt = p.pointEls?.get(id);
    if (pt) { pt.setAttribute('class', ['point', ...cls].join(' ')); styleEl(pt, style); }
    drawAskedDot(p, id, cls.includes('asked'));
  }

  // Typing mode's asked country, when it's too small to see in a panel (a
  // speck even enlarged): a dot on it, like the main map's asked dot
  // (Tyler, 2026-11-22: shown in the panel as well as on the map). Not
  // when the pin is on it (capitals), which marks the spot already.
  function drawAskedDot(p, id, on) {
    if (p.askedDot?.id === id && !on) { p.askedDot.el.remove(); p.askedDot = null; }
    if (!on || (pin && pin.id === id)) return;
    const k = Math.max(1, ...(p.scales.get(id) || []).map((s) => s.k));
    if ((p.map.sizeOf(id) || 0) * k >= MAP_SETTINGS.dotBelowPx) return;
    const place = set.byId.get(id);
    const xy = place && spotIn(p, place.anchor, id);
    if (!xy) return;
    p.askedDot?.el.remove();
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'dot asked');
    g.innerHTML = '<circle class="mark"></circle>';
    g.firstChild.setAttribute('cx', xy[0]);
    g.firstChild.setAttribute('cy', xy[1]);
    g.firstChild.setAttribute('r', MAP_SETTINGS.dotRadius);
    const svg = p.el.querySelector('.enlarged');
    svg.insertBefore(g, svg.querySelector('.pin'));  // under the pin
    p.askedDot = { id, el: g };
  }
  const styleEl = (el, style) => { el.removeAttribute('style'); for (const [k, v] of Object.entries(style)) el.style.setProperty(k, v); };
  main.onChange((id) => { for (const p of panels) if (p.ids.has(id)) copyPlace(p, id); });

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
  // Placing a capital ('hidden'): by distance to the points drawn here.
  function resolve(p, under, e) {
    const r = p.el.querySelector('.panel-map').getBoundingClientRect();
    const xy = [e.clientX - r.left, e.clientY - r.top];
    const { bufferPx = 0, placeKm = 0, prefer = null, points: mode } = clickRule();
    if (mode === 'hidden') {
      const spot = points.find((q) => q.id === prefer)?.lonLat;
      const kpp = spot && placeKm ? p.map.kmPerPx(spot) : null;
      // The main map's reach (placeKm or bufferPx), not the islands' 14 px:
      // that is for hitting a small island, not for how near a spot counts.
      const reach = Math.max(bufferPx, kpp ? placeKm / kpp : 0);
      return { ...pointAt(p, xy, reach, prefer), xy };
    }
    return p.map.resolveClick(under, xy, {
      bufferPx: Math.max(PANEL_SETTINGS.bufferPx, bufferPx), prefer: bufferPx ? prefer : null,
    });
  }

  // The point a click counts as, by distance (map.resolvePoint's rule, on
  // the points' true spots in the panel, not where a spread draws them).
  function pointAt(p, xy, bufferPx, prefer) {
    const d = (q) => Math.hypot((q.x0 ?? q.x) - xy[0], (q.y0 ?? q.y) - xy[1]);
    const r = MAP_SETTINGS.pointRadius;
    const asked = p.pointXY.find((q) => q.id === prefer);
    if (asked && d(asked) <= bufferPx) return { id: prefer, near: d(asked) > r };
    let best = null;
    for (const q of p.pointXY) if (d(q) <= bufferPx && (!best || d(q) < d(best))) best = q;
    return best ? { id: best.id, near: d(best) > r } : { id: null, near: false };
  }

  // A click handed back: a place, or (points by distance) nothing at a spot.
  function clicked(p, res) {
    if (res.id) onClick(res.id, res.near, null);
    else if (clickRule().points === 'hidden' && res.xy) onClick(null, false, p.map.unproject(res.xy));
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
    const p = { el, map, def, data, ids: new Set(data.places.map((q) => q.id)), enlarged: new Map(), scales: new Map(),
                pointEls: new Map(), pointXY: [] };
    map.onClick((under, ev) => clicked(p, resolve(p, under, ev)));
    const svg = el.querySelector('.enlarged');
    svg.addEventListener('click', (ev) => {
      const under = map.idOf(ev.target);  // a backdrop place is no click
      if (!under) return;
      ev.stopPropagation();
      clicked(p, resolve(p, under, ev));
    });
    el.addEventListener('mousemove', (ev) => {
      const under = map.idOf(ev.target);
      el.style.cursor = clickRule().points !== 'hidden' && resolve(p, under, ev).id ? 'pointer' : '';
      const r = el.querySelector('.panel-map').getBoundingClientRect();
      onMove(ev, map.unproject([ev.clientX - r.left, ev.clientY - r.top]));
    });
    drawEnlarged(p, svg);
    drawPoints(p);
    for (const id of p.ids) copyPlace(p, id);
    drawPin(p);
    return p;
  }

  // Where a [lon, lat] on place `id` is drawn in a panel (moved with the
  // island's enlargement), or null when the panel doesn't show it.
  function spotIn(p, lonLat, id) {
    let xy = p.map.baseXY(lonLat);
    const [W, H] = p.map.size;
    if (!xy || xy[0] < 0 || xy[0] > W || xy[1] < 0 || xy[1] > H) return null;
    const s = (p.scales.get(id) || []).find(({ box: [x0, y0, x1, y1] }) =>
      xy[0] >= x0 - 1 && xy[0] <= x1 + 1 && xy[1] >= y0 - 1 && xy[1] <= y1 + 1);
    if (s) xy = [s.cx + s.k * (xy[0] - s.cx), s.cy + s.k * (xy[1] - s.cy)];
    return xy;
  }

  // ----- points (capitals) -----

  function drawPoints(p) {
    const svg = p.el.querySelector('.enlarged');
    for (const g of p.pointEls.values()) g.remove();
    p.pointEls = new Map();
    p.pointXY = [];
    for (const { id, lonLat } of points) {
      const xy = spotIn(p, lonLat, id);
      if (xy) p.pointXY.push({ id, x: xy[0], y: xy[1] });
    }
    const [W, H] = p.map.size;
    p.pointXY = spreadPoints(p.pointXY, MAP_SETTINGS.pointSpreadPx);   // apart like the main map's
    const cells = hitCells(p.pointXY, MAP_SETTINGS.pointHitRadius, [-20, -20, W + 20, H + 20], d3);
    p.pointXY.forEach(({ id, x, y, x0, y0 }, i) => {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('data-id', id);
      g.innerHTML = '<path class="leader"></path><path class="hit"></path><path class="mark"></path>';
      g.children[0].setAttribute('d', leaderPath(x0, y0, x, y));
      g.children[1].setAttribute('d', 'M' + cells[i].map((pt) => pt.join(',')).join('L') + 'Z');
      g.children[2].setAttribute('d', pointMark(MAP_SETTINGS.pointShape, x, y, MAP_SETTINGS.pointRadius));
      svg.insertBefore(g, svg.querySelector('.pin'));  // under the pin
      p.pointEls.set(id, g);
      p.ids.add(id);
      copyPlace(p, id);
    });
  }

  function setPoints(list) {
    points = (list || []).map(({ id, lonLat }) => ({ id, lonLat }));
    for (const p of panels) drawPoints(p);
  }

  // Small islands drawn again bigger, in place: towards enlargeTo px, at most
  // enlargeMax × the panel's (and the country's) factor.
  function drawEnlarged(p, svg) {
    const [W, H] = p.map.size;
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
        if (!p.scales.has(f.id)) p.scales.set(f.id, []);
        p.scales.get(f.id).push({ box: [x0, y0, x1, y1], cx, cy, k });
      }
      if (!d) continue;
      const base = ['place', place?.askable ? 'askable' : 'other', ISLAND_COUNTRIES.has(f.id) ? 'islandish' : ''].join(' ').trim();
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('data-id', f.id);
      path.dataset.base = base;
      path.setAttribute('class', base);
      svg.appendChild(path);
      if (!p.enlarged.has(f.id)) p.enlarged.set(f.id, []);
      p.enlarged.get(f.id).push(path);
    }
  }

  // ----- the pin (typing mode, Hard) -----

  // Drawn over the enlarged islands; on an enlarged island it moves with the
  // enlargement, so it stays on the same spot of the island.
  function drawPin(p) {
    const svg = p.el.querySelector('.enlarged');
    svg.querySelector('.pin')?.remove();
    if (!pin) return false;
    const xy = spotIn(p, pin.lonLat, pin.id);
    if (!xy) return false;
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('class', 'pin');
    c.setAttribute('cx', xy[0]);
    c.setAttribute('cy', xy[1]);
    c.setAttribute('r', MAP_SETTINGS.pinRadius);
    svg.appendChild(c);
    return true;
  }

  // The "right" ring (map.ripple) in the panel that shows [lon, lat] on
  // place `id`, moved with the island's enlargement. Says whether one did.
  // cls: 'ripple miss' for a click on nothing (capitals, Hard).
  function ripple(lonLat, id, ms = 700, cls = 'ripple') {
    for (const p of panels) {
      const xy = spotIn(p, lonLat, id);
      if (!xy) continue;
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('class', cls);
      c.setAttribute('cx', xy[0]);
      c.setAttribute('cy', xy[1]);
      c.setAttribute('r', MAP_SETTINGS.pinRadius + 1);
      p.el.querySelector('.enlarged').appendChild(c);
      setTimeout(() => c.remove(), ms);
      return true;
    }
    return false;
  }

  // lonLat: [lon, lat], or null for none; id: the place it is on. Says
  // whether a panel shows it (the main map shows it as well).
  function setPin(lonLat, id = null) {
    pin = lonLat ? { lonLat, id } : null;
    let shown = false;
    for (const p of panels) shown = drawPin(p) || shown;
    return shown;
  }

  // ----- the dashed line on the main map: exactly what each panel shows -----

  function drawAreas() {
    areas.replaceChildren();
    for (const p of panels) {
      if (p.def.inset) continue;  // what it shows isn't on the main map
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

  // Show the panels for a scope and layer (none if it has none, or on is
  // false). optional false leaves out all but the insets ([I] hid them).
  // A panel placed above or beside one that isn't shown is left out too.
  function show(scopeId, on = true, layer = 'location', optional = true) {
    container.replaceChildren();
    panels = [];
    const built = [];  // by place in panelsOf's list
    if (on) {
      panelsOf(set, scopeId, layer).forEach((def, i) => {
        const anchor = def.above ?? def.beside;
        if ((!def.inset && !optional) || (anchor !== undefined && !built[anchor])) return;
        const p = build(def);
        if (def.above !== undefined) {
          const below = built[def.above].el;
          p.el.style.bottom = (parseFloat(below.style.bottom) || 16) + below.offsetHeight + 12 + 'px';
        }
        if (def.beside !== undefined) {
          const left = built[def.beside].el;
          p.el.style.left = (parseFloat(left.style.left) || 16) + left.offsetWidth + 12 + 'px';
        }
        built[i] = p;
        panels.push(p);
      });
    }
    drawAreas();
  }

  return {
    show,
    setPin,
    setPoints,
    ripple,
    // Whether a scope has panels [I] can hide (insets don't count).
    has: (scopeId, layer = 'location') => panelsOf(set, scopeId, layer).some((d) => !d.inset),
    get panels() { return panels; },
  };
}
