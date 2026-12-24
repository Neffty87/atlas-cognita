// Every sentence a round says, per quiz (src/quizzes.js), in one place:
// the feedback after a click or a typed answer, the line that shows the
// answer, and the menu's description of a round. Wording is Tyler's call
// (placeholders are listed in docs/decisions.md). Plain strings: main.js
// and the menu put them on screen.
//
// Each quiz's text has, besides the shared lines (TEXT):
//   task(noun, qtype, mode)     the menu's (i): what a round gives and asks
//   thumb(c, b)    the menu thumbnail's question ({ n, typed, rules, name: the
//                  sample's }; b(text) makes a part bold)
//   tags(rules, typed)  the round's rules as the menu's tags (ruleTags)
//   boxHint        the thumbnail's typing box
//   rightClick(c)  after a right click ({ set, target, typed, km })
//   wrongClick(c)  after a click on another target ({ set, id, clicked })
//   rightTyped(c)  after a right typed answer ({ set, target, m, text, answer })
//   wrongTyped(c)  after a wrong one ({ set, target, m, id, another,
//                  countryNamed(): what the text names among the countries })
//   shown(c)       the line that shows the answer in a click round, once the
//                  tries are used up ({ set, target, said, capital }):
//                  [text, kind]
// (Typing rounds and the place step all say the same: TEXT.goOn, TEXT.here.)

import { capitalsOf, capitalOf } from './sets.js';
import { cityLabel, capitalsList, severalCapitals } from './quizzes.js';
import { answerId } from './questions.js';

const COUNT_WORDS = ['', 'one', 'two', 'three', 'four'];
export const countWord = (n) => COUNT_WORDS[n] ?? String(n);

// Lines every quiz shares.
export const TEXT = {
  goOn: (said, answer) => `${said} Type ${answer} to go on.`.trim(),
  here: (said, answer) => `${said} ${answer} is here: click it to go on.`.trim(),
  // A click on nothing that counts (capitals Hard placing, Cities Click Hard).
  // Cities Hard says how far only with the last miss (before it, it would
  // say where the city is; Tyler).
  tooFar: (km, last) => (km !== null && last ? `Too far: ${Math.round(km)} km away.` : 'Too far.'),
  triesLeft: (left) => (left === 1 ? 'One more try.' : `${left} more tries.`),
  already: (name) => `${name} is already answered.`,
  youTyped: (text) => `You typed ${text}.`,
  tookBack: (what) => `Took back ${what}.`,
  goOnTyped: (answer) => `Type ${answer} to go on.`,
  // The end screen's headings over the misses.
  endMissed: 'Missed',
  endTry: (n) => (n === 2 ? '2nd try' : '3rd try'),
  endMixed: 'Right, but mixed up',
  // The other names that count (Tyler, 2026-12-23), beside the shown answer
  // and in the end screen's list: "or Ivory Coast".
  also: (names) => names.slice(0, 2).map((n) => `or ${n}`).join(' '),   // two at most: the Congo has five
};

// Where a country is, for the line that shows it: its subregion, else the
// region's scope ("the Caribbean", "Western Africa").
function whereIs(set, place) {
  const sub = place.subregion;
  if (sub) return sub === 'Caribbean' ? 'the Caribbean' : sub;
  return set.scopes.find((sc) => sc.regions?.length === 1 && sc.regions[0] === place.region)?.name || 'the blue';
}

// The rules as tags, always in this order and these words, read from the
// game's own rules: tries · borders · what's marked · spelling · how near
// counts · colours (Easy keeps every answer; Hard on plain land shows the
// latest, then fades it; the rest show only the latest). Each quiz says
// which of them it has.
function ruleTags(rules, typed, { borders = true, marked = null, near = false, colours = undefined } = {}) {
  const tags = [`${rules.maxAttempts} tries`];
  if (borders) tags.push(rules.borders ? 'Borders' : 'No borders');
  if (marked) tags.push(marked);
  if (typed) tags.push(rules.forgiveTypo ? 'One typo OK' : 'Exact spelling');
  if (near) tags.push('Near misses OK');
  if (rules.place || (rules.placeKm && !typed)) tags.push(`Within ${rules.placeKm} km`);
  const c = colours !== undefined ? colours
    : rules.lockAnswered ? 'Answers stay' : rules.fadeLatest ? 'Last answer fades' : 'Last answer stays';
  if (c) tags.push(c);
  return tags;
}

