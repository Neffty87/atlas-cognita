// Degrees along the map's edges: latitude down the left, longitude along
// the bottom, one for each 10° line the map draws. Redrawn whenever the map
// moves (zoom, drag, resize, a new view), through map.onZoom.
//
// The projection (Equal Earth, turned only east–west) keeps parallels as
// straight horizontal lines, so a latitude's height is the same all the way
// across; meridians curve, so each is followed down to where it meets the
// bottom edge, or, if it ends above the edge, to its southern end.

const STEP = 10;
const MIN_GAP = { lat: 22, lon: 44 };  // closest two labels may be, in pixels
const NS = 'http://www.w3.org/2000/svg';

const r1 = (v) => Math.round(v * 10) / 10;
export const latText = (lat, digits = 0) =>
  (lat === 0 && digits === 0 ? '0°' : `${Math.abs(lat).toFixed(digits)}°${lat >= 0 ? 'N' : 'S'}`);
export const lonText = (lon, digits = 0) =>
  (lon === 0 && digits === 0 ? '0°' : `${Math.abs(lon).toFixed(digits)}°${lon >= 0 ? 'E' : 'W'}`);

// Where a line of points first crosses y = value, or null.
function crossingY(pts, value) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (!a || !b) continue;
    const da = a[1] - value, db = b[1] - value;
    if (da === 0 || da * db < 0) {
      const t = da / (da - db);
      return [a[0] + t * (b[0] - a[0]), value];
    }
  }
  return null;
}

// The ticks for a map of size w × h. `top` keeps latitudes clear of
// whatever sits in the top-left corner (the question).
// leftGaps: [y0, y1] spans of the left edge covered by something (island
// panels); no latitude label there.
export function edgeTicks(map, w, h, { top = 0, step = STEP, leftGaps = [] } = {}) {
  const center = map.center;
  const lat = [], lon = [];
  if (!map.project([center, 0])) return { lat, lon };

  for (let la = -90 + step; la < 90; la += step) {
    const left = map.project([center - 179.99, la]);
    const right = map.project([center + 179.99, la]);
    const y = left[1];
    if (right[0] < 0 || left[0] > w) continue;      // this stretch of the parallel is off screen
    if (y < top || y > h - 24) continue;
    if (leftGaps.some(([y0, y1]) => y >= y0 - 8 && y <= y1 + 8)) continue;
    lat.push({ value: la, y: r1(y), text: latText(la) });
  }

  for (let lo = -180; lo < 180; lo += step) {
    const off = ((lo - center) % 360 + 540) % 360 - 180;   // -180..180 from the centre line
    if (Math.abs(off) > 179.5) continue;                   // the back edge of the globe
    const pts = [];
    for (let la = -90; la <= 90; la++) pts.push(map.project([lo, la]));
    let p = crossingY(pts, h);
    if (!p) {
      const end = pts[0];                                  // the southern end
      if (end && end[1] > 0 && end[1] < h) p = [end[0], h];
    }
    if (!p || p[0] < 50 || p[0] > w - 24) continue;
    lon.push({ value: lo, x: r1(p[0]), text: lonText(lo) });
  }
  lon.sort((a, b) => a.x - b.x);  // left to right, wherever the map is centred
  return { lat: thin(lat, 'y', MIN_GAP.lat, step), lon: thin(lon, 'x', MIN_GAP.lon, step) };
}

// Zoomed out, 10° labels would overlap: keep every 20°, 30°, … instead,
// the smallest step at which neighbours are far enough apart.
function thin(ticks, axis, gap, step) {
  for (const m of [1, 2, 3, 6, 9, 18]) {
    const kept = ticks.filter((t) => t.value % (step * m) === 0);
    const sorted = kept.map((t) => t[axis]).sort((a, b) => a - b);
    if (sorted.every((v, i) => i === 0 || v - sorted[i - 1] >= gap)) return kept;
  }
  return [];
}

// Draw them into an <svg> laid over the map.
export function drawTicks(svg, map, opts = {}) {
  const w = svg.clientWidth || svg.parentNode.clientWidth;
  const h = svg.clientHeight || svg.parentNode.clientHeight;
  const { lat, lon } = edgeTicks(map, w, h, opts);
  const latG = document.createElementNS(NS, 'g');
  latG.setAttribute('class', 'lat');
  latG.innerHTML = lat.map((t) =>
    `<line x1="0" y1="${t.y}" x2="5" y2="${t.y}"/><text x="9" y="${r1(t.y + 3.5)}">${t.text}</text>`).join('');
  const lonG = document.createElementNS(NS, 'g');
  lonG.setAttribute('class', 'lon');
  lonG.innerHTML = lon.map((t) =>
    `<line x1="${t.x}" y1="${h - 5}" x2="${t.x}" y2="${h}"/><text x="${t.x}" y="${h - 9}" text-anchor="middle">${t.text}</text>`).join('');
  svg.replaceChildren(latG, lonG);
  return { lat, lon };
}
