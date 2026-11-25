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

// Typed cities (Cities, Type; Tyler, 2026-11-25): the city and its country
// in one box, either order, a comma or not ("Osaka, Japan", "Japan Osaka").
// The box is split at each word boundary, and each part is read by the
// rules above: the city over the cities (their `aliases` count too), the
// country over the set's places (ALIASES, and each country's ISO alpha-3
// code: JPN; not alpha-2, which few know). A city's `also` countries count
// as well (Hong Kong, China). A city that is its country (Singapore, Hong
// Kong) may stand alone. Easy forgives one letter in each part. The best
// reading wins:
//   { kind: 'right', id, typo }         the asked city in its country
//   { kind: 'other', id }               another city (a mix-up when in the round)
//   { kind: 'wrong-country', country }  the asked city in another country
//                                       (country: its id, or null when the
//                                       text names none; ambiguous: "Korea")
//   { kind: 'no-country' }              the asked city, no country typed
//   { kind: 'no-city' }                 only a country typed
//   { kind: 'close', part }             one letter off, not forgiven; part: 'city' or 'country'
//   { kind: 'unknown' } / { kind: 'empty' }  as above
// main.js counts 'no-country' and 'no-city' as no answer: it says what's missing.
export function createCityNames(set) {
  const cities = set.cities || [];
  const aliases = { ...ALIASES };
  for (const p of set.places) if (/^[A-Z]{3}$/.test(p.id)) aliases[p.id] = [...(aliases[p.id] || []), p.id];
  const countries = createNames(set.places, { aliases });
  const cityNames = createNames(cities.map((c) => ({ id: c.id, name: c.name, askable: true })),
    { aliases: Object.fromEntries(cities.map((c) => [c.id, c.aliases || []])), ambiguous: {} });
  const words = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(Boolean);

  function match(text, targetId, { forgive = false } = {}) {
    const w = words(text);
    if (!w.length) return { kind: 'empty' };
    const target = set.cityById.get(targetId);
    const own = [target.country, ...(target.also || [])];
    let best = null;
    const consider = (rank, result) => { if (!best || rank < best.rank) best = { rank, result }; };
    for (let i = 1; i <= w.length; i++) {
      for (const cityFirst of i === w.length ? [true] : [true, false]) {
        const cityPart = (cityFirst ? w.slice(0, i) : w.slice(w.length - i)).join(' ');
        const countryPart = (cityFirst ? w.slice(i) : w.slice(0, w.length - i)).join(' ');
        const c = cityNames.match(cityPart, targetId, { forgive });
        if (c.kind === 'other') { consider(2, { kind: 'other', id: c.id }); continue; }
        if (c.kind === 'close') { consider(6, { kind: 'close', part: 'city' }); continue; }
        if (c.kind !== 'right') continue;
        if (!countryPart) {
          const alone = own.some((id) => countries.keysOf(id).includes(nameKey(target.name)));
          if (alone) consider(c.typo ? 1 : 0, { kind: 'right', id: targetId, typo: c.typo });
          else consider(4, { kind: 'no-country' });
          continue;
        }
        const reads = own.map((id) => countries.match(countryPart, id, { forgive }));
        const k = reads.find((m) => m.kind === 'right') || reads[0];
        if (k.kind === 'right') consider(c.typo || k.typo ? 1 : 0, { kind: 'right', id: targetId, typo: c.typo || k.typo });
        else if (k.kind === 'other') consider(3, { kind: 'wrong-country', country: k.id });
        else if (k.kind === 'ambiguous') consider(3, { kind: 'wrong-country', country: null, ambiguous: true });
        else if (k.kind === 'close') consider(5, { kind: 'close', part: 'country' });
        else consider(5, { kind: 'wrong-country', country: null });
      }
    }
    if (best) return best.result;
    const only = countries.match(w.join(' '), target.country);
    return only.kind === 'right' || only.kind === 'other' ? { kind: 'no-city' } : { kind: 'unknown' };
  }

  return { match, countries };
}

// Typed capitals (capitals rounds, 2026-11-21): the same rules, over the
// capitals layer. Each of a country's capitals is a name of its own (its
// first one with its other spellings, `aliases`; the others, `also`: Cape
// Town for South Africa). Names with "City" need it ("Kuwait" is the
// country, not Kuwait City; Tyler).
// match(text, countryId, { forgive, allowed }): allowed lists which of the
// country's capitals (by number) count now (several capitals, typed one at
// a time: the ones not named yet). Besides the kinds above:
//   { kind: 'right', id, capital, typo }  capital: which one (its number)
//   { kind: 'done', id, capital }         one of this country's, already named
//   { kind: 'other', id, capital }        another country's capital
export function createCapitalNames(set) {
  const caps = set.layers?.capital?.places || {};
  const records = [];
  const aliases = {};
  for (const [cid, c] of Object.entries(caps)) {
    [c, ...(c.also || [])].forEach((a, i) => {
      records.push({ id: `${cid}#${i}`, name: a.name, askable: true });
      aliases[`${cid}#${i}`] = i === 0 ? c.aliases || [] : [];
    });
  }
  const inner = createNames(records, { aliases, ambiguous: {} });
  const count = (cid) => 1 + (caps[cid]?.also?.length || 0);

  function match(text, targetId, { forgive = false, allowed = null } = {}) {
    const ok = allowed ?? [...Array(count(targetId)).keys()];
    let close = false, other = null;
    for (const i of ok) {
      const r = inner.match(text, `${targetId}#${i}`, { forgive });
      if (r.kind === 'empty') return r;
      if (r.kind === 'right') return { kind: 'right', id: targetId, capital: i, typo: r.typo };
      if (r.kind === 'close') close = true;
      if (r.kind === 'other') other = r.id;
    }
    if (!ok.length && nameKey(text)) other = inner.match(text, null).id ?? null;
    if (other) {
      const [cid, i] = other.split('#');
      return { kind: cid === targetId ? 'done' : 'other', id: cid, capital: Number(i) };
    }
    return close ? { kind: 'close' } : { kind: 'unknown' };
  }
  return { match };
}
