// Question types. Each says which layer it belongs to, how to word the
// prompt, and whether a clicked place answers it. Stage 1 has one.
// Prompt wording is a placeholder (Tyler's call).

export const QUESTIONS = {
  locate: {
    id: 'locate',
    layer: 'location',
    prompt: (place) => `Click on ${place.name}`,
    isCorrect: (place, clickedId) => clickedId === place.id,
  },
};
