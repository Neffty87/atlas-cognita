// Round logic: the queue, attempts, timing and score. No drawing and no
// storage: it takes clicks in and hands back what happened, including the
// log event for each answer, for the caller to show and save.
//
// A round is a plain object; the functions below change it in place.
//   phase 'asking'   waiting for an answer to queue[index]
//   phase 'revealed' out of attempts (or "I don't know"): the answer is
//                    shown and clicking it moves on
//   phase 'done'     every place has been asked
// results[id] is the attempt that got it right (1, 2, 3), or 0 for missed.
// finished lists the places in the order they were decided.
// wrongFor[id] lists the places this one was wrongly clicked for (the
// mix-ups); a place got right but mixed up is reviewed like a miss.
// history holds what undo needs: one entry per click or "I don't know".
// While paused (pausedAt set) nothing can be answered and time stops.

export const SETTINGS = {
  shuffle: true,         // shuffle the queue (off: data order)
  wrongFlashMs: 900,     // how long a wrong click stays highlighted
  flagNameMs: 1600,      // flags, Click: how long a wrong flag stays red with its name
  zoomInRegions: true,   // region rounds allow zooming too (world rounds always do; Tyler, 2026-11-26: every mode)
};

// The rules that differ between modes.
//   maxAttempts   clicks per place before the answer is shown
//   lockAnswered  places already answered this round can't be clicked
//   tintFor       how many answered places stay coloured (the latest ones)
//   borders       country borders drawn (off: the land is one plain shape,
//                 so you have to know where a country is, not its outline)
//   bufferPx      a click this many screen pixels outside the asked place
//                 still counts as it (main.js asks the map; 0 = exact)
// Typing mode (question type "name") changes some of them: QUESTION_MODES.
// Mode ids are what the log writes. In v1 log lines (before 2026-11-18)
// "normal" meant today's easy and "hard" today's normal: see MODE_IN_V1.
export const MODES = {
  easy: { maxAttempts: 3, lockAnswered: true, tintFor: Infinity, borders: true, bufferPx: 0 },
  normal: { maxAttempts: 2, lockAnswered: false, tintFor: 1, borders: true, bufferPx: 0 },
  hard: { maxAttempts: 2, lockAnswered: false, tintFor: 1, borders: false, bufferPx: 8 },
};

// Rules a question type changes, on top of MODES. Typing (Tyler,
// 2026-11-21, round 3: "make the current normal mode the easy mode"):
//   easy    like click Easy (Tyler, 2026-11-26): 3 tries, answered places
//           stay coloured and are locked, borders drawn
//   normal  the same on plain land: no borders, only the asked country
//           outlined (and nothing stays coloured; main.js)
//   hard    plain land with a pin instead of the country
//   forgiveTypo  an answer one letter off counts as right (src/names.js):
//                Easy only (Tyler, 2026-11-21).
//   pin          show a pin instead of the country
export const QUESTION_MODES = {
  name: {
    easy: { maxAttempts: 3, lockAnswered: true, tintFor: Infinity, borders: true, forgiveTypo: true },
    normal: { maxAttempts: 2, lockAnswered: false, tintFor: 1, borders: false, forgiveTypo: false },
    hard: { forgiveTypo: false, pin: true },
  },
};

// Rules a layer changes, on top of those. Capitals (Tyler, 2026-11-22) are
// a ladder, one rung per mode, each building the link between a capital's
// name and its country (main.js picks the question type: CAPITAL_QTYPE):
//   easy    a capital is named; click its country (every capital marked)
//   normal  the country is shown with every capital marked; type its capital
//           (spelled right: Tyler, 2026-11-26)
//   hard   the country is shown, no capitals; type its capital (spelled
//           right: Tyler, 2026-11-25), then place it: a click within PLACE
//           of it, or the question is a miss
//   points       every capital in the region is drawn as a dot (not clickable)
//   markAsked    typing mode fills or outlines the asked country
//   place        after the name, the place step (see click)
//   placeKm, placePx  how near a placing click must be: within placeKm on
//                the ground or placePx on screen, whichever is more generous
//                (PLACE; Tyler, 2026-11-25, from sketch/city-hard.html: on the
//                whole world 75 km is a couple of pixels, so 6 px decides;
//                zoomed in, the km do). Cities Click Hard uses the same.
export const PLACE = { placeKm: 75, placePx: 6 };
const CAPITAL_TYPING = { maxAttempts: 2, lockAnswered: false, tintFor: 1, borders: true, bufferPx: 0,
                         forgiveTypo: false, pin: false, markAsked: true };
