// Draws a map set, reports which place was clicked, and highlights places.
// Knows nothing about questions, rounds or scoring.
//
// Areas are drawn as shapes. An area too small to click at the current zoom
// also gets a dot marker with a larger click area; dots that crowd each other
// split the space between them so none is hidden behind another.
//
// Highlights are CSS classes (see app.css): mark(id, 'tint-1') adds one,
// unmark(id, 'tint-1') removes it, flash(id, cls, ms) adds one for a moment.
// Places can also carry CSS custom properties (setStyle). onChange(fn) is
// told the id after any of these change, so another view (the island
// panels) can copy them from marksOf / styleOf.
//
// Clicks are reported as (id under the pointer or null for the sea, event,
// [x, y] on screen). A backdrop place (places.json `backdrop`: the US map's
// neighbouring countries, drawn for context only) is never clicked: a click
// on it is a click on the sea, and no buffer reaches it. resolveClick turns that into the place a click counts
// as when clicks get a buffer (see there).
//
// Points (setPoints, 2026-11-21: the capitals) are dots at a [lon, lat]
// that belong to a place: they carry its id, so its marks and styles show
// on them. Each has a click area cut between neighbours like the dots'
// (app.css leaves it off for now: the capitals are only looked at).
// resolvePoint judges a click by its distance to them (their true spots).
// Points nearly on top of each other on screen are nudged apart
// (spreadPoints), just enough that both show; overlapping is fine. A point
// moved further than a dot's width gets a hairline (.leader) home.
//
// Zooming and dragging (2026-12-23). Painting the land is slow: its outlines
// alone take a graphics chip about 90 ms on a sharp screen, so painting it at
// every step of a zoom made the app run at 9 frames a second and fall
// seconds behind a trackpad. So the land is a picture of its own
// (.map-land), painted a bit past the window's edges; while a zoom or drag is
// going on the picture is only moved and stretched, and it is painted
// again, sharp, when the zoom ends (moveLand, paintLand). Dots, points and
// pins are few and keep their size on screen: they are on a second picture on
// top (.map-marks), redrawn at every step.

export const MAP_SETTINGS = {
  dotBelowPx: 10,      // an area whose size (square root of its area) is below this gets a dot
  dotRadius: 3.5,      // visible dot, in screen pixels
  hitRadius: 11,       // click area around a dot, in screen pixels
  minTargetPx: 10,     // smallest acceptable click target (checked by the tests)
  maxZoom: 40,
  pinRadius: 5,        // typing mode's pin (setPin), in screen pixels
  pointRadius: 3.5,    // a point (setPoints: a capital): a diamond this far from its middle to each corner, in screen pixels
  pointShape: 'circle',   // 0.8 x pointRadius across the middle (2.8 px; Tyler, 2026-11-22), or 'diamond', 'ringed' (a circle with a pip)
  pipRadius: 1.3,      // the dot in the middle of a 'ringed' point
  pointHitRadius: 11,  // click area around a point, in screen pixels
  pointSpreadPx: 4,    // points nearly on top of each other (closer than this on screen) are nudged apart,
                       // just enough to show there are two; overlap is fine (Tyler, 2026-11-27: 8 was too much, 3 too little)
  padding: 16,         // space around a fitted view, in pixels
  clickSlopPx: 4,      // a drag shorter than this still counts as a click
  overscan: 0.5,       // how far past each edge the land is painted, as a part of the window's size, so a drag has land to show
  stretch: [0.5, 3],   // the land's picture is stretched between these during a zoom; past them it's painted again
  // Marks that draw an outline (in the stylesheets), lowest first: a place
  // with one is drawn over its neighbours so the whole outline shows.
  outlineClasses: ['tint-1', 'tint-2', 'tint-3', 'tint-miss', 'wrong', 'partner', 'asked', 'reveal', 'selected'],
};

const SVG_NS = 'http://www.w3.org/2000/svg';

