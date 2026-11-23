// Typed answers: turning what was typed into a place. Plain logic, no
// drawing. Used by typing mode (question type "name").
//
// Capitals, accents, punctuation and spaces don't matter, "&" is "and",
// "St" / "St." is "Saint", and a leading "The" is dropped, so "cote
// divoire", "St Lucia" and "Gambia" all count. Besides each place's own
// name, ALIASES lists other full names that count too (no short forms:
// "Bosnia" is not Bosnia and Herzegovina; Tyler, 2026-11-21). Names and
// aliases are Tyler's call.
//
// match(text, targetId, { forgive }) says what an answer was:
//   { kind: 'empty' }                    nothing typed
//   { kind: 'right', id, typo }          the asked place; typo: true when it
//                                        was one letter off and forgiven (Easy)
//   { kind: 'other', id }                exactly another place's name (a
//                                        mix-up when that place is in the round)
//   { kind: 'ambiguous', ids }           a name two places share ("Congo")
//   { kind: 'close' }                    one letter off the asked place, not
//                                        forgiven (Normal, Hard; or as close
//                                        to another place)
//   { kind: 'unknown' }                  no place's name
// One letter off: a letter missing, extra, wrong, or two next to each other
// swapped. It is only forgiven when no other askable place's name is as
// close ("Ira" could be Iran or Iraq, so it isn't; "Nige" is Niger, though
// the territory Niue is as close, since territories are never asked).

export const ALIASES = {
  ARE: ['UAE'],
  BIH: ['Bosnia-Herzegovina'],
  CIV: ['Ivory Coast'],
  COD: ['DRC', 'DR Congo', 'Congo-Kinshasa', 'Democratic Republic of Congo'],
  COG: ['Congo-Brazzaville', 'Republic of Congo'],
  CPV: ['Cape Verde'],
  CZE: ['Czech Republic'],
  FSM: ['Federated States of Micronesia'],
  GBR: ['UK', 'Britain', 'Great Britain'],
  MKD: ['Macedonia'],
  MMR: ['Burma'],
  PSE: ['State of Palestine'],
  SWZ: ['Swaziland'],
  TLS: ['East Timor'],
  TUR: ['Türkiye'],
  USA: ['USA', 'US', 'America', 'United States of America'],
  // US states set (2026-11-22). Placeholders, Tyler's call.
  'US-DC': ['District of Columbia', 'Washington DC', 'DC'],
  VAT: ['Vatican', 'Holy See'],
};

// Names that could be either of two places: an answer, but a wrong one.
export const AMBIGUOUS = {
  Congo: ['COD', 'COG'],
  Korea: ['KOR', 'PRK'],
};

export function nameKey(text) {
  return String(text)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bst\b\.?/g, 'saint')
    .replace(/^\s*the\b/, '')
    .replace(/[^a-z0-9]/g, '');
}

// Edit distance with swaps of neighbouring letters (optimal string alignment).
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// places: every place on the map (territories too: "Greenland" is a wrong
// answer, not an unknown one).
export function createNames(places, { aliases = ALIASES, ambiguous = AMBIGUOUS } = {}) {
  const byKey = new Map();   // key -> place id
  const keysOf = new Map();  // place id -> its keys
  const add = (id, name) => {
    const k = nameKey(name);
    if (!k) return;
    if (!byKey.has(k)) byKey.set(k, id);
    if (!keysOf.has(id)) keysOf.set(id, []);
    keysOf.get(id).push(k);
  };
  const askable = new Set(places.filter((p) => p.askable).map((p) => p.id));
  for (const p of places) add(p.id, p.name);
  for (const [id, names] of Object.entries(aliases)) if (keysOf.has(id)) names.forEach((n) => add(id, n));
  const shared = new Map(Object.entries(ambiguous).map(([n, ids]) => [nameKey(n), ids]));

  const closeTo = (k, id) => (keysOf.get(id) || []).some((own) => editDistance(k, own) <= 1);

  function match(text, targetId, { forgive = false } = {}) {
    const k = nameKey(text);
    if (!k) return { kind: 'empty' };
    const exact = byKey.get(k);
    if (exact === targetId) return { kind: 'right', id: targetId, typo: false };
    if (exact) return { kind: 'other', id: exact };
    if (shared.has(k)) return { kind: 'ambiguous', ids: shared.get(k) };
    if (closeTo(k, targetId)) {
      if (!forgive) return { kind: 'close' };
      const rival = [...askable].some((id) => id !== targetId && closeTo(k, id));
      return rival ? { kind: 'close' } : { kind: 'right', id: targetId, typo: true };
    }
    return { kind: 'unknown' };
  }

  return { match, keysOf: (id) => (keysOf.get(id) || []).slice() };
}

// Typed capitals (capitals rounds, 2026-11-21): the same rules, over the
// capitals layer. Each country's capital is its name; its other spellings
// (`aliases`) and other capitals (`also`: Cape Town for South Africa) count
// too. "other" is then another country's capital. Names with "City" need
// it ("Kuwait" is the country, not Kuwait City; Tyler).
export function createCapitalNames(set) {
  const caps = set.layers?.capital?.places || {};
  const places = Object.entries(caps).map(([id, c]) => ({ id, name: c.name, askable: true }));
  const aliases = Object.fromEntries(Object.entries(caps).map(([id, c]) =>
    [id, [...(c.aliases || []), ...(c.also || []).map((a) => a.name)]]));
  return createNames(places, { aliases, ambiguous: {} });
}