export const LAYER_MODES = {
  capital: {
    locate: {
      easy: { ...MODES.easy, points: true },
      normal: { ...MODES.easy, points: true },
      hard: { ...MODES.easy, points: true },
    },
    name: {
      easy: { ...CAPITAL_TYPING, points: true },
      normal: { ...CAPITAL_TYPING, points: true },
      hard: { ...CAPITAL_TYPING, points: false, place: true, ...PLACE },
    },
  },
};

// Flags (Tyler, 2026-11-22): Seterra's two modes, with no map and no
// difficulty (main.js always runs them as 'normal'; the same rules stand for
// every mode). Click: 2 tries (Tyler, 2026-11-26; was 3), answered flags
// fade and can't be clicked again. Type: 2 tries, spelled right (Tyler,
// 2026-11-23: no letter forgiven).
const FLAG_GRID = { maxAttempts: 2, lockAnswered: true, tintFor: Infinity, borders: true, bufferPx: 0,
                    forgiveTypo: false, pin: false, markAsked: false };
const FLAG_TYPING = { maxAttempts: 2, lockAnswered: false, tintFor: 1, borders: true, bufferPx: 0,
                      forgiveTypo: false, pin: false, markAsked: false };
const everyMode = (rules) => ({ easy: rules, normal: rules, hard: rules });
LAYER_MODES.flag = { locate: everyMode(FLAG_GRID), name: everyMode(FLAG_TYPING) };

// Cities (Tyler, 2026-11-25): both ladders take away one kind of context
// per rung. Every rung shows the round's cities as dots (points) but Hard.
//   Click  easy    borders, the dots; 3 tries, answered dots coloured and locked
//          normal  no borders, the dots; 2 tries, answered ones clickable
//          hard    no borders, no dots: click the city's spot. A click within
//                  PLACE of it counts (of another city in the region: that
//                  city, a mix-up); farther is a miss.
//   Type   easy    borders, the dots, the asked one blue; one letter forgiven;
//                  like click Easy, 3 tries, answered dots stay coloured, locked
//          normal  no borders, the dots, the asked one blue
//          hard    no borders, only the asked city's dot (the same blue dot as
//                  Easy and Normal, not a pin: Tyler, 2026-11-25)
//   In every Type rung the answer is the city and its country in one box.
const CITY_CLICK = { maxAttempts: 2, lockAnswered: false, tintFor: 1, borders: false, bufferPx: 0, points: true };
const CITY_TYPING = { maxAttempts: 2, lockAnswered: false, tintFor: 1, borders: false, bufferPx: 0,
                      forgiveTypo: false, pin: false, markAsked: true, points: true };
LAYER_MODES.city = {
  locate: {
    easy: { ...MODES.easy, points: true },
    normal: CITY_CLICK,
    hard: { ...CITY_CLICK, hidePoints: true, ...PLACE },
  },
  name: {
    easy: { ...CITY_TYPING, maxAttempts: 3, lockAnswered: true, tintFor: Infinity, borders: true, forgiveTypo: true },
    normal: CITY_TYPING,
    hard: { ...CITY_TYPING, hidePoints: true },
  },
};

// fadeLatest: the latest answer shows, then fades (Hard on plain land;
// main.js fadeLatest). Derived, unless a layer says otherwise.
export function modeRules(qtype, mode, layer = 'location') {
  const base = { forgiveTypo: false, pin: false, place: false, ...MODES[mode], ...QUESTION_MODES[qtype]?.[mode] };
  const rules = { markAsked: !base.pin, ...base, ...LAYER_MODES[layer]?.[qtype]?.[mode] };
  return { fadeLatest: mode === 'hard' && !rules.borders, ...rules };
}
export const MODE_NAMES = ['easy', 'normal', 'hard'];
export const MODE_LABEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

