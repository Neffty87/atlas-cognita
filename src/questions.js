// Question types. Each says which layer it belongs to, how to word the
// prompt, and whether an answer (a place id) answers it. The id is the log's
// qtype, the layer its layer. Prompt wording is a placeholder (Tyler's call).
//   locate  click the named place on the map
//   name    the place is shown (filled, or a pin in Hard); type its name
//           (typing mode, 2026-11-21; src/names.js reads what was typed)
//
// Layers (2026-11-21): "location" asks about the countries themselves;
// "capital" about their capitals (data/sets/<set>/layers/capital.json).
// A capital question is still about its country: the target, and the id a
// click or typed answer gives, is the country's id. `answer` is what the
// player clicks or types for a place: its name, or its capital's name.
// Capitals' modes are a ladder (game.js, LAYER_MODES): Easy clicks the
// country of a named capital ("locate"), Normal and Hard type the capital
// of a shown country ("name"), and Hard then places it.
//
// Flags (layer "flag", 2026-11-22; Tyler: Seterra's two flag modes, no map):
//   locate  a country is named; click its flag in a grid of the region's flags
//   name    a flag is shown; type its country (src/names.js, as typing mode)
// The target and the answer are still the country's id; the layer tells a
// reader these lines apart from the countries' own.

// A target's answer is its own id, or for a capital its country's (answer).
export const answerId = (place) => place.answer ?? place.id;
const isCorrect = (place, clickedId) => clickedId === answerId(place);

export const QUESTIONS = {
  locate: {
    id: 'locate',
    layer: 'location',
    prompt: (place, { answer = place.name } = {}) => `Click on ${answer}`,
    isCorrect,
  },
  name: {
    id: 'name',
    layer: 'location',
    prompt: (place, { noun = 'country' } = {}) => `Name this ${noun}`,  // in Hard too (Tyler: no "at the pin")
    isCorrect,
    typed: true,
  },
};

export const CAPITAL_QUESTIONS = {
  locate: {
    id: 'locate',
    layer: 'capital',
    prompt: (place, { answer, noun = 'country' } = {}) => `${answer}: click its ${noun}`,
    isCorrect,
  },
  name: {
    id: 'name',
    layer: 'capital',
    prompt: () => 'Name this capital',
    isCorrect,
    typed: true,
  },
};

export const FLAG_QUESTIONS = {
  locate: {
    id: 'locate',
    layer: 'flag',
    prompt: (place, { answer = place.name } = {}) => `Click the flag of ${answer}`,
    isCorrect,
  },
  name: {
    id: 'name',
    layer: 'flag',
    prompt: (place, { noun = 'country' } = {}) => `Name this flag's ${noun}`,
    isCorrect,
    typed: true,
  },
};

// Cities (layer "city", 2026-11-25): the targets are cities (sets.js), each
// in one country, so questions only go city -> country, never the other way.
//   locate  a city is named; click its dot (Hard: its spot on plain land)
//   name    a city's dot is shown (Hard: a pin); type the city and its
//           country in one box (src/names.js, createCityNames)
export const CITY_QUESTIONS = {
  locate: {
    id: 'locate',
    layer: 'city',
    prompt: (city, { answer = city.name } = {}) => `Click on ${answer}`,
    isCorrect,
  },
  name: {
    id: 'name',
    layer: 'city',
    prompt: () => 'Name this city and its country',
    isCorrect,
    typed: true,
  },
};

export const LAYERS = ['location', 'capital', 'flag', 'city'];
export const QTYPE_LABEL = { locate: 'Click', name: 'Type' };
// A layer's name on the menu and the bar: the countries' is the set's own
// word for its places ("Countries", "States").
const LAYER_LABEL = { capital: 'Capitals', flag: 'Flags', city: 'Cities' };
export const layerLabel = (layer, noun) => LAYER_LABEL[layer]
  ?? noun.many.charAt(0).toUpperCase() + noun.many.slice(1);
const BY_LAYER = { capital: CAPITAL_QUESTIONS, flag: FLAG_QUESTIONS, city: CITY_QUESTIONS };

export function questionFor(layer, qtype) {
  return (BY_LAYER[layer] || QUESTIONS)[qtype];
}
