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

const isCorrect = (place, clickedId) => clickedId === place.id;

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

export const LAYERS = ['location', 'capital', 'flag'];

export function questionFor(layer, qtype) {
  return (layer === 'capital' ? CAPITAL_QUESTIONS : layer === 'flag' ? FLAG_QUESTIONS : QUESTIONS)[qtype];
}