// lakes (optional): big lakes, painted over the land in the sea's colour.
// The places keep their lakes as land; a lake has no id, so a click on one
// is a click on the water (Tyler, 2026-11-25).
export function createMap(container, { places, shapes, lakes = null, settings = MAP_SETTINGS, d3 = window.d3 }) {
  const placeById = new Map(places.map((p) => [p.id, p]));
  const placeClass = (p) => 'place ' + (p.askable ? 'askable' : 'other') + (p.backdrop ? ' backdrop' : '');
  const features = shapes.features.filter((f) => placeById.has(f.id));
  const featureById = new Map(features.map((f) => [f.id, f]));
  const marks = new Map(); // id -> Set of classes
  const styles = new Map(); // id -> { CSS custom property: value }, e.g. a colour by value
  const flashTimers = new Map(); // 'id class' -> timer, so a new flash restarts the old one
  const listeners = [];
  const changeListeners = []; // told the id after its marks or styles change
  const zoomListeners = []; // called after every redraw: zoom, drag, resize, new view
  const endListeners = [];  // called when a zoom or drag has finished (or a view was set)

  // root takes the mouse for both pictures: the land, and the marks over it.
  const root = d3.select(container).append('div').attr('class', 'map-root')
    .style('position', 'absolute').style('inset', '0').style('overflow', 'hidden');
  const land = root.append('svg').attr('class', 'map map-land').style('position', 'absolute');
  const svg = root.append('svg').attr('class', 'map map-marks').style('position', 'absolute')
    .style('pointer-events', 'none');   // the mouse goes through, except on a mark (app.css)
  const zoomLayer = land.append('g').attr('class', 'zoom-layer');
  const sphere = zoomLayer.append('path').attr('class', 'sphere');
  const graticule = zoomLayer.append('path').attr('class', 'graticule'); // shown only if the look gives it a colour
  const areaLayer = zoomLayer.append('g').attr('class', 'areas');
  const lakePaths = zoomLayer.append('g').attr('class', 'lakes').selectAll('path')
    .data(lakes?.features ?? [])
    .join('path')
    .attr('class', 'lake');
  const dotLayer = svg.append('g').attr('class', 'dots');
  const pointLayer = svg.append('g').attr('class', 'points');  // setPoints: drawn in screen pixels
  const pinLayer = svg.append('g').attr('class', 'pins');  // typing mode: one pin, drawn in screen pixels
  const rippleLayer = svg.append('g').attr('class', 'ripples');  // typing mode: "right" rings (ripple)

  const areaPaths = areaLayer.selectAll('path')
    .data(features, (f) => f.id)
    .join('path')
    .attr('class', (f) => placeClass(placeById.get(f.id)))
    .attr('data-id', (f) => f.id);
  const pathById = new Map();
  areaPaths.each(function (f) { pathById.set(f.id, this); });

  // Neighbours share an edge, and a path drawn later covers its half of an
  // earlier one's stroke, so a highlighted outline could show only in part
  // (2026-11-21, Brazil on the stats page). The place under the mouse and
  // every place with an outline mark are drawn last (in the order of
  // outlineClasses), so their whole outline shows.
  const outlineClasses = settings.outlineClasses ?? MAP_SETTINGS.outlineClasses;
  const raise = (el) => { if (el && el.parentNode.lastChild !== el) el.parentNode.appendChild(el); };
  const raiseMarked = () => {
    for (const c of outlineClasses) for (const [id, set] of marks) if (set.has(c)) raise(pathById.get(id));
  };
  areaLayer.on('mouseover', (event) => raise(event.target.closest('.place')));
  areaLayer.on('mouseout', raiseMarked);

  let width = 0, height = 0;
  let projection = null;
  let view = null;           // { center, view: [[w, s], [e, n]] }
  let transform = d3.zoomIdentity;
  let base = new Map();      // id -> { x, y, size } at zoom 1, in pixels
  let dotEls = new Map();    // id -> <g> for places currently shown as dots
  let outlines = new Map();  // id -> { rings, box } at zoom 1, in pixels; made when first needed
  let mainBoxes = new Map(); // id -> [x0, y0, x1, y1] of its main piece at zoom 1; made when first needed

  const zoom = d3.zoom()
    .scaleExtent([1, settings.maxZoom])
    .clickDistance(settings.clickSlopPx)
    .on('zoom', (event) => {
      transform = event.transform;
      moveLand();
      if (event.sourceEvent?.type === 'wheel') setMoving(true);
      drawDots();
      drawPoints();
      drawPin();
      placeRipples();
      for (const fn of zoomListeners) fn(transform);
    })
    .on('end', () => {
      paintLand();
      setMoving(false);
      for (const fn of endListeners) fn(transform);
    });
  let zoomable = false;

  // ----- the land's picture -----

  let painted = null;   // the transform the land was last painted at (null: its shapes changed since)
  let margin = [0, 0];  // how far past the window it is painted, in pixels

  function paintLand() {
    if (painted === transform) return;
    painted = transform;
    zoomLayer.attr('transform', transform);
    land.style('transform', null);
  }

  // Show the land at the current transform by moving the picture there is, or
  // by painting it if that one is stretched too far or doesn't reach.
  function moveLand() {
    if (!painted) return paintLand();
    const s = transform.k / painted.k;
    const x = transform.x - s * painted.x, y = transform.y - s * painted.y;
    const [least, most] = settings.stretch ?? MAP_SETTINGS.stretch;
    const [mx, my] = margin;
    const reaches = x - s * mx <= 0 && y - s * my <= 0 && x + s * (width + mx) >= width && y + s * (height + my) >= height;
    if (s < least || s > most || !reaches) return paintLand();
    land.style('transform', `translate(${x}px, ${y}px) scale(${s})`);
  }

  // The land's svg is as big as the window plus its margin, and its
  // coordinates are the window's, so everything above works in screen pixels.
  function sizeLand() {
    const part = zoomable ? settings.overscan ?? MAP_SETTINGS.overscan : 0;
    margin = [Math.round(width * part), Math.round(height * part)];
    const [mx, my] = margin, w = width + 2 * mx, h = height + 2 * my;
    land.attr('width', w).attr('height', h).attr('viewBox', `${-mx} ${-my} ${w} ${h}`)
      .style('left', -mx + 'px').style('top', -my + 'px')
      .style('transform-origin', `${mx}px ${my}px`)
      .style('will-change', zoomable ? 'transform' : null);
  }

  // While the wheel or trackpad zooms, countries slide under a still pointer:
  // the land ignores it, or each one it passes would light up
  // and have the land painted again. A drag carries the land with the
  // pointer, so it needs nothing.
  let moving = false;
  function setMoving(on) {
    if (moving === on) return;
    moving = on;
    land.style('pointer-events', on ? 'none' : null);
  }

  root.on('click', (event) => {
    let target = event.target;
    if (target === root.node()) {   // clicked while the land ignored the pointer: see what is there
      setMoving(false);
      target = document.elementFromPoint(event.clientX, event.clientY);
    }
    const id = idOf(target);
    const xy = d3.pointer(event, root.node());
    for (const fn of listeners) fn(id, event, xy);
  });

  // The place a clicked element stands for, or null (the sea, or a backdrop place).
  function idOf(target) {
    const id = target?.closest?.('[data-id]')?.getAttribute('data-id') ?? null;
    return isBackdrop(id) ? null : id;
  }
  function isBackdrop(id) { return Boolean(id && placeById.get(id)?.backdrop); }

  // ----- views -----

  function measure() {
    const r = container.getBoundingClientRect();
    width = Math.max(1, Math.round(r.width));
    height = Math.max(1, Math.round(r.height));
    svg.attr('width', width).attr('height', height).attr('viewBox', `0 0 ${width} ${height}`);
    sizeLand();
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
    if (view.fit) fitToPlaces(view.fit);
    if (view.nudge) nudgeView(view.nudge);
    const path = d3.geoPath(projection);
    sphere.attr('d', path({ type: 'Sphere' }));
    graticule.attr('d', path(d3.geoGraticule10()));
    areaPaths.attr('d', path);
    lakePaths.attr('d', path);
    base = new Map();
    outlines = new Map();
    mainBoxes = new Map();
    for (const f of features) {
      const p = placeById.get(f.id);
      const xy = projection(p.anchor) || [NaN, NaN];
      base.set(f.id, { x: xy[0], y: xy[1], size: Math.sqrt(Math.abs(path.area(f))) });
    }
    zoom.extent([[0, 0], [width, height]]).translateExtent([[0, 0], [width, height]]);
    painted = null;                             // new shapes: the picture there is won't do
    root.call(zoom.transform, d3.zoomIdentity); // also redraws the dots
  }

  // Opt-in (the sketch pages use it; the game doesn't yet): instead of fitting
  // the whole box, fit the main part of each listed place (its biggest
  // piece, so Alaska or French Guiana don't count), cut to the box, into
  // the screen minus `pad` ({ top, right, bottom, left } in pixels). Big
  // countries and open sea may run off the edges.
  function fitToPlaces({ ids, pad: p = {} }) {
    const path = d3.geoPath(projection);
    const [[bx0, by0], [bx1, by1]] = path.bounds(boxOutline(view.view, view.center || 0));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of ids) {
      const f = featureById.get(id);
      if (!f) continue;
      const [[a, b], [c, d]] = path.bounds(mainPart(f, d3));
      x0 = Math.min(x0, Math.max(a, bx0)); y0 = Math.min(y0, Math.max(b, by0));
      x1 = Math.max(x1, Math.min(c, bx1)); y1 = Math.max(y1, Math.min(d, by1));
    }
    if (!(x1 > x0 && y1 > y0)) return;
    const L = p.left ?? 16, T = p.top ?? 16, R = p.right ?? 16, B = p.bottom ?? 16;
    const k = Math.min((width - L - R) / (x1 - x0), (height - T - B) / (y1 - y0));
    const [tx, ty] = projection.translate();
    const cx = (L + width - R) / 2, cy = (T + height - B) / 2;
    projection.scale(projection.scale() * k)
      .translate([cx - k * ((x0 + x1) / 2 - tx), cy - k * ((y0 + y1) / 2 - ty)]);
  }

  // Opt-in (sketch pages): after the fit, zoom by k about the screen's
  // middle and move by dx, dy (fractions of the width and height).
  function nudgeView({ k = 1, dx = 0, dy = 0 }) {
    const [tx, ty] = projection.translate();
    const cx = width / 2, cy = height / 2;
    projection.scale(projection.scale() * k)
      .translate([cx + k * (tx - cx) + dx * width, cy + k * (ty - cy) + dy * height]);
  }

  function setView(next) {
    view = next;
    render();
  }

  function setZoomable(on) {
    zoomable = on;
    if (width) sizeLand();
    if (on) {
      root.call(zoom);
      // d3 lets a wheel go when the map can zoom no further, and a browser
      // would then zoom the whole page (a pinch) instead.
      root.on('wheel.page', (event) => event.preventDefault(), { passive: false });
    } else {
      root.call(zoom.transform, d3.zoomIdentity);
      root.on('.zoom', null).on('.page', null);
    }
  }

  // Show [lon, lat] at screen point xy, zoomed by k (for a magnifier: no
  // limits applied).
  function lookAt(lonLat, xy, k) {
    const b = projection && projection(lonLat);
    if (!b) return;
    root.call(zoom.transform, d3.zoomIdentity.translate(xy[0] - k * b[0], xy[1] - k * b[1]).scale(k));
  }

  // Opt-in (sketch pages): set the zoom directly, optionally animated (ms).
  function setTransform({ x, y, k }, ms = 0) {
    const t = d3.zoomIdentity.translate(x, y).scale(k);
    if (ms) root.transition().duration(ms).call(zoom.transform, t);
    else root.call(zoom.transform, t);
  }

  function resetZoom() {
    root.call(zoom.transform, d3.zoomIdentity);
  }

  // Zoom by k with a place in the middle of the screen.
  function zoomAround(id, k) {
    const b = base.get(id);
    if (!b) return;
    const t = d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-b.x, -b.y);
    root.call(zoom.transform, zoom.constrain()(t, [[0, 0], [width, height]], zoom.translateExtent()));
  }

  // Zoom by k with [lon, lat] in the middle of the screen (kept inside the
  // map's edges, like a drag).
  function zoomAt(lonLat, k) {
    zoomAtBase(projection && projection(lonLat), k);
  }

  // The same, for a point given in pixels at zoom 1.
  function zoomAtBase(b, k) {
    if (!b) return;
    k = Math.max(1, Math.min(settings.maxZoom, k));
    const t = d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-b[0], -b[1]);
    root.call(zoom.transform, zoom.constrain()(t, [[0, 0], [width, height]], zoom.translateExtent()));
  }

  // Ground distance (km) covered by one screen pixel at [lon, lat], at zoom k.
  function kmPerPx(lonLat, k = transform.k) {
    const b = projection && projection(lonLat);
    if (!b) return null;
    const next = projection.invert([b[0] + 1, b[1]]);
    return next ? (d3.geoDistance(lonLat, next) * 6371) / k : null;
  }

  // Zoom back out if a place's anchor is off screen.
  function ensureVisible(id) {
    const b = base.get(id);
    if (!b) return;
    const [x, y] = transform.apply([b.x, b.y]);
    if (!(x >= 0 && x <= width && y >= 0 && y <= height)) resetZoom();
  }

  // The same for a spot that isn't a place (a city).
  function ensureVisibleAt(lonLat) {
    const xy = project(lonLat);
    if (xy && !(xy[0] >= 0 && xy[0] <= width && xy[1] >= 0 && xy[1] <= height)) resetZoom();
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
      applyStyle(g, id);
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

  // ----- points (capitals): dots at a [lon, lat], carrying a place's id -----

  let points = [];          // { id, lonLat }
  let pointEls = new Map(); // id -> <g>, for points on screen now
  let pointShape = settings.pointShape ?? MAP_SETTINGS.pointShape;

  // Opt-in (the capitals sketch): draw the points as another shape.
  function setPointShape(shape) {
    pointShape = shape;
    drawPoints();
  }

  // Opt-in (cities): how far a point's click area reaches, in screen
  // pixels (null: back to MAP_SETTINGS.pointHitRadius).
  let pointHitRadius = null;
  function setPointHitRadius(px) {
    pointHitRadius = px;
    drawPoints();
  }

  // How far apart points are drawn (null: MAP_SETTINGS.pointSpreadPx; 0:
  // at their true spots, as in rounds that hide the points).
  let pointSpread = null;
  function setPointSpread(px) {
    pointSpread = px;
    drawPoints();
  }

  function setPoints(list) {
    points = (list || []).map(({ id, lonLat }) => ({ id, lonLat: [lonLat[0], lonLat[1]] }));
    drawPoints();
  }

  function pointsOnScreen() {
    const out = [];
    if (!projection) return out;
    for (const { id, lonLat } of points) {
      const b = projection(lonLat);
      if (!b) continue;
      const [x, y] = transform.apply(b);
      if (x < -50 || x > width + 50 || y < -50 || y > height + 50) continue;
      out.push({ id, x, y });
    }
    return out;
  }

  function drawPoints() {
    const shown = spreadPoints(pointsOnScreen(), pointSpread ?? settings.pointSpreadPx ?? MAP_SETTINGS.pointSpreadPx);
    const cells = hitCells(shown, pointHitRadius ?? settings.pointHitRadius ?? MAP_SETTINGS.pointHitRadius, [-60, -60, width + 60, height + 60], d3);
    const next = new Map();
    shown.forEach(({ id, x, y, x0, y0 }, i) => {
      let g = pointEls.get(id);
      if (!g) {
        g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('data-id', id);
        g.innerHTML = '<path class="leader"></path><path class="hit"></path><path class="mark"></path><circle class="pip"></circle>';
        pointLayer.node().appendChild(g);
      }
      g.setAttribute('class', ['point', ...(marks.get(id) || [])].join(' '));
      applyStyle(g, id);
      g.children[0].setAttribute('d', leaderPath(x0, y0, x, y));
      g.children[2].setAttribute('d', pointMark(pointShape, x, y, settings.pointRadius ?? MAP_SETTINGS.pointRadius));
      const pip = g.children[3];
      pip.setAttribute('cx', x);
      pip.setAttribute('cy', y);
      pip.setAttribute('r', pointShape === 'ringed' ? settings.pipRadius ?? MAP_SETTINGS.pipRadius : 0);
      g.children[1].setAttribute('d', 'M' + cells[i].map((pt) => pt.join(',')).join('L') + 'Z');
      next.set(id, g);
    });
    for (const [id, g] of pointEls) if (!next.has(id)) g.remove();
    pointEls = next;
  }

  // What a click at screen point xy counts as, when points are judged by
  // distance (capitals, Hard: no dots to click): `prefer` (the one asked
  // for) if it is within bufferPx, else the nearest point within bufferPx,
  // else nothing. near: the click was off the dot itself.
  function resolvePoint(xy, { bufferPx = 0, prefer = null } = {}) {
    const r = settings.pointRadius ?? MAP_SETTINGS.pointRadius;
    const shown = pointsOnScreen().map((p) => ({ ...p, d: Math.hypot(p.x - xy[0], p.y - xy[1]) }));
    const asked = prefer && shown.find((p) => p.id === prefer);
    if (asked && asked.d <= bufferPx) return { id: prefer, near: asked.d > r };
    let best = null;
    for (const p of shown) if (p.d <= bufferPx && (!best || p.d < best.d)) best = p;
    return best ? { id: best.id, near: best.d > r } : { id: null, near: false };
  }

  // ----- the pin (typing mode, Hard) -----

  let pin = null;  // [lon, lat] or null

  function setPin(lonLat) {
    pin = lonLat ? [lonLat[0], lonLat[1]] : null;
    drawPin();
  }

  function drawPin() {
    pinLayer.selectAll('*').remove();
    const b = pin && projection && projection(pin);
    if (!b) return;
    const [x, y] = transform.apply(b);
    pinLayer.append('circle').attr('class', 'pin').attr('cx', x).attr('cy', y).attr('r', settings.pinRadius);
  }

  // A ring that grows out of [lon, lat] and fades (app.css .ripple), for
  // `ms`; it stays on its spot through a zoom.
  let ripples = [];  // { lonLat, el }
  function ripple(lonLat, cls = 'ripple', ms = 700) {
    const el = document.createElementNS(SVG_NS, 'circle');
    el.setAttribute('class', cls);
    el.setAttribute('r', settings.pinRadius + 1);
    rippleLayer.node().appendChild(el);
    const r = { lonLat, el };
    ripples.push(r);
    placeRipples();
    setTimeout(() => { el.remove(); ripples = ripples.filter((x) => x !== r); }, ms);
  }
  function placeRipples() {
    for (const { lonLat, el } of ripples) {
      const b = projection && projection(lonLat);
      if (!b) continue;
      const [x, y] = transform.apply(b);
      el.setAttribute('cx', x);
      el.setAttribute('cy', y);
    }
  }

  // ----- highlights -----

  // Inside batch(fn), the outlined places are raised once and each changed
  // place is told to onChange once, when fn is done: a round's colours
  // change every place at once (2026-11-26: 197 places one by one took
  // about 200 ms, each mark raising every outlined place again).
  let batching = 0;
  let raiseDue = false;
  const changed = new Set();
  function batch(fn) {
    batching += 1;
    try { return fn(); } finally {
      batching -= 1;
      if (!batching) {
        if (raiseDue) { raiseDue = false; raiseMarked(); }
        const ids = [...changed];
        changed.clear();
        for (const id of ids) for (const f of changeListeners) f(id);
      }
    }
  }

  function applyMarks(id) {
    const cls = [...(marks.get(id) || [])];
    const el = pathById.get(id);
    if (el) {
      const p = placeById.get(id);
      el.setAttribute('class', [placeClass(p), ...cls].join(' '));
      applyStyle(el, id);
      if (cls.some((c) => outlineClasses.includes(c))) {
        if (batching) raiseDue = true; else raiseMarked();
      }
    }
    const g = dotEls.get(id);
    if (g) { g.setAttribute('class', ['dot', ...cls].join(' ')); applyStyle(g, id); }
    const pt = pointEls.get(id);
    if (pt) { pt.setAttribute('class', ['point', ...cls].join(' ')); applyStyle(pt, id); }
    if (batching) changed.add(id);
    else for (const fn of changeListeners) fn(id);
  }

  // Per-place CSS custom properties (a dot's circle inherits them from its
  // group), so a stylesheet can colour by a value: --t: 0.4 with
  // fill: color-mix(…). No questions or stats words here.
  function applyStyle(el, id) {
    el.removeAttribute('style');
    for (const [k, v] of Object.entries(styles.get(id) || {})) el.style.setProperty(k, v);
  }

  function setStyle(id, prop, value) {
    const st = styles.get(id) || {};
    if (value === null || value === undefined) delete st[prop]; else st[prop] = String(value);
    styles.set(id, st);
    applyMarks(id);
  }

  // All of a place's properties at once (another map's, when copying it).
  function setStyles(id, props) {
    styles.set(id, Object.fromEntries(Object.entries(props).map(([k, v]) => [k, String(v)])));
    applyMarks(id);
  }

  function clearStyles() {
    const ids = [...styles.keys()];
    styles.clear();
    batch(() => ids.forEach(applyMarks));
  }

  // A GeoJSON shape (e.g. a great-circle line) as an SVG path at zoom 1, cut
  // where it runs off the map's edge. Draw it under map.transform.
  function pathOf(geo) {
    return projection ? d3.geoPath(projection)(geo) : null;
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

  // Exactly these classes (another map's, when copying it).
  function setMarks(id, classes) {
    marks.set(id, new Set(classes));
    applyMarks(id);
  }

  function clearMarks() {
    for (const t of flashTimers.values()) clearTimeout(t);
    flashTimers.clear();
    const ids = [...marks.keys()];
    marks.clear();
    batch(() => ids.forEach(applyMarks));
  }

  // A class for ms milliseconds. Flashing the same place again restarts the
  // time, rather than the first flash's end cutting the second one short.
  function flash(id, cls, ms) {
    const key = id + ' ' + cls;
    clearTimeout(flashTimers.get(key));
    mark(id, cls);
    flashTimers.set(key, setTimeout(() => { flashTimers.delete(key); unmark(id, cls); }, ms));
  }

  // ----- clicks with a buffer -----

  // A place's projected outline at zoom 1: its rings as lists of [x, y],
  // and the box around them.
  function outlineOf(id) {
    if (outlines.has(id)) return outlines.get(id);
    const f = featureById.get(id);
    if (!f || !projection) return null;
    const rings = [];
    let ring = null;
    d3.geoPath(projection, {
      moveTo(x, y) { ring = [[x, y]]; rings.push(ring); },
      lineTo(x, y) { ring.push([x, y]); },
      closePath() {},
      arc() {},
    })(f);
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const r of rings) for (const [x, y] of r) {
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
    }
    const o = { rings, box };
    outlines.set(id, o);
    return o;
  }

  // The box around a place's main piece (mainPart) at zoom 1, in pixels.
  function boxOf(id) {
    if (mainBoxes.has(id)) return mainBoxes.get(id);
    const f = featureById.get(id);
    if (!f || !projection) return null;
    const [[x0, y0], [x1, y1]] = d3.geoPath(projection).bounds(mainPart(f, d3));
    const box = [x0, y0, x1, y1].every(Number.isFinite) ? [x0, y0, x1, y1] : null;
    mainBoxes.set(id, box);
    return box;
  }

  // How far a screen point is from a place, in screen pixels (0 inside it).
  function distanceTo(id, xy) {
    const o = outlineOf(id);
    if (!o || !o.rings.length) return Infinity;
    return distanceToRings(o.rings, transform.invert(xy)) * transform.k;
  }

  // The nearest place within maxPx of a screen point, or null.
  function nearest(xy, maxPx) {
    const [x, y] = transform.invert(xy);
    const reach = maxPx / transform.k;
    let best = null, bestD = Infinity;
    for (const f of features) {
      if (isBackdrop(f.id)) continue;
      const o = outlineOf(f.id);
      if (!o) continue;
      const [x0, y0, x1, y1] = o.box;
      if (x < x0 - reach || x > x1 + reach || y < y0 - reach || y > y1 + reach) continue;
      const d = distanceToRings(o.rings, [x, y]) * transform.k;
      if (d <= maxPx && d < bestD) { best = f.id; bestD = d; }
    }
    return best;
  }

  // What a click counts as, when clicks get a buffer of bufferPx around
  // each place (in screen pixels, so zooming in makes it tighter on the
  // ground). Buffers overlap each other and neighbouring land, so:
  //   1. `prefer` (the place being asked for) wins any overlap: a click on
  //      it, or within bufferPx of it, counts as it, even on a neighbour.
  //   2. otherwise the place under the pointer (land, or a dot's click area);
  //   3. otherwise (the sea) the nearest place within bufferPx.
  // Returns { id, near }: near is true when the click was outside the place
  // and only counted through the buffer. id null: nothing was hit.
  function resolveClick(under, xy, { bufferPx = 0, prefer = null } = {}) {
    if (!bufferPx || (prefer && under === prefer)) return { id: under, near: false };
    if (prefer) {
      const d = distanceTo(prefer, xy);
      if (d <= bufferPx) return { id: prefer, near: d > 0 };
    }
    if (under) return { id: under, near: false };
    const id = nearest(xy, bufferPx);
    return { id, near: Boolean(id) };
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

  return {
    element: land.node(),
    setView, setZoomable, resetZoom, ensureVisible, ensureVisibleAt, zoomAround, zoomAt, zoomAtBase, kmPerPx, lookAt, setTransform, setPin, ripple,
    setPoints, resolvePoint, setPointShape, setPointHitRadius, setPointSpread,
    get points() { return points.map((p) => ({ id: p.id, lonLat: p.lonLat.slice() })); },
    baseXY: (lonLat) => (projection ? projection(lonLat) : null),  // [x, y] at zoom 1
    sizeOf: (id) => base.get(id)?.size,                             // √area in px at zoom 1
    mark, unmark, setMarks, clearMarks, flash, batch, setStyle, setStyles, clearStyles, pathOf,
    marksOf: (id) => [...(marks.get(id) || [])],
    styleOf: (id) => ({ ...(styles.get(id) || {}) }),
    onChange: (fn) => changeListeners.push(fn),
    onClick: (fn) => listeners.push(fn),
    idOf, isBackdrop,
    onZoom: (fn) => zoomListeners.push(fn),
    onZoomEnd: (fn) => endListeners.push(fn),
    clickTargets, project, unproject, distanceTo, resolveClick, boxOf,
    get zoomable() { return zoomable; },
    get pin() { return pin ? pin.slice() : null; },
    get center() { return view ? view.center || 0 : 0; },  // the projection's central longitude
    get k() { return transform.k; },                         // the current zoom
    get transform() { return { x: transform.x, y: transform.y, k: transform.k }; },
    get size() { return [width, height]; },
  };
}

// A point's mark: a diamond around x, y, r from its middle to each corner.
export function diamond(x, y, r) {
  return `M${x},${y - r}L${x + r},${y}L${x},${y + r}L${x - r},${y}Z`;
}

// A point's mark in a shape (MAP_SETTINGS.pointShape): a diamond, or a
// circle a little smaller across, so the two weigh about the same.
// Points spread apart so none is closer than `gap` px to another (Tyler,
// 2026-11-27, instead of close-up panels): every pair too close is pushed
// apart along the line between them, half each, a few rounds over (a cluster
// opens out); two on one spot part in a direction fixed by their ids. Only
// points that touch move, and only as far as they must. Returns the points
// with x, y (where to draw) and x0, y0 (their true spot).
export function spreadPoints(points, gap, { rounds = 30 } = {}) {
  const out = points.map((p) => ({ ...p, x0: p.x, y0: p.y }));
  if (!(gap > 0) || out.length < 2) return out;
  const angle = (a, b) => {
    let h = 7;
    for (const c of a + '|' + b) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return ((h % 360) * Math.PI) / 180;
  };
  for (let r = 0; r < rounds; r++) {
    const grid = new Map();
    out.forEach((p, i) => {
      const k = Math.floor(p.x / gap) + ',' + Math.floor(p.y / gap);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    });
    let moved = false;
    out.forEach((p, i) => {
      const cx = Math.floor(p.x / gap), cy = Math.floor(p.y / gap);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (const j of grid.get((cx + dx) + ',' + (cy + dy)) || []) {
            if (j <= i) continue;
            const q = out[j];
            let ux = q.x - p.x, uy = q.y - p.y;
            const d = Math.hypot(ux, uy);
            if (d >= gap - 0.05) continue;
            if (d < 1e-6) { const a = angle(p.id, q.id); ux = Math.cos(a); uy = Math.sin(a); } else { ux /= d; uy /= d; }
            const push = (gap - d) / 2 + 0.05;
            p.x -= ux * push; p.y -= uy * push;
            q.x += ux * push; q.y += uy * push;
            moved = true;
          }
        }
      }
    });
    if (!moved) break;
  }
  return out;
}

