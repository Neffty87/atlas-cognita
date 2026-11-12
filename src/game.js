// Round logic: the queue, attempts, timing and score. No drawing and no
// storage: it takes clicks in and hands back what happened, including the
// log event for each answer, for the caller to show and save.
//
// A round is a plain object; the functions below change it in place.
//   phase 'asking'   waiting for an answer to queue[index]
//   phase 'revealed' out of attempts (or skipped): the answer is shown and
//                    clicking it moves on
//   phase 'done'     every place has been asked
// results[id] is the attempt that got it right (1, 2, 3), or 0 for missed.
// finished lists the places in the order they were decided.

export const SETTINGS = {
  shuffle: true,         // shuffle the queue (off: data order)
  wrongFlashMs: 900,     // how long a wrong click stays highlighted
  zoomInRegions: false,  // region rounds allow zooming too (world rounds always do)
};

// The rules that differ between modes.
//   maxAttempts   clicks per place before the answer is shown
//   lockAnswered  places already answered this round can't be clicked
//   tintFor       how many answered places stay coloured (the latest ones)
export const MODES = {
  normal: { maxAttempts: 3, lockAnswered: true, tintFor: Infinity },
  hard: { maxAttempts: 2, lockAnswered: false, tintFor: 1 },
};

export function shuffled(items, rng = Math.random) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// targets: place records to ask (each needs at least an id).
// seenToday: a Set of keys (see askKey) already asked today; updated as places are asked.
// mode: a key of MODES. settings: overrides for SETTINGS and the mode's rules.
export function newRound({ id, scope, targets, question, now, mode = 'normal', settings = {},
                           rng = Math.random, seenToday = new Set(), set = 'world' }) {
  if (!MODES[mode]) throw new Error(`no mode "${mode}"`);
  settings = { ...SETTINGS, ...MODES[mode], ...settings };
  const queue = settings.shuffle ? shuffled(targets, rng) : targets.slice();
  const round = {
    id, scope, set, question, settings, seenToday, mode,
    queue, index: 0, attempt: 1,
    phase: queue.length ? 'asking' : 'done',
    results: {},
    finished: [],
    startedAt: now, endedAt: queue.length ? null : now,
    askedAt: now,       // when the current prompt (or the last wrong click) happened
    firstToday: false,  // the current place had not been asked yet today
  };
  present(round, now);
  return round;
}

export function askKey(set, layer, qtype, target) {
  return `${set}|${layer}|${qtype}|${target}`;
}

function present(round, now) {
  round.askedAt = now;
  round.attempt = 1;
  const t = current(round);
  if (t) round.firstToday = !round.seenToday.has(askKey(round.set, round.question.layer, round.question.id, t.id));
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

// Answered places whose colour should show now: all of them, or in hard mode
// only the latest.
export function shownResults(round) {
  const n = round.settings.tintFor;
  return n === Infinity ? round.finished.slice() : round.finished.slice(-n);
}

// Places that can't be clicked right now: in normal mode, those answered
// this round, except the one waiting to be clicked after being revealed.
export function lockedPlaces(round) {
  if (!round.settings.lockAnswered || round.phase === 'done') return [];
  const waiting = round.phase === 'revealed' ? current(round).id : null;
  return round.finished.filter((id) => id !== waiting);
}

function answerEvent(round, target, clickedId, correct, now) {
  round.seenToday.add(askKey(round.set, round.question.layer, round.question.id, target.id));
  const ev = {
    target: target.id, clicked: clickedId, correct,
    attempt: round.attempt, ms: Math.round(now - round.askedAt),
    first_today: round.firstToday,
    left: round.queue.length - round.index,  // places still to go, this one included
  };
  round.askedAt = now;
  return ev;
}

// A click on a place. Returns { kind, target, event? }:
//   'correct' / 'wrong'  an answer (with `event` to log); `revealed: true` if
//                        that was the last attempt
//   'next'               clicked the shown answer, moving on (nothing to log)
//   'ignored'            nothing happens (wrong place while revealed, an
//                        answered place when those are locked, or done)
export function click(round, clickedId, now) {
  const target = current(round);
  if (!target) return { kind: 'ignored' };
  if (round.phase === 'revealed') {
    if (clickedId !== target.id) return { kind: 'ignored', target };
    advance(round, now);
    return { kind: 'next', target };
  }
  // In normal mode a place answered earlier in the round can't be picked again.
  if (round.settings.lockAnswered && clickedId in round.results) return { kind: 'ignored', target };
  const correct = round.question.isCorrect(target, clickedId);
  const event = answerEvent(round, target, clickedId, correct, now);
  if (correct) {
    finish(round, target, round.attempt);
    advance(round, now);
    return { kind: 'correct', target, event };
  }
  if (round.attempt >= round.settings.maxAttempts) {
    finish(round, target, 0);
    round.phase = 'revealed';
    return { kind: 'wrong', target, event, revealed: true };
  }
  round.attempt += 1;
  return { kind: 'wrong', target, event, revealed: false };
}

// Give up on the current place: logged as an answer with clicked: null, then
// the answer is shown like after the last miss.
export function skip(round, now) {
  const target = current(round);
  if (!target || round.phase !== 'asking') return { kind: 'ignored' };
  const event = answerEvent(round, target, null, false, now);
  finish(round, target, 0);
  round.phase = 'revealed';
  return { kind: 'skipped', target, event, revealed: true };
}

// "That was a guess": a right answer you marked as a guess counts as a miss
// (out of the score, into the misses). Marking again with false undoes it.
export function markGuess(round, targetId, value) {
  if (!round.guesses) round.guesses = new Set();
  if (value) round.guesses.add(targetId);
  else round.guesses.delete(targetId);
}

export function isGuess(round, targetId) {
  return Boolean(round.guesses?.has(targetId));
}

// How a place came out: 1, 2, 3 (tries it took), 'miss', 'guess', or undefined (not yet).
export function outcome(round, targetId) {
  const r = round.results[targetId];
  if (r === undefined) return undefined;
  if (isGuess(round, targetId)) return 'guess';
  return r === 0 ? 'miss' : r;
}

export function score(round) {
  const ids = Object.keys(round.results);
  const firstTry = ids.filter((id) => outcome(round, id) === 1).length;
  return {
    firstTry,
    answered: ids.length,
    total: round.queue.length,
    accuracy: ids.length ? firstTry / ids.length : 0,
  };
}

export function elapsed(round, now) {
  return (round.endedAt ?? now) - round.startedAt;
}

// Places not got on the first try (guesses included), in the order they were asked.
export function misses(round) {
  return round.queue.filter((p) => p.id in round.results && outcome(round, p.id) !== 1);
}