// The round a choice on the menu makes (main.js starts it, the menu
// describes it): capitals' modes are rungs, each with its own question type
// (Tyler's ladder, 2026-11-22); flags have no modes and run as 'normal'.
const CAPITAL_QTYPE = { easy: 'locate', normal: 'name', hard: 'name' };
export function roundChoice({ layer, qtype, mode }) {
  const matters = choiceMatters(layer);
  return { layer, qtype: matters.qtype ? qtype : CAPITAL_QTYPE[mode], mode: matters.mode ? mode : 'normal' };
}
// Which of the menu's How rows a quiz uses (the menu hides the others).
export const choiceMatters = (layer) => ({ qtype: layer !== 'capital', mode: layer !== 'flag' });
export const MODE_IN_V1 = { normal: 'easy', hard: 'normal' };  // a missing mode in v1 is "normal" too

// What answers a target: its own id, or (a capital) its country's.
const answerOf = (t) => t.answer ?? t.id;

// A place can't be clicked in Easy once every target it answers is answered
// (a country with three capitals: after all three).
function isLocked(round, clickedId) {
  const asks = round.queue.filter((t) => answerOf(t) === clickedId);
  return asks.length > 0 && asks.every((t) => t.id in round.results);
}

export function shuffled(items, rng = Math.random) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// targets: place records to ask (each needs at least an id).
// seenToday: a Set of keys (see askKey) already asked today, or anything with its has,
// add and delete (main.js: one that follows the day); updated as places are asked.
// mode: a key of MODES. settings: overrides for SETTINGS and the mode's rules.
export function newRound({ id, scope, targets, question, now, mode = 'normal', settings = {},
                           rng = Math.random, seenToday = new Set(), set = 'world', replay = false }) {
  if (!MODES[mode]) throw new Error(`no mode "${mode}"`);
  settings = { ...SETTINGS, ...modeRules(question?.id, mode, question?.layer), ...settings };
  const queue = settings.shuffle ? shuffled(targets, rng) : targets.slice();
  const round = {
    id, scope, set, question, settings, seenToday, mode,
    replay,             // the places are an earlier round's misses (logged as replay: true)
    queue, index: 0, attempt: 1,
    phase: queue.length ? 'asking' : 'done',
    results: {},
    finished: [],
    wrongFor: {},
    history: [],
    startedAt: now, endedAt: queue.length ? null : now,
    askedAt: now,       // when the current prompt (or the last wrong click) happened
    step: 'answer',     // 'place': the place step (settings.place), after the name
    answerResult: null, // in the place step: how the name went (the attempt, or 0)
    firstToday: false,  // the current place had not been asked yet today
    pausedAt: null,     // when the pause began, or null
    pausedMs: 0,        // all the time spent paused so far
  };
  present(round, now);
  return round;
}

export function askKey(set, layer, qtype, target) {
  return `${set}|${layer}|${qtype}|${target}`;
}

function keyOf(round, target) {
  return askKey(round.set, round.question.layer, round.question.id, target.id);
}

function present(round, now) {
  round.askedAt = now;
  round.attempt = 1;
  round.step = 'answer';
  round.answerResult = null;
  const t = current(round);
  if (t) round.firstToday = !round.seenToday.has(keyOf(round, t));
}

export function current(round) {
  return round.phase === 'done' ? null : round.queue[round.index];
}

function advance(round, now) {
  round.index += 1;
  if (round.index >= round.queue.length) {
    round.phase = 'done';
    round.endedAt = now;
  } else {
    round.phase = 'asking';
    present(round, now);
  }
}

function finish(round, target, result) {
  round.results[target.id] = result;
  round.finished.push(target.id);
}

// Answered places whose colour should show now: all of them, or in normal
// and hard mode only the latest.
export function shownResults(round) {
  const n = round.settings.tintFor;
  return n === Infinity ? round.finished.slice() : round.finished.slice(-n);
}

// Places that can't be clicked right now: in easy mode, those answered
// this round, except the one waiting to be clicked after being revealed.
export function lockedPlaces(round) {
  if (!round.settings.lockAnswered || round.phase === 'done') return [];
  const waiting = round.phase === 'revealed' ? answerOf(current(round)) : null;
  const ids = new Set(round.queue.filter((t) => t.id in round.results).map(answerOf));
  return [...ids].filter((id) => id !== waiting && isLocked(round, id));
}

// ----- undo -----