// The hairline from a point's true spot to where it's drawn (empty when it
// hasn't moved, or barely).
export function leaderPath(x0, y0, x, y) {
  return Math.hypot(x - x0, y - y0) < 4 ? '' : `M${x0.toFixed(1)},${y0.toFixed(1)}L${x.toFixed(1)},${y.toFixed(1)}`;
}

export function pointMark(shape, x, y, r) {
  if (shape === 'diamond') return diamond(x, y, r);
  const c = r * 0.8;
  return `M${x - c},${y}a${c},${c} 0 1,0 ${2 * c},0a${c},${c} 0 1,0 ${-2 * c},0Z`;
}

// A place's biggest piece (by area on the globe), as a feature.
export function mainPart(f, d3 = window.d3) {
  if (f.geometry.type !== 'MultiPolygon') return f;
  let best = null, bestA = -1;
  for (const coordinates of f.geometry.coordinates) {
    const g = { type: 'Polygon', coordinates };
    const a = d3.geoArea(g);
    if (a < 2 * Math.PI && a > bestA) { best = g; bestA = a; }  // > 2π: wound the wrong way round
  }
  return best ? { type: 'Feature', id: f.id, properties: {}, geometry: best } : f;
}

// How far a point is from a shape made of rings (outer edges and holes,
// even-odd), in the same units; 0 when it's inside.
export function distanceToRings(rings, [px, py]) {
  let inside = false;
  let best = Infinity;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      const dx = xi - xj, dy = yi - yj;
      const len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, ((px - xj) * dx + (py - yj) * dy) / len2)) : 0;
      best = Math.min(best, Math.hypot(px - (xj + t * dx), py - (yj + t * dy)));
    }
  }
  return inside ? 0 : best;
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
