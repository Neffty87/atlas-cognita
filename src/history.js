// Reading the click log. Every rule for turning raw log lines into "what
// was asked, and how it went" lives here (docs/decisions.md, "Log review"),
// so the stats page and the Stage 3 tracker read the log the same way.
// Plain logic: no drawing, no storage.
//
//   readLog(lines, { scopeSizes, dayStartHour })  ->  { asks, rounds, counts }
//
// An ask is one place asked once in one round, with all its clicks:
//   { key, session, round, roundKey, time, ts, tz, day, hour,
//     set, layer, qtype, scope, mode, replay, target,
//     clicks: [{ clicked, correct, attempt, ms, near, via, typed, typo, at }],
//                  (typed: what was typed, in typing mode, else null; clicked
//                  is then the place it named, or null for none; at: [lon, lat]
//                  of a click judged by where it landed, Cities Click Hard)
//                  Capitals: `target` is the capital the question ended up
//                  about (a line's `capital`, else its slot), `clicked` a
//                  country (the one clicked, or whose capital was typed)
//     result,      1 | 2 | 3 (right on that try) | 'miss' (ran out of tries)
//                  | 'idk' ("I don't know" / Skip) | 'guess' (right, marked a
//                  guess: a failure) | 'left' (walked away mid-question)
//     mixedWith,   places this one was wrongly clicked for in the same round
//     firstTry,    right on the first click, not a guess, not mixed up
//     outcome,     'first' | 'later' (2nd / 3rd try, or a mixed-up first try)
//                  | 'failed' (miss, idk, guess, left)
//     wrong,       the places clicked instead, in order (null = "I don't know",
//                  or typed text that named no place)
//     ms,          time on the question (sum of its clicks' ms)
//     firstMs,     the first click's ms
//     placed,      capitals Hard's place step: true (within reach), false
//                  (too far, or skipped: the question is a miss), null (none)
//     placeAt, placeMs  where a placing click too far landed, and its time
//     near, panel, firstOfDay, left }
// A round: { key, session, id, set, layer, qtype, scope, mode, replay, time,
//   end, day, size, asks, finished, playMs }.

import { MODES, MODE_IN_V1, modeRules } from './game.js';

const KNOWN = new Set(['answer', 'undo', 'mark', 'place', 'remove']);

// What answers a target: its own id, or (a capital) its country's
// (capitals' target ids are the country's, or "ZAF~cape-town": sets.js).
export const answerOf = (layer, id) => (layer === 'capital' && id ? id.split('~')[0] : id);
export const IDLE_CAP_MS = 60000;  // a click counts at most this long when time is worked out from clicks

// Time spent on some asks, from their clicks, each capped at IDLE_CAP_MS (so
// a question left open while away doesn't count as playing). For rounds
// without round_ms, and for the part of a round a filter keeps.
export function clickMs(asks) {
  let ms = 0;
  for (const a of asks) {
    for (const c of a.clicks) ms += Math.min(c.ms, IDLE_CAP_MS);
    if (a.placeMs) ms += Math.min(a.placeMs, IDLE_CAP_MS);
  }
  return ms;
}

// The local day ('YYYY-MM-DD') and hour of an instant. `tz` is minutes east
// of UTC as logged; without it, the browser's own time zone at that instant.
// A day starts at `dayStartHour` (0 = midnight).
export function localParts(time, tz = null, dayStartHour = 0) {
  const d = tz === null || tz === undefined
    ? new Date(time - new Date(time).getTimezoneOffset() * 60000)
    : new Date(time + tz * 60000);
  const hour = d.getUTCHours();
  const shifted = new Date(d.getTime() - dayStartHour * 3600000);
  return { day: shifted.toISOString().slice(0, 10), hour };
}

export function dayNumber(day) {  // days since 1970-01-01, for counting gaps
  return Math.round(Date.parse(day + 'T00:00:00Z') / 86400000);
}

export function dayFromNumber(n) {
  return new Date(n * 86400000).toISOString().slice(0, 10);
}

function lineId(l) {
  if (l.seq !== undefined) return `${l.session}|${l.seq}`;
  return [l.session, l.round, l.type, l.target, l.attempt, l.ts, l.clicked, l.value].join('|');
}