// Everything a click can change, so undo can put it back.
function remember(round, kind, target) {
  const key = keyOf(round, target);
  const h = {
    kind, target,
    index: round.index, attempt: round.attempt, phase: round.phase,
    results: { ...round.results }, finished: round.finished.slice(),
    wrongFor: Object.fromEntries(Object.entries(round.wrongFor).map(([k, v]) => [k, v.slice()])),
    askedAt: round.askedAt, pausedMs: round.pausedMs, firstToday: round.firstToday,
    step: round.step, answerResult: round.answerResult,
    newToday: !round.seenToday.has(key), key,
    event: null,   // the answer it logged (none for 'next')
  };
  round.history.push(h);
  return h;
}

export function canUndo(round) {
  return round.history.length > 0 && round.phase !== 'done' && round.pausedAt === null;
}

// Take back the last click or "I don't know" (never a pause). Returns
// { kind: 'undone', undid, target, event }: undid is the kind of what was
// taken back ('correct', 'wrong', 'skipped', 'next') and event its logged
// answer (null for 'next'); or { kind: 'ignored' }. Time paused since then
// still doesn't count.
export function undo(round) {
  if (!canUndo(round)) return { kind: 'ignored' };
  const h = round.history.pop();
  Object.assign(round, {
    index: h.index, attempt: h.attempt, phase: h.phase,
    results: h.results, finished: h.finished, wrongFor: h.wrongFor,
    askedAt: h.askedAt + (round.pausedMs - h.pausedMs), firstToday: h.firstToday,
    step: h.step, answerResult: h.answerResult,
  });
  if (h.newToday) round.seenToday.delete(h.key);
  return { kind: 'undone', undid: h.kind, target: h.target, event: h.event };
}

// ----- pause -----

export function pause(round, now) {
  if (round.phase === 'done' || round.pausedAt !== null) return false;
  round.pausedAt = now;
  return true;
}

// The time paused is left out of the round's clock and the answer's ms.
export function resume(round, now) {
  if (round.pausedAt === null) return false;
  const d = now - round.pausedAt;
  round.startedAt += d;
  round.askedAt += d;
  round.pausedMs += d;
  round.pausedAt = null;
  return true;
}

// ----- answering -----

function answerEvent(round, target, clickedId, correct, now) {
  round.seenToday.add(keyOf(round, target));
  const ev = {
    target: target.id, clicked: clickedId, correct,
    attempt: round.attempt, ms: Math.round(now - round.askedAt),
    first_today: round.firstToday,
    left: round.queue.length - round.index,  // places still to go, this one included
  };
  round.askedAt = now;
  return ev;
}

// A click on a place, or a typed answer. `near`: the click was just outside
// the place, inside its buffer (the event gets near: true). A typed answer
// passes `typed` (the text; clickedId is the place it names, or null when
// it names none or is ambiguous), `typo` (forgiven one letter off) and, in
// Hard, `pin` ([lon, lat] shown); all three go into the event. `at`
// ([lon, lat]): a click on nothing that still counts as a wrong answer
// (capitals, Hard: clickedId null; the event gets at). Returns
// { kind, target, event? }:
//   'correct' / 'wrong'  an answer (with `event` to log); `revealed: true` if
//                        that was the last attempt; `place: true` when the
//                        place step comes next
//
// The place step (settings.place: capitals, Hard): once the name is right,
// or shown after a miss and typed to go on, the same place is asked again
// as a click near the capital (main.js turns it into the place's id, or
// null with `at`). One try. Its event has step: 'place'. The question's
// result waits for it: a good click keeps the name's result, a bad one (or
// "I don't know") makes it a miss, and the capital is shown to click on.
//   'next'               clicked the shown answer, moving on (nothing to log)
//   'ignored'            nothing happens (wrong place while revealed, an
//                        answered place when those are locked, paused, or done)
export function click(round, clickedId, now, { near = false, typed, typo = false, pin = null, at = null } = {}) {
  const target = current(round);
  if (!target || round.pausedAt !== null) return { kind: 'ignored' };
  if (round.phase === 'revealed') {
    if (clickedId !== answerOf(target)) return { kind: 'ignored', target };
    remember(round, 'next', target);
    if (placeNext(round)) toPlace(round, 0, now);
    else advance(round, now);
    return { kind: 'next', target };
  }
  // In easy mode a place answered earlier in the round can't be picked again.
  if (round.settings.lockAnswered && isLocked(round, clickedId)) return { kind: 'ignored', target };
  const correct = round.question.isCorrect(target, clickedId);
  const h = remember(round, correct ? 'correct' : 'wrong', target);
  const event = answerEvent(round, target, clickedId, correct, now);
  if (near) event.near = true;
  if (typed !== undefined) event.typed = typed;
  if (typo) event.typo = true;
  if (pin) event.pin = pin;
  if (at) event.at = at;
  if (round.step === 'place') event.step = 'place';
  h.event = event;
  if (correct) {
    if (placeNext(round)) {
      toPlace(round, round.attempt, now);
      return { kind: 'correct', target, event, place: true };
    }
    finish(round, target, round.step === 'place' ? round.answerResult : round.attempt);
    advance(round, now);
    return { kind: 'correct', target, event };
  }
  if (clickedId !== null && round.queue.some((p) => p.id === clickedId)) (round.wrongFor[clickedId] ||= []).push(target.id);
  if (round.step === 'place' || round.attempt >= round.settings.maxAttempts) {
    if (placeNext(round)) round.answerResult = 0;  // the place step still follows
    else finish(round, target, 0);
    round.phase = 'revealed';
    return { kind: 'wrong', target, event, revealed: true };
  }
  round.attempt += 1;
  return { kind: 'wrong', target, event, revealed: false };
}

