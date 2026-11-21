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
//   points  click mode clicks dots (the capitals), not areas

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
    prompt: () => 'Name this country',  // in Hard too (Tyler: no "at the pin")
    isCorrect,
    typed: true,
  },
};

export const CAPITAL_QUESTIONS = {
  locate: {
    id: 'locate',
    layer: 'capital',
    prompt: (place, { answer } = {}) => `Click on ${answer}`,
    isCorrect,
    points: true,
  },
  name: {
    id: 'name',
    layer: 'capital',
    prompt: () => 'Name this capital',
    isCorrect,
    typed: true,
  },
};

export const LAYERS = ['location', 'capital'];

export function questionFor(layer, qtype) {
  return (layer === 'capital' ? CAPITAL_QUESTIONS : QUESTIONS)[qtype];
}
