// Loading a map set by name: data/sets/<name>/places.json and shapes.geo.json,
// lakes.geo.json if it has one (big lakes the map paints over the land),
// and pins.json if the set has one (typing mode's Hard pins, made by
// tools/build_pins.py; without it a pin goes on each place's anchor), and
// any layer files in data/sets/<name>/layers/ (LAYER_FILES: facts about the
// set's places, such as capitals; a set without one just lacks that layer).
// Nothing here assumes the world set.
//
// The sets the menu offers (SETS, 2026-11-22: World and US states). Which
// one a page shows: ?set=<id> in the address, else the one last picked on
// the menu (remembered in this browser), else the first.

import { readKey, writeKey } from './storage.js';  // (importing it moves the old storage keys first)

const SETS_ROOT = new URL('../data/sets/', import.meta.url);
// layers/<id>.json: capital (tools/build_capitals.py), flag (tools/build_flags.py; its
// images are layers/flags/<id>.svg, flagUrl), city (tools/build_cities.py: the world's
// cities, World only)
export const LAYER_FILES = ['capital', 'flag', 'city'];

// A data file that may not be there, or null. The server answers a missing
// file 404; the desktop app (Tauri) answers it with its start page, status
// 200 and labelled JSON, so only a file that reads as JSON counts.
export const fetchJson = (url) => fetch(url).then((res) => (res.ok ? res.json() : null)).catch(() => null);
// `under`: where the menu's Where tree puts a set: a region one level down
// inside another set's scope (`as` is its own scope; `label` its name there).
export const SETS = [
  { id: 'world', name: 'World' },      // tools/build_data.py
  { id: 'us', name: 'US states', label: 'United States',   // tools/build_us.py
    under: { set: 'world', scope: 'north-america', as: 'all' } },
];

export function chosenSet(search = location.search) {
  const asked = new URLSearchParams(search).get('set');
  if (asked) return asked;
  const saved = readKey('set');
  return SETS.some((s) => s.id === saved) ? saved : SETS[0].id;
}

export function rememberSet(id) {
  writeKey('set', id);
}

// What a set's places are called, in the game's wording ("Name this state").
const NOUN = { one: 'country', many: 'countries' };

export async function loadSet(name, root = SETS_ROOT) {
  const dir = new URL(encodeURIComponent(name) + '/', root);
  const get = async (file) => {
    const res = await fetch(new URL(file, dir));
    if (!res.ok) throw new Error(`map set "${name}": ${file} not found (${res.status})`);
    return res.json();
  };
  const optional = (file) => fetchJson(new URL(file, dir));
  const [info, shapes, pins, lakes, ...layerFiles] = await Promise.all([
    get('places.json'), get('shapes.geo.json'), optional('pins.json'), optional('lakes.geo.json'),
    ...LAYER_FILES.map((id) => optional(`layers/${id}.json`)),
  ]);
  const byId = new Map(info.places.map((p) => [p.id, p]));
  const layers = {};
  LAYER_FILES.forEach((id, i) => { if (layerFiles[i]) layers[id] = layerFiles[i]; });
  // Cities (2026-11-25) are things of their own, not facts about a place: a
  // city has its own id (city:<slug>) and the place it is in (country). As
  // round targets they look like places: name, anchor (its spot), region.
  const cities = (layers.city?.cities || []).map((c) => ({
    ...c, kind: 'city', anchor: c.at, region: byId.get(c.country)?.region, askable: true,
  }));
  // Capitals as round targets (2026-11-25): one per capital. A country's
  // first capital keeps the country's id; its others are "<id>~<slug>". Each
  // is answered by its country (answer) and carries its capital.
  const capitalTargets = [];
  for (const p of info.places) {
    const all = capitalList(layers.capital?.places?.[p.id]);
    all.forEach((cap, i) => capitalTargets.push({
      ...p, id: capitalTargetId(p.id, cap, i), answer: p.id, capital: cap, capitalIndex: i, capitalCount: all.length,
    }));
  }
  // regionNames: names for regions no scope has to itself (US: the Census regions).
  return { id: info.set, name: info.name, noun: { ...NOUN, ...info.noun }, regionNames: info.regions ?? {}, scopes: info.scopes,
           places: info.places, byId, shapes, pins: pins?.pins ?? null, layers,
           lakes: lakes ?? null,  // big lakes drawn over the land (tools/build_lakes.py; World only)
           cities, cityById: new Map(cities.map((c) => [c.id, c])),
           capitalTargets, capitalById: new Map(capitalTargets.map((t) => [t.id, t])),
           dir: dir.href };  // the set's folder: where a layer's own files (flag images) are
}

export function scopeOf(set, scopeId) {
  return set.scopes.find((s) => s.id === scopeId);
}

// The askable places a scope covers (all of them when it lists no regions).
// With a layer, only the places that layer has a fact for.
// Cities: the cities whose country is in the scope. Capitals: one target per
// capital (a country with several has several; sets.capitalTargets).
export function placesInScope(set, scopeId, layer = 'location') {
  const scope = scopeOf(set, scopeId);
  if (!scope) throw new Error(`no scope "${scopeId}" in map set "${set.id}"`);
  if (layer === 'city') return (set.cities || []).filter((c) => !scope.regions || scope.regions.includes(c.region));
  if (layer === 'capital') {
    return (set.capitalTargets || []).filter((t) => t.askable && (!scope.regions || scope.regions.includes(t.region)));
  }
  const facts = layer === 'location' ? null : set.layers?.[layer]?.places;
  return set.places.filter((p) => p.askable && (!scope.regions || scope.regions.includes(p.region))
    && (!facts || p.id in facts));
}

// A place's capital: { name, at: [lon, lat], also?, aliases? }, or null.
export function capitalOf(set, id) {
  return set.layers?.capital?.places?.[id] ?? null;
}

// All of a place's capitals, the first one first: [{ name, at, role }]
// (role: what it is for, when there are several; Tyler, 2026-11-25).
export function capitalsOf(set, id) {
  return capitalList(capitalOf(set, id));
}
function capitalList(c) {
  if (!c) return [];
  return [{ name: c.name, at: c.at, role: c.role ?? null },
          ...(c.also || []).map((a) => ({ name: a.name, at: a.at, role: a.role ?? null }))];
}

// The round target (and dot) id of a country's capital number i.
export function capitalTargetId(countryId, cap, i) {
  if (!i) return countryId;
  const slug = cap.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${countryId}~${slug}`;
}

// A place's flag: { url, ratio (width / height) }, or null.
export function flagOf(set, id) {
  const f = set.layers?.flag?.places?.[id];
  return f ? { url: new URL('layers/' + f.file, set.dir).href, ratio: f.ratio } : null;
}

// Where typing mode's Hard pin may go for a place: [[lon, lat, km], ...]
// (km: that spot's distance to the nearest other place, null if unknown).
// A city's pin is on the city.
export function pinSpots(set, id) {
  const city = set.cityById?.get(id);
  if (city) return [[city.at[0], city.at[1], null]];
  const spots = set.pins?.[id]?.points;
  if (spots?.length) return spots;
  const p = set.byId.get(id);
  return p ? [[p.anchor[0], p.anchor[1], null]] : [];
}

// The scope with every place in it (World; All states), whose stats list
// regions and only the worst few places.
export const isWhole = (scope) => Boolean(scope) && !scope.regions;
