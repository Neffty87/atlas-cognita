// Draws a map set, reports which place was clicked, and highlights places.
// Knows nothing about questions, rounds or scoring.
//
// Areas are drawn as shapes. An area too small to click at the current zoom
// also gets a dot marker with a larger click area; dots that crowd each other
// split the space between them so none is hidden behind another.
//
// Highlights are CSS classes (see app.css): mark(id, 'tint-1') adds one,
// unmark(id, 'tint-1') removes it, flash(id, cls, ms) adds one for a moment.

export const MAP_SETTINGS = {
  dotBelowPx: 10,      // an area whose size (square root of its area) is below this gets a dot
  dotRadius: 3.5,      // visible dot, in screen pixels
  hitRadius: 11,       // click area around a dot, in screen pixels
  minTargetPx: 10,     // smallest acceptable click target (checked by the tests)
  maxZoom: 40,
  padding: 16,         // space around a fitted view, in pixels
  clickSlopPx: 4,      // a drag shorter than this still counts as a click
};

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createMap(container, { places, shapes, settings = MAP_SETTINGS, d3 = window.d3 }) {
  const placeById = new Map(places.map((p) => [p.id, p]));
  const features = shapes.features.filter((f) => placeById.has(f.id));
  const marks = new Map(); // id -> Set of classes
  const listeners = [];
  const zoomListeners = []; // called after every redraw: zoom, drag, resize, new view

  const svg = d3.select(container).append('svg').attr('class', 'map');
  const zoomLayer = svg.append('g').attr('class', 'zoom-layer');
  const sphere = zoomLayer.append('path').attr('class', 'sphere');
  const graticule = zoomLayer.append('path').attr('class', 'graticule'); // shown only if the look gives it a colour
  const areaLayer = zoomLayer.append('g').attr('class', 'areas');
  const dotLayer = svg.append('g').attr('class', 'dots');

  const areaPaths = areaLayer.selectAll('path')
    .data(features, (f) => f.id)
    .join('path')
    .attr('class', (f) => 'place ' + (placeById.get(f.id).askable ? 'askable' : 'other'))
    .attr('data-id', (f) => f.id);
  const pathById = new Map();
  areaPaths.each(function (f) { pathById.set(f.id, this); });

  let width = 0, height = 0;
  let projection = null;
  let view = null;           // { center, view: [[w, s], [e, n]] }
  let transform = d3.zoomIdentity;
  let base = new Map();      // id -> { x, y, size } at zoom 1, in pixels
  let dotEls = new Map();    // id -> <g> for places currently shown as dots

  const zoom = d3.zoom()
    .scaleExtent([1, settings.maxZoom])
    .clickDistance(settings.clickSlopPx)
    .on('zoom', (event) => {
      transform = event.transform;
      zoomLayer.attr('transform', transform);
      drawDots();
      for (const fn of zoomListeners) fn(transform);
    });
  let zoomable = false;

  svg.on('click', (event) => {
    const el = event.target.closest('[data-id]');
    if (!el) return;
    const id = el.getAttribute('data-id');
    for (const fn of listeners) fn(id, event);
  });

  // ----- views -----

  function measure() {
    const r = container.getBoundingClientRect();
    width = Math.max(1, Math.round(r.width));
    height = Math.max(1, Math.round(r.height));
    svg.attr('width', width).attr('height', height).attr('viewBox', `0 0 ${width} ${height}`);
  }

  // Points along the edge of a lon/lat box, so the box can be fitted after projecting.
  function boxOutline([[w, s], [e, n]], center = 0) {
    if (e < w) e += 360; // the box crosses the date line
    if (e - w >= 360) { w = center - 179.9; e = center + 179.9; } // all the way round
    const pts = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const lon = w + ((e - w) * i) / steps;
      pts.push([lon, s], [lon, n]);
    }
    for (let i = 0; i <= steps; i++) {
      const lat = s + ((n - s) * i) / steps;
      pts.push([w, lat], [e, lat]);
    }
    return { type: 'MultiPoint', coordinates: pts.map(([x, y]) => [x > 180 ? x - 360 : x, y]) };
  }

  function render() {
    if (!view) return;
    measure();
    const pad = settings.padding;
    projection = d3.geoEqualEarth()
      .rotate([-(view.center || 0), 0])
      .fitExtent([[pad, pad], [width - pad, height - pad]], boxOutline(view.view, view.center || 0));
    const path = d3.geoPath(projection);
    sphere.attr('d', path({ type: 'Sphere' }));
    graticule.attr('d', path(d3.geoGraticule10()));
    areaPaths.attr('d', path);
    base = new Map();
    for (const f of features) {
      const p = placeById.get(f.id);
      const xy = projection(p.anchor) || [NaN, NaN];
      base.set(f.id, { x: xy[0], y: xy[1], size: Math.sqrt(Math.abs(path.area(f))) });
    }
    zoom.extent([[0, 0], [width, height]]).translateExtent([[0, 0], [width, height]]);
    svg.call(zoom.transform, d3.zoomIdentity); // also redraws the dots
  }

  function setView(next) {
    view = next;
    render();
  }

  function setZoomable(on) {
    zoomable = on;
    if (on) svg.call(zoom);
    else {
      svg.call(zoom.transform, d3.zoomIdentity);
      svg.on('.zoom', null);
    }
  }

  function resetZoom() {
    svg.call(zoom.transform, d3.zoomIdentity);
  }

  // Zoom by k with a place in the middle of the screen.
  function zoomAround(id, k) {
    const b = base.get(id);
    if (!b) return;
    const t = d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-b.x, -b.y);
    svg.call(zoom.transform, zoom.constrain()(t, [[0, 0], [width, height]], zoom.translateExtent()));
  }

  // Zoom back out if a place's anchor is off screen.
  function ensureVisible(id) {
    const b = base.get(id);
    if (!b) return;
    const [x, y] = transform.apply([b.x, b.y]);
    if (!(x >= 0 && x <= width && y >= 0 && y <= height)) resetZoom();
  }

  // ----- dots -----

  function drawDots() {
    const k = transform.k;
    const shown = [];
    for (const f of features) {
      const p = placeById.get(f.id);
      const b = base.get(f.id);
      if (!p.askable || !b || !Number.isFinite(b.x)) continue;
      if (b.size * k >= settings.dotBelowPx) continue;
      const [x, y] = transform.apply([b.x, b.y]);
      if (x < -50 || x > width + 50 || y < -50 || y > height + 50) continue;
      shown.push({ id: f.id, x, y });
    }
    const cells = hitCells(shown, settings.hitRadius, [-60, -60, width + 60, height + 60], d3);

    const next = new Map();
    for (let i = 0; i < shown.length; i++) {
      const { id, x, y } = shown[i];
      let g = dotEls.get(id);
      if (!g) {
        g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('data-id', id);
        g.innerHTML = '<path class="hit"></path><circle class="mark"></circle>';
        dotLayer.node().appendChild(g);
      }
      g.setAttribute('class', 'dot ' + [...(marks.get(id) || [])].join(' '));
      const c = g.lastChild;
      c.setAttribute('cx', x);
      c.setAttribute('cy', y);
      c.setAttribute('r', settings.dotRadius);
      g.firstChild.setAttribute('d', 'M' + cells[i].map((pt) => pt.join(',')).join('L') + 'Z');
      next.set(id, g);
    }
    for (const [id, g] of dotEls) if (!next.has(id)) g.remove();
    dotEls = next;
  }

  // ----- highlights -----

  function applyMarks(id) {
    const cls = [...(marks.get(id) || [])];
    const el = pathById.get(id);
    if (el) {
      const p = placeById.get(id);
      el.setAttribute('class', ['place', p.askable ? 'askable' : 'other', ...cls].join(' '));
    }
    const g = dotEls.get(id);
    if (g) g.setAttribute('class', ['dot', ...cls].join(' '));
  }

  function mark(id, cls) {
    if (!marks.has(id)) marks.set(id, new Set());
    marks.get(id).add(cls);
    applyMarks(id);
  }

  function unmark(id, cls) {
    marks.get(id)?.delete(cls);
    applyMarks(id);
  }

  function clearMarks() {
    const ids = [...marks.keys()];
    marks.clear();
    ids.forEach(applyMarks);
  }

  function flash(id, cls, ms) {
    mark(id, cls);
    setTimeout(() => unmark(id, cls), ms);
  }

  // ----- for tests and debugging -----

  // How each place can be clicked right now: by its area or by a dot, how big
  // that target is in pixels, and whether it is on screen.
  function clickTargets() {
    const out = [];
    for (const f of features) {
      const b = base.get(f.id);
      if (!b) continue;
      const dot = dotEls.get(f.id);
      const [x, y] = transform.apply([b.x, b.y]);
      const onScreen = x >= 0 && x <= width && y >= 0 && y <= height;
      if (dot) {
        const box = dot.firstChild.getBBox();
        out.push({ id: f.id, via: 'dot', size: Math.min(box.width, box.height), onScreen });
      } else {
        out.push({ id: f.id, via: 'area', size: b.size * transform.k, onScreen });
      }
    }
    return out;
  }

  // A [lon, lat] point in screen pixels at the current view and zoom (for
  // drawing points on top of the map), or null before the first view.
  function project(lonLat) {
    const xy = projection && projection(lonLat);
    return xy ? transform.apply(xy) : null;
  }

  // The [lon, lat] under a screen point, or null (before the first view, or
  // off the globe).
  function unproject(xy) {
    if (!projection) return null;
    const lonLat = projection.invert(transform.invert(xy));
    return lonLat && Number.isFinite(lonLat[0]) && Number.isFinite(lonLat[1]) ? lonLat : null;
  }

  const onResize = () => {
    const r = container.getBoundingClientRect();
    if (Math.round(r.width) !== width || Math.round(r.height) !== height) render();
  };
  new ResizeObserver(onResize).observe(container);
  window.addEventListener('resize', onResize);

  return {
    element: svg.node(),
    setView, setZoomable, resetZoom, ensureVisible, zoomAround,
    mark, unmark, clearMarks, flash,
    onClick: (fn) => listeners.push(fn),
    onZoom: (fn) => zoomListeners.push(fn),
    clickTargets, project, unproject,
    get zoomable() { return zoomable; },
    get center() { return view ? view.center || 0 : 0; },  // the projection's central longitude
  };
}

