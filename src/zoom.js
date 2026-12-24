// How far World typing rounds zoom in on a question (Tyler, 2026-12-23: the
// zoom felt inconsistent, and with small countries it gave the answer away).
//
// The rule: the zoom depends on WHERE on Earth the question is, never on
// WHICH country it is. Each area of the world below has one zoom, and
// between areas it blends smoothly, so Rome, San Marino and the Vatican are
// all seen from the same height, and so are Luxembourg and Belgium. (Before,
// it went by the country's size: in Hard 3x for most and 8x for specks,
// which said "this one is tiny"; in Easy and Normal neighbours differed by
// up to four times.)
//
// One exception, in Easy and Normal only, where the whole country is shown:
// one too big for the window is zoomed out until it fits (FIT). Hard shows
// a pin, so nothing about the country may change the zoom there.
//
// Plain numbers, no drawing. Tune them on sketch/zoom.html, which shows
// every country at once and copies this list out.

// Each area: a name, its middle [lon, lat], and its zoom (1 = the whole
// world in the window).
export const ZOOM_AREAS = [
  { name: 'Western Europe', at: [5, 48], k: 6 },
  { name: 'Northern Europe', at: [20, 62], k: 4.8 },
  { name: 'Balkans', at: [20, 44], k: 6.4 },
  { name: 'Iceland', at: [-20, 66], k: 3.6 },
  { name: 'Levant and Caucasus', at: [40, 37], k: 6 },
  { name: 'Gulf', at: [52, 24], k: 5.4 },
  { name: 'North Africa', at: [8, 27], k: 3.6 },
  { name: 'West Africa', at: [-6, 10], k: 5 },
  { name: 'Central Africa', at: [17, 2], k: 4 },
  { name: 'East Africa', at: [33, 0], k: 4.4 },
  { name: 'Southern Africa', at: [26, -23], k: 4 },
  { name: 'Indian Ocean', at: [58, -14], k: 3 },
  { name: 'Siberia', at: [95, 62], k: 2 },
  { name: 'Central Asia', at: [66, 42], k: 3.6 },
  { name: 'South Asia', at: [79, 20], k: 3.8 },
  { name: 'China and Mongolia', at: [104, 38], k: 2.8 },
  { name: 'Korea and Japan', at: [131, 37], k: 4.2 },
  { name: 'Southeast Asia', at: [105, 12], k: 4.2 },
  { name: 'Maritime Southeast Asia', at: [118, 0], k: 4 },
  { name: 'Australia', at: [134, -25], k: 2.2 },
  { name: 'New Zealand', at: [173, -42], k: 2.4 },
  { name: 'Melanesia', at: [163, -12], k: 3.2 },
  { name: 'Micronesia', at: [155, 8], k: 2.6 },
  { name: 'Central Pacific', at: [178, -4], k: 2.6 },
  { name: 'Canada and the US', at: [-98, 48], k: 2 },
  { name: 'Mexico', at: [-103, 24], k: 3 },
  { name: 'Central America', at: [-86, 13], k: 6.4 },
  { name: 'Caribbean', at: [-64, 16], k: 7 },
  { name: 'Northern South America', at: [-62, 2], k: 3.2 },
  { name: 'Southern South America', at: [-65, -32], k: 2.8 },
];

export const ZOOM_BLEND = 9;   // degrees: how gradually one area's zoom turns into the next's
export const ZOOM_FIT = 0.6;   // the most of the window's width or height a country shown whole may take

const RAD = Math.PI / 180;
function degreesApart([lon1, lat1], [lon2, lat2]) {
  const c = Math.sin(lat1 * RAD) * Math.sin(lat2 * RAD)
    + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.cos((lon1 - lon2) * RAD);
  return Math.acos(Math.max(-1, Math.min(1, c))) / RAD;
}

// The zoom at a spot: the areas' zooms, averaged with the near ones counting
// most. (Measured from the nearest area, so far-off spots take its zoom.)
export function zoomAtSpot(lonLat, areas = ZOOM_AREAS, blend = ZOOM_BLEND) {
  const d = areas.map((a) => degreesApart(lonLat, a.at));
  const nearest = Math.min(...d);
  let sum = 0, weights = 0;
  areas.forEach((a, i) => {
    const w = Math.exp(-(d[i] ** 2 - nearest ** 2) / (2 * blend ** 2));
    sum += w * Math.log(a.k);
    weights += w;
  });
  return Math.exp(sum / weights);
}

// The same, no closer than fits a country shown whole: share is the part of
// the window it takes at zoom 1 (the larger of width and height).
export function zoomToFit(lonLat, share, areas, blend) {
  const k = zoomAtSpot(lonLat, areas, blend);
  return share > 0 ? Math.max(1, Math.min(k, ZOOM_FIT / share)) : k;
}