// "I don't know": logged as an answer with clicked: null, then the answer is
// shown like after the last miss.
export function skip(round, now, { pin = null } = {}) {
  const target = current(round);
  if (!target || round.phase !== 'asking' || round.pausedAt !== null) return { kind: 'ignored' };
  const h = remember(round, 'skipped', target);
  const event = answerEvent(round, target, null, false, now);
  if (pin) event.pin = pin;
  if (round.step === 'place') event.step = 'place';
  h.event = event;
  if (placeNext(round)) round.answerResult = 0;
  else finish(round, target, 0);
  round.phase = 'revealed';
  return { kind: 'skipped', target, event, revealed: true };
}

// The place step follows the name (capitals, Hard).
function placeNext(round) {
  return Boolean(round.settings.place) && round.step === 'answer';
}

function toPlace(round, answerResult, now) {
  round.step = 'place';
  round.answerResult = answerResult;
  round.phase = 'asking';
  round.attempt = 1;
  round.askedAt = now;
}

// How a place came out: 1, 2, 3 (tries it took), 'miss', or undefined (not yet).
export function outcome(round, targetId) {
  const r = round.results[targetId];
  if (r === undefined) return undefined;
  return r === 0 ? 'miss' : r;
}

// The same, for the end of the round: a place got on the first try but
// clicked by mistake for another place is 'mixed' (coloured like a second try).
export function endOutcome(round, targetId) {
  const o = outcome(round, targetId);
  return o === 1 && round.wrongFor[targetId]?.length ? 'mixed' : o;
}

// First tries exclude mix-ups (Tyler, 2026-11-18): a place clicked by
// mistake for another isn't known, even if it was then got first time.
export function score(round) {
  const ids = Object.keys(round.results);
  const firstTry = ids.filter((id) => endOutcome(round, id) === 1).length;
  return {
    firstTry,
    answered: ids.length,
    total: round.queue.length,
    accuracy: ids.length ? firstTry / ids.length : 0,
  };
}

// First-try accuracy as it stands now (the bar): the question on screen
// counts as wrong from its first wrong answer, not only once it's over
// (Tyler, 2026-12-23). null before anything counts.
export function liveAccuracy(round) {
  const s = score(round);
  const missed = round.phase === 'asking'
    && (round.attempt > 1 || (round.step === 'place' && round.answerResult !== 1));
  const counted = s.answered + (missed ? 1 : 0);
  return { firstTry: s.firstTry, counted, accuracy: counted ? s.firstTry / counted : null };
}

export function elapsed(round, now) {
  return (round.endedAt ?? round.pausedAt ?? now) - round.startedAt;
}

// Places to review: not got on the first try, or mixed up with another
// place, in the order they were asked.
export function misses(round) {
  return round.queue.filter((p) => p.id in round.results && endOutcome(round, p.id) !== 1);
}
