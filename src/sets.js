// Loading a map set by name: data/sets/<name>/places.json and shapes.geo.json.
// Nothing here assumes the world set.

const SETS_ROOT = new URL('../data/sets/', import.meta.url);

export async function loadSet(name, root = SETS_ROOT) {
  const dir = new URL(encodeURIComponent(name) + '/', root);
  const get = async (file) => {
    const res = await fetch(new URL(file, dir));
    if (!res.ok) throw new Error(`map set "${name}": ${file} not found (${res.status})`);
    return res.json();
  };
  const [info, shapes] = await Promise.all([get('places.json'), get('shapes.geo.json')]);
  const byId = new Map(info.places.map((p) => [p.id, p]));
  return { id: info.set, name: info.name, scopes: info.scopes, places: info.places, byId, shapes };
}

export function scopeOf(set, scopeId) {
  return set.scopes.find((s) => s.id === scopeId);
}

// The askable places a scope covers (all of them when it lists no regions).
export function placesInScope(set, scopeId) {
  const scope = scopeOf(set, scopeId);
  if (!scope) throw new Error(`no scope "${scopeId}" in map set "${set.id}"`);
  return set.places.filter((p) => p.askable && (!scope.regions || scope.regions.includes(p.region)));
}