const countries = {
  boxHint: 'Name, then Enter',
  thumb: ({ n, typed, name }, b) => (typed ? `Name this ${n.one}` : `Click on ${b(name)}`),
  tags: (rules, typed) => ruleTags(rules, typed, {
    marked: typed && rules.pin ? 'Random pin' : null, near: Boolean(rules.bufferPx) && !typed,
  }),
  task: (n, qtype, mode) => (qtype === 'locate' ? `A ${n.one} is named. Click it on the map.`
    : mode === 'hard' ? `A pin is shown on plain land. Type the ${n.one} it's in.`
    : `A ${n.one} is shown in blue. Type its name.`),
  rightClick: () => '',
  wrongClick: ({ clicked }) => `That's ${clicked.name}.`,
  rightTyped: ({ m, answer }) => (m.typo ? `Right: it's spelled ${answer}.` : ''),
  // In a typing round "That's Iran." points at a place that may be off
  // screen; the red flash is enough to find it, so the line says what's
  // still true and the tries left (Tyler, 2026-11-23; all three modes).
  wrongTyped: ({ set, m, id, another }) => (m.kind === 'other' ? `Not ${set.byId.get(id).name}. ${another}`
    : m.kind === 'ambiguous' ? 'Which one?'
    : m.kind === 'close' ? 'Close: check the spelling.'
    : `Not a ${set.noun.one} name.`),
  shown: ({ set, target, said }) => [`${said} ${target.name} is in ${whereIs(set, target)}.`.trim(), 'reveal'],
};