function modeOf(l) {
  if (l.v === 1 || l.v === undefined) return MODE_IN_V1[l.mode ?? 'normal'] ?? l.mode;
  return l.mode;
}

function order(a, b) {
  return a.time - b.time || (a.seq ?? 0) - (b.seq ?? 0) || a.index - b.index;
}

export function readLog(raw, { scopeSizes = null, dayStartHour = 0 } = {}) {
  const counts = { lines: raw.length, skipped: 0, repeats: 0, undone: 0, removed: 0 };

  // 1. Clean lines: known types only, each once, with a time.
  const seen = new Set();
  const lines = [];
  raw.forEach((l, index) => {
    const type = l && (l.type ?? 'answer');
    const time = l && Date.parse(l.ts);
    if (!l || !KNOWN.has(type) || !l.session || !Number.isFinite(time)) { counts.skipped += 1; return; }
    const id = lineId({ ...l, type });
    if (seen.has(id)) { counts.repeats += 1; return; }
    seen.add(id);
    lines.push({ ...l, type, time, index, mode: modeOf(l) });
  });
  lines.sort(order);

  // A round removed from the history (the end screen) is left out whole; the
  // latest `remove` line wins, as it can be put back.
  const removed = new Map();
  for (const l of lines) if (l.type === 'remove') removed.set(`${l.session}|${l.round}`, l.value !== false);
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    if (!removed.get(`${l.session}|${l.round}`)) continue;
    if (l.type === 'answer') counts.removed += 1;
    lines.splice(i, 1);
  }

  // 2. Undos take back the answer they point at; v1 guess marks, latest wins.
  const undone = new Set(lines.filter((l) => l.type === 'undo').map((l) => `${l.session}|${l.of_seq}`));
  const guess = new Map();
  for (const l of lines) if (l.type === 'mark' && l.mark === 'guess') guess.set(`${l.session}|${l.round}|${l.target}`, l.value === true);

  // 3. Rounds' own facts, from every line (undo lines too).
  const roundInfo = new Map();
  for (const l of lines) {
    const rk = `${l.session}|${l.round}`;
    if (!roundInfo.has(rk)) roundInfo.set(rk, { newFields: false, replay: false, roundMs: null });
    const r = roundInfo.get(rk);
    if (l.tz !== undefined) r.newFields = true;
    if (l.replay === true) r.replay = true;
    if (Number.isFinite(l.round_ms)) r.roundMs = Math.max(r.roundMs ?? 0, l.round_ms);
  }

  // 4. Answers grouped into asks. A place line (capitals Hard, the click
  // placing the capital) belongs to its question: the latest one counts.
  const byAsk = new Map();
  const placeOf = new Map();
  for (const l of lines) {
    if (l.type !== 'answer' && l.type !== 'place') continue;
    if (l.seq !== undefined && undone.has(`${l.session}|${l.seq}`)) { counts.undone += 1; continue; }
    const k = `${l.session}|${l.round}|${l.target}`;
    if (l.type === 'place') { placeOf.set(k, l); continue; }
    if (!byAsk.has(k)) byAsk.set(k, []);
    byAsk.get(k).push(l);
  }

  const asks = [];
  for (const [key, ls] of byAsk) {
    const f = ls[0];
    const last = ls[ls.length - 1];
    // `tries` (2026-11-21) says how many tries the round gave; before it,
    // every question type had the click modes' numbers.
    const maxAttempts = f.tries ?? MODES[f.mode]?.maxAttempts ?? 3;
    let result;
    if (last.correct) result = guess.get(key) ? 'guess' : last.attempt;
    // "I don't know" is a line with nothing clicked or typed (typing mode
    // writes `typed` on every answer, so a typed word naming no place is a
    // wrong answer, not an "I don't know"; so does a click on nothing in a
    // capitals Hard round, which writes `at`).
    else if ((last.clicked === null || last.clicked === undefined) && last.typed === undefined && last.at === undefined) result = 'idk';
    else result = last.attempt >= maxAttempts ? 'miss' : 'left';
    // Capitals Hard: a name got right still has to be placed (Tyler,
    // 2026-11-27: one question, counted once). Too far, or skipped, is a
    // miss, as in the game; no place line yet is a question left.
    const place = placeOf.get(key) ?? null;
    const layer = f.layer ?? 'location';
    if (modeRules(f.qtype, f.mode, layer).place && typeof result === 'number') {
      if (!place) result = 'left';
      else if (!place.correct) result = 'miss';
    }
    const { day, hour } = localParts(f.time, f.tz, dayStartHour);
    asks.push({
      key, session: f.session, round: f.round, roundKey: `${f.session}|${f.round}`,
      time: f.time, ts: f.ts, tz: f.tz ?? null, day, hour,
      set: f.set, layer, qtype: f.qtype, scope: f.scope, mode: f.mode, replay: false,
      target: last.capital ?? f.target,
      clicks: ls.map((l) => ({ clicked: l.clicked ?? null, correct: Boolean(l.correct), attempt: l.attempt,
                               ms: l.ms ?? 0, near: Boolean(l.near), via: l.via ?? null,
                               typed: l.typed ?? null, typo: Boolean(l.typo), at: l.at ?? null })),
      result, mixedWith: [],
      wrong: ls.filter((l) => !l.correct).map((l) => l.clicked ?? null),
      ms: ls.reduce((s, l) => s + (l.ms ?? 0), 0),
      firstMs: f.ms ?? null,
      near: ls.some((l) => l.near), panel: ls.some((l) => l.via === 'panel'),
      placed: place ? Boolean(place.correct) : null, placeAt: place?.at ?? null, placeMs: place?.ms ?? 0,
      firstOfDay: false,
      left: f.left ?? null,
    });
  }
  asks.sort((a, b) => a.time - b.time || a.key.localeCompare(b.key));

  // 5. Rounds, mix-ups, replay.
  const rounds = new Map();
  for (const a of asks) {
    if (!rounds.has(a.roundKey)) {
      rounds.set(a.roundKey, {
        key: a.roundKey, session: a.session, id: a.round, set: a.set, layer: a.layer, qtype: a.qtype,
        scope: a.scope, mode: a.mode, time: a.time, end: a.time, day: a.day, asks: [],
      });
    }
    const r = rounds.get(a.roundKey);
    r.asks.push(a);
    r.end = Math.max(r.end, a.time);
  }
  for (const r of rounds.values()) {
    const info = roundInfo.get(r.key);
    const lefts = r.asks.map((a) => a.left).filter((n) => n !== null);
    r.size = lefts.length ? Math.max(...lefts) : null;
    r.finished = r.asks.some((a) => a.left === 1 && a.result !== 'left');
    if (info.newFields) r.replay = info.replay;
    else {
      const full = scopeSizes?.[r.scope];
      r.replay = full && r.size !== null ? r.size < full : false;
    }
    r.playMs = info.roundMs ?? clickMs(r.asks);

    // A place wrongly clicked for another place in the same round is mixed up
    // (capitals: a country clicked, or named by its capital, for another
    // capital mixes up that country's capitals asked in the round).
    const inRound = new Map();
    for (const a of r.asks) {
      const k = answerOf(a.layer, a.target);
      if (!inRound.has(k)) inRound.set(k, []);
      inRound.get(k).push(a);
    }
    for (const a of r.asks) {
      for (const id of a.wrong) {
        for (const other of inRound.get(id) ?? []) {
          if (other !== a && !other.mixedWith.includes(a.target)) other.mixedWith.push(a.target);
        }
      }
    }
    for (const a of r.asks) a.replay = r.replay;
  }

  // 6. Each ask's verdict, and the first ask of each place each day.
  const firstSeen = new Set();
  for (const a of asks) {
    a.firstTry = a.result === 1 && a.mixedWith.length === 0;
    a.outcome = a.firstTry ? 'first'
      : a.result === 1 || a.result === 2 || a.result === 3 ? 'later' : 'failed';
    const k = `${a.set}|${a.layer}|${a.qtype}|${a.target}|${a.day}`;
    a.firstOfDay = !firstSeen.has(k);
    firstSeen.add(k);
  }

  return { asks, rounds: [...rounds.values()].sort((a, b) => a.time - b.time), counts };
}