// The click area of each dot: a circle, cut down where it would overlap a
// neighbouring dot's (each point goes to its nearest dot).
export function hitCells(points, radius, bounds, d3 = window.d3) {
  const circle = (x, y) => {
    const n = 20;
    return Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n;
      return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
    });
  };
  if (points.length < 2) return points.map((p) => circle(p.x, p.y));
  const voronoi = d3.Delaunay.from(points, (p) => p.x, (p) => p.y).voronoi(bounds);
  return points.map((p, i) => {
    const cell = voronoi.cellPolygon(i);
    const c = circle(p.x, p.y);
    if (!cell) return c;
    const clipped = clipConvex(c, cell.slice(0, -1));
    return clipped.length >= 3 ? clipped : c;
  });
}

// Sutherland–Hodgman: the part of `subject` inside the convex polygon `clip`.
export function clipConvex(subject, clip) {
  let area = 0;
  for (let i = 0; i < clip.length; i++) {
    const [x1, y1] = clip[i], [x2, y2] = clip[(i + 1) % clip.length];
    area += x1 * y2 - x2 * y1;
  }
  const sign = area >= 0 ? 1 : -1;
  const inside = (p, a, b) => sign * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= 0;
  const cross = (p, q, a, b) => {
    const [x1, y1] = p, [x2, y2] = q, [x3, y3] = a, [x4, y4] = b;
    const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d;
    return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
  };
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length];
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j], q = input[(j + 1) % input.length];
      const pIn = inside(p, a, b), qIn = inside(q, a, b);
      if (pIn) out.push(p);
      if (pIn !== qIn) out.push(cross(p, q, a, b));
    }
  }
  return out;
}
