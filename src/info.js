// The Info page (info.html): the theme, the numbers counted from the data,
// and the projection figure. The words are in info.html.

import './storage.js';  // moves the old storage keys first
import { loadSet, placesInScope } from './sets.js';
import { loadSettings, applySettings } from './settings.js';
import { mountSide } from './side.js';

const d3 = window.d3;
applySettings(loadSettings());
mountSide('info');

// In the desktop app, web links open in the system browser, not in the app.
const invoke = window.__TAURI__?.core?.invoke;
if (invoke) {
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="http"]');
    if (!a) return;
    e.preventDefault();
    invoke('plugin:opener|open_url', { url: a.href }).catch(() => {});
  });
}

const [world, us] = await Promise.all([loadSet('world'), loadSet('us')]);
const countries = placesInScope(world, 'world');
const capitals = world.capitalTargets.filter((t) => t.askable);
const N = {
  countries: countries.length,
  capitals: capitals.length,
  several: new Set(capitals.filter((t) => t.capitalCount > 1).map((t) => t.answer)).size,
  usFlags: Object.keys(us.layers.flag?.places ?? {}).length,
  cities: world.cities.length,
  states: placesInScope(us, us.scopes[0].id).filter((p) => p.id !== 'US-DC').length,   // D.C. is named on its own
  lakes: world.lakes?.features.length ?? 0,
};
if (/Mac/.test(navigator.platform)) document.querySelector('#log-path').textContent = '~/Library/Application Support/com.atlas-cognita.game/clicks.jsonl';
for (const el of document.querySelectorAll('[data-n]')) el.textContent = N[el.dataset.n];

// The figure: Equal Earth with Tissot's circles (all the same size on the
// ground), which stay the same area on the map while their shapes stretch.
const svg = d3.select('#projection');
const projection = d3.geoEqualEarth().rotate([-10, 0]).fitExtent([[4, 4], [636, 316]], { type: 'Sphere' });
const path = d3.geoPath(projection);
svg.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
svg.append('path').attr('class', 'grat').attr('d', path(d3.geoGraticule10()));
svg.append('path').attr('class', 'land').attr('d', path({ type: 'FeatureCollection', features: world.shapes.features }));
if (world.lakes) svg.append('path').attr('class', 'lake').attr('d', path(world.lakes));
const circles = [];
for (let lat = -60; lat <= 60; lat += 30) {
  for (let lon = -170; lon <= 180; lon += 30) circles.push(d3.geoCircle().center([lon, lat]).radius(5)());
}
svg.append('path').attr('class', 'tissot').attr('d', path({ type: 'GeometryCollection', geometries: circles }));