export const QUIZ_TEXT = {
  location: countries,

  capital: {
    ...countries,
    thumb: ({ n, typed, rules, name }, b) => (typed ? (rules.place ? 'Name the capital, then place it' : 'Name this capital')
      : `${b(name)}: click its ${n.one}`),
    tags: (rules, typed) => ruleTags(rules, typed, { marked: rules.points ? 'Capitals shown' : 'No capitals' }),
    task: (n, qtype, mode) => (qtype === 'locate' ? `A capital is named. Click its ${n.one}.`
      : mode === 'hard' ? `A ${n.one} is shown. Type its capital, then click where it is.`
      : `A ${n.one} is shown. Type its capital.`),
    // Capitals Easy, a country with several: which one this is.
    rightClick: ({ set, target, typed }) => {
      const cap = !typed && target.capital;
      const cid = answerId(target);
      return cap && severalCapitals(set, cid)
        ? `Right: ${cap.name} is ${target.name}'s ${cap.role} capital; all ${countWord(capitalsOf(set, cid).length)}: ${capitalsList(set, cid)}.`
        : '';
    },
    wrongClick: ({ set, id, clicked }) => (severalCapitals(set, id)
      ? `That's ${clicked.name}: capitals ${capitalsList(set, id, false)}.`
      : `That's ${clicked.name}, capital ${capitalOf(set, id)?.name}.`),
    // A forgiven typo says what was typed too (Tyler, 2026-11-25). A country
    // with several capitals: which one it was.
    rightTyped: ({ set, target, m, text, answer }) => {
      const tid = answerId(target);
      const cap = severalCapitals(set, tid) ? capitalsOf(set, tid)[m.capital] : null;
      const which = cap ? ` (the ${cap.role} capital)` : '';
      return m.typo ? `Right: you typed ${text}; it's spelled ${answer}${which}.`
        : cap ? `Right: ${cap.name}, the ${cap.role} capital.` : '';
    },
    // A country's name instead of its capital's is said so.
    wrongTyped: ({ set, target, m, id, countryNamed }) => {
      if (m.kind === 'other') return `That's the capital of ${set.byId.get(id).name}.`;
      if (m.kind === 'ambiguous') return 'Which one?';
      if (m.kind === 'close') return 'Close: check the spelling.';
      const country = m.kind === 'unknown' ? countryNamed() : null;
      if (country?.kind === 'other') {
        return country.id === target.id ? `That's the ${set.noun.one}: name its capital.` : `That's a ${set.noun.one}, not a capital.`;
      }
      return 'Incorrect.';
    },
    // One of this country's capitals, named already.
    done: (name, left) => `${name} is done: name ${left === 1 ? 'its other capital' : 'another'}.`,
    // Typed capitals of a country with several: "Name its other capital".
    several: (noun, n, left) => (left === n ? `Name one of this ${noun.one}'s ${countWord(n)} capitals`
      : left === 1 ? 'Name its other capital' : `Name one of its other ${countWord(left)} capitals`),
    shown: ({ set, target, said, capital }) => {
      const role = severalCapitals(set, answerId(target)) ? ` (its ${capital.role} capital)` : '';
      return [`${said} ${capital.name} is in ${target.name}${role}.`.trim(), 'reveal'];
    },
  },

  flag: {
    ...countries,
    thumb: ({ n, typed, name }, b) => (typed ? `Name this flag's ${n.one}` : `Click the flag of ${b(name)}`),
    tags: (rules, typed) => ruleTags(rules, typed, { borders: false, colours: typed ? null : 'Answers fade' }),
    task: (n, qtype) => (qtype === 'locate' ? `A ${n.one} is named. Click its flag.` : `A flag is shown. Type its ${n.one}.`),
    wrongClick: ({ clicked }) => `That's the flag of ${clicked.name}.`,
    wrongTyped: (c) => (c.m.kind === 'other' ? `No: ${c.set.byId.get(c.id).name}'s flag is beside it.` : countries.wrongTyped(c)),
    shown: ({ said }) => [`${said} Its flag is outlined: click it to go on.`.trim(), 'reveal'],
  },

  city: {
    ...countries,
    boxHint: 'City, Country',
    thumb: ({ typed, name }, b) => (typed ? 'Name this city and its country' : `Click on ${b(name)}`),
    tags: (rules, typed) => ruleTags(rules, typed, {
      marked: rules.hidePoints ? (typed ? 'Only its dot' : 'No dots') : 'Cities shown',
    }),
    task: (n, qtype, mode) => (qtype === 'name' ? 'A city is shown. Type it and its country.'
      : mode === 'hard' ? 'A city is named. Click where it is.' : 'A city is named. Click its dot.'),
    // A right click names the city's country, to learn the link.
    rightClick: ({ set, target, km }) => `${cityLabel(set, target)}.` + (km !== null ? ` ${Math.round(km)} km off.` : ''),
    wrongClick: ({ set, clicked }) => `That's ${cityLabel(set, clicked)}.`,
    rightTyped: ({ m, text, answer }) => (m.typo ? `Right: you typed ${text}; it's spelled ${answer}.` : ''),
    // The wrong country without naming it, which part is misspelled, else
    // "Incorrect." (Tyler, 2026-11-25).
    wrongTyped: ({ set, m, another }) => {
      if (m.kind === 'other') return `Not ${set.cityById.get(m.id).name}. ${another}`;
      if (m.kind === 'wrong-country') return m.ambiguous ? `Which one? ${another}` : `Wrong country. ${another}`;
      if (m.kind === 'close') return `Close: check the ${m.part === 'country' ? "country's" : "city's"} spelling. ${another}`;
      return 'Incorrect.';
    },
    // Half an answer isn't one: what's missing.
    missing: (kind) => (kind === 'no-country' ? 'Add its country.' : 'Add the city.'),
    shown: ({ set, target, said }) => {
      const label = cityLabel(set, target);
      return [`${said} ${label}${label.includes(',') ? ',' : ''} is in blue: click it to go on.`.trim(), 'reveal'];
    },
  },
};

export const textOf = (layer) => QUIZ_TEXT[layer] ?? countries;
