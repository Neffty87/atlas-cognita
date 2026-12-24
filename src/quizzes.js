// The quizzes (layers): Countries, Capitals, Flags, Cities. One object per
// quiz with the facts every page needs about it, so the game, the menu, the
// stats page and a scheduler ask the quiz instead of each testing which one
// it is. Plain data and lookups: no drawing, no rules of play (game.js has
// those: LAYER_MODES), no sentences (quiz-text.js has those).
//
//   id          the layer, as the log writes it
//   label(noun) its name on the menu and the bar (Countries' is the set's
//               own word: "States")
//   has(set)    whether a map set has it
//   onMap       its questions are asked on the map (Flags: on the flag board)
//   dots        its targets are dots of their own (cities), not places
//   several     a target may be one of its country's several answers, named
//               in any order (capitals: South Africa's three); main.js keeps
//               which was named (round.chosen)
//   targets(set, scope)  what a round over a scope asks
//   target(set, id)      a target by id
//   mapId(t)    the place on the map that shows a target: its own, or the
//               country that answers it (a capital, a flag); a city's dot
//   points(set, targets) the dots its rounds draw ({ id, lonLat }), or null
//   reader(set) its reader for typed answers (names.js)
//   name(set, t, { typed, capital })  what is clicked or typed for it: a
//               place's name, a capital's (`capital`: the one shown, for a
//               country with several), a city's ("Osaka, Japan" when typed)
//   entry(set, t, { capital })  how a list names it: { name, aside } ("Rome", "Italy")
//   also(set, t, { capital })  the other names a typed answer may use ("Ivory
//               Coast"), shown with the answer after a miss and on the end screen
//   image(set, t)  a picture of it (a flag's url), or null
//   tag         which words the bar's mode tag has, in order: label, how
//               (Click / Type), level (Easy / Normal / Hard)

import { placesInScope, capitalOf, capitalsOf, flagOf } from './sets.js';
import { createNames, createCapitalNames, createCityNames, nameKey, ALIASES } from './names.js';
import { answerId } from './questions.js';

const capitalise = (w) => w.charAt(0).toUpperCase() + w.slice(1);

// ----- shared wording helpers (no rules) -----

export const countryName = (set, id) => set.byId.get(id)?.name ?? id;

// A city with its country ("Osaka, Japan"), or its name alone when the city
// is its country (Singapore, Hong Kong; Tyler, 2026-11-25: name it once).
export function cityLabel(set, city) {
  const country = countryName(set, city.country);
  return nameKey(city.name) === nameKey(country) ? city.name : `${city.name}, ${country}`;
}

export const severalCapitals = (set, cid) => capitalsOf(set, cid).length > 1;

// "Pretoria (executive), Cape Town (legislative) and Bloemfontein (judicial)"
export function capitalsList(set, cid, roles = true) {
  const parts = capitalsOf(set, cid).map((c) => (roles && c.role ? `${c.name} (${c.role})` : c.name));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
}

// ----- the quizzes -----

const countries = {
  id: 'location',
  label: (noun) => capitalise(noun.many),
  has: () => true,
  onMap: true,
  dots: false,
  several: false,
  targets: (set, scope) => placesInScope(set, scope, 'location'),
  target: (set, id) => set.byId.get(id),
  mapId: (t) => answerId(t),
  points: () => null,
  reader: (set) => createNames(set.places),
  name: (set, t) => t.name,
  entry: (set, t) => ({ name: t.name, aside: null }),
  also: (set, t) => ALIASES[t.id] ?? [],
  image: () => null,
  tag: ['how', 'level'],
};

export const QUIZZES = {
  location: countries,
  // Capitals (2026-11-21): one target per capital (sets.capitalTargets),
  // answered by its country; every capital is a dot.
  capital: {
    ...countries,
    id: 'capital',
    label: () => 'Capitals',
    has: (set) => Boolean(set?.layers?.capital),
    several: true,
    targets: (set, scope) => placesInScope(set, scope, 'capital'),
    target: (set, id) => set.capitalById.get(id) ?? set.byId.get(id),
    points: (set, targets) => targets.map((t) => ({ id: t.id, lonLat: (t.capital ?? capitalOf(set, t.id)).at })),
    reader: (set) => createCapitalNames(set),
    name: (set, t, { capital = null } = {}) => (capital ?? t.capital ?? capitalOf(set, t.id))?.name ?? t.name,
    entry: (set, t, { capital = null } = {}) => ({ name: (capital ?? t.capital ?? capitalOf(set, t.id))?.name ?? t.name, aside: t.name }),
    // Only a country's first capital has other spellings (capital.json).
    also: (set, t, { capital = null } = {}) => {
      const first = capitalOf(set, answerId(t));
      return first && (capital ?? t.capital ?? first).name === first.name ? first.aliases ?? [] : [];
    },
    tag: ['label', 'level'],
  },
  // Flags (2026-11-22): no map; a target is its country.
  flag: {
    ...countries,
    id: 'flag',
    label: () => 'Flags',
    has: (set) => Boolean(set?.layers?.flag),
    onMap: false,
    targets: (set, scope) => placesInScope(set, scope, 'flag'),
    image: (set, t) => flagOf(set, t.id)?.url ?? null,
    tag: ['label', 'how'],
  },
  // Cities (2026-11-25): dots of their own, each in one country.
  city: {
    ...countries,
    id: 'city',
    label: () => 'Cities',
    has: (set) => Boolean(set?.layers?.city),
    dots: true,
    targets: (set, scope) => placesInScope(set, scope, 'city'),
    target: (set, id) => set.cityById.get(id),
    mapId: (t) => t.id,
    points: (set, targets) => targets.map((c) => ({ id: c.id, lonLat: c.at })),
    reader: (set) => createCityNames(set),
    name: (set, c, { typed = false } = {}) => (typed ? cityLabel(set, c) : c.name),
    entry: (set, c) => (cityLabel(set, c) === c.name ? { name: c.name, aside: null } : { name: c.name, aside: countryName(set, c.country) }),
    also: (set, c) => c.aliases ?? [],
    tag: ['label', 'how', 'level'],
  },
};

export const LAYERS = Object.keys(QUIZZES);

// A quiz by its layer id (an unknown one: Countries).
export const quizOf = (layer) => QUIZZES[layer] ?? countries;
