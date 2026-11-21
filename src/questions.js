// Question types. Each says which layer it belongs to, how to word the
// prompt, and whether an answer (a place id) answers it. The id is the log's
// qtype. Prompt wording is a placeholder (Tyler's call).
//   locate  click the named place on the map
//   name    the place is shown (filled, or a pin in Hard); type its name
//           (typing mode, 2026-11-21; src/names.js reads what was typed)

export const QUESTIONS = {
  locate: {
    id: 'locate',
    layer: 'location',
    prompt: (place) => `Click on ${place.name}`,
    isCorrect: (place, clickedId) => clickedId === place.id,
  },
  name: {
    id: 'name',
    layer: 'location',
    prompt: (place, { pin = false } = {}) => (pin ? 'Name the country at the pin' : 'Name this country'),
    isCorrect: (place, clickedId) => clickedId === place.id,
    typed: true,
  },
};
