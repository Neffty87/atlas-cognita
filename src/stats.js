// The numbers on the stats page, from history.js's asks and rounds. Plain
// logic: no drawing. Every rate comes with its count, so a place asked once
// never looks known. Modes are pooled (they all ask "find this place");
// byMode is the one place they're shown apart.

import { dayNumber, dayFromNumber } from './history.js';

export const OUTCOMES = ['first', 'later', 'failed'];
export const RESULTS = [1, 2, 3, 'miss', 'idk', 'guess', 'left'];

export function median(values) {
  if (!values.length) return null;
  const s = values.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function rate(first, asked) { return asked ? first / asked : null; }

// Time until the right click: the ask's whole time when it ended right
// (wrong clicks before it included), else null. A miss's time spent is
// a.ms (until the last wrong click or "I don't know").
export function correctMs(a) {
  return a.clicks.length && a.clicks[a.clicks.length - 1].correct ? a.ms : null;
}

// Each distinct value's place between the smallest (0) and the largest (1),
// evenly spaced by rank, so equal values share a place. Map value -> 0..1.
export function denseRank(values) {
  const distinct = [...new Set(values.filter((v) => v !== null && v !== undefined))].sort((a, b) => a - b);
  return new Map(distinct.map((v, i) => [v, distinct.length > 1 ? i / (distinct.length - 1) : 0.5]));
}

// Where a value sits between the smallest and largest of `values` (0..1).
export function stretch(values) {
  const vs = values.filter((v) => v !== null && v !== undefined);
  const lo = Math.min(...vs), hi = Math.max(...vs);
  return { lo, hi, at: (v) => (hi > lo ? (v - lo) / (hi - lo) : 0.5) };
}

// ----- filter -----

// The places a scope covers: askable places of its regions (all when the
// scope lists none).
export function scopePlaces(set, scopeId) {
  const scope = set.scopes.find((s) => s.id === scopeId) ?? { regions: null };
  return set.places.filter((p) => p.askable && (!scope.regions || scope.regions.includes(p.region)));
}

// filter: { scope, since (a day, inclusive), until (a day, inclusive),
//           modes (array, null = all), firstOfDay (bool), layer, qtype }
// Asks are kept by the place asked (whatever round it was asked in); rounds
// by their own scope (a region's rounds; World = every round).
export function applyFilter(history, set, filter = {}) {
  const { scope = null, since = null, until = null, modes = null, firstOfDay = false,
          layer = 'location', qtype = 'locate' } = filter;
  const places = scope ? new Set(scopePlaces(set, scope).map((p) => p.id)) : null;
  const scopeDef = scope && set.scopes.find((s) => s.id === scope);
  const inTime = (x) => (!since || x.day >= since) && (!until || x.day <= until);
  const inMode = (x) => !modes || modes.includes(x.mode);
  const asks = history.asks.filter((a) => a.set === set.id && a.layer === layer && a.qtype === qtype
    && (!places || places.has(a.target)) && inTime(a) && inMode(a) && (!firstOfDay || a.firstOfDay));
  const rounds = history.rounds.filter((r) => r.set === set.id && r.layer === layer && r.qtype === qtype
    && (!scopeDef || !scopeDef.regions || r.scope === scope) && inTime(r) && inMode(r));
  return { asks, rounds };
}

// ----- summary -----

function tally(asks) {
  const first = asks.filter((a) => a.firstTry).length;
  return { asks: asks.length, first, rate: rate(first, asks.length) };
}

// Today, plus days played and streaks (a streak still counts if today
// hasn't been played yet).
export function summary(asks, rounds, today) {
  const t = tally(asks.filter((a) => a.day === today));
  const todayRounds = rounds.filter((r) => r.day === today);
  const days = [...new Set([...asks.map((a) => a.day), ...rounds.map((r) => r.day)])].sort();
  const nums = days.map(dayNumber);
  let longest = 0, run = 0;
  nums.forEach((n, i) => { run = i && n === nums[i - 1] + 1 ? run + 1 : 1; longest = Math.max(longest, run); });
  const set = new Set(nums);
  let end = dayNumber(today);
  if (!set.has(end)) end -= 1;
  let current = 0;
  while (set.has(end - current)) current += 1;
  const all = tally(asks);
  return {
    today: { ...t, rounds: todayRounds.length, ms: todayRounds.reduce((s, r) => s + r.playMs, 0) },
    total: { ...all, rounds: rounds.length, ms: rounds.reduce((s, r) => s + r.playMs, 0) },
    daysPlayed: days.length,
    firstDay: days[0] ?? null,
    streak: { current, longest },
    dailyAverage: days.length ? asks.length / days.length : 0,
  };
}

// ----- over time -----

// One entry per day from `from` to `to` (inclusive), empty days included:
// { day, asks, first, later, failed, rate, ms, rounds }.
export function byDay(asks, rounds, from, to) {
  const out = new Map();
  for (let n = dayNumber(from); n <= dayNumber(to); n++) {
    const day = dayFromNumber(n);
    out.set(day, { day, asks: 0, first: 0, later: 0, failed: 0, rate: null, ms: 0, rounds: 0 });
  }
  for (const a of asks) { const d = out.get(a.day); if (d) { d.asks += 1; d[a.outcome] += 1; } }
  for (const r of rounds) { const d = out.get(r.day); if (d) { d.ms += r.playMs; d.rounds += 1; } }
  for (const d of out.values()) d.rate = rate(d.first, d.asks);
  return [...out.values()];
}

// Weeks starting on Monday: { week (its Monday), asks, first, rate }.
export function byWeek(asks) {
  const out = new Map();
  for (const a of asks) {
    const n = dayNumber(a.day);
    const monday = dayFromNumber(n - ((n + 3) % 7));  // 1970-01-01 was a Thursday
    if (!out.has(monday)) out.set(monday, { week: monday, asks: 0, first: 0, rate: null });
    const w = out.get(monday);
    w.asks += 1;
    if (a.firstTry) w.first += 1;
  }
  for (const w of out.values()) w.rate = rate(w.first, w.asks);
  return [...out.values()].sort((a, b) => a.week.localeCompare(b.week));
}

// ----- places and regions -----

function topCounts(ids) {
  const c = new Map();
  for (const id of ids) if (id) c.set(id, (c.get(id) ?? 0) + 1);
  return [...c].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
}

// Every place of `places` (asked or not): { id, name, region, asked, first,
// failed, rate, last5 (outcomes, oldest first), medianMs (time until the
// right click, asks that ended right),
// lastTime, lastDay, clickedInstead [{id, n}], clickedFor [{id, n}] }.
export function byPlace(asks, places) {
  const out = new Map(places.map((p) => [p.id, {
    id: p.id, name: p.name, region: p.region, asked: 0, first: 0, failed: 0, rate: null,
    last5: [], medianMs: null, lastTime: null, lastDay: null, clickedInstead: [], clickedFor: [],
  }]));
  const firstMs = new Map(), instead = new Map(), forOthers = new Map();
  for (const a of asks) {
    const p = out.get(a.target);
    if (!p) continue;
    p.asked += 1;
    if (a.firstTry) p.first += 1;
    if (correctMs(a) !== null) firstMs.set(a.target, [...(firstMs.get(a.target) ?? []), correctMs(a)]);
    if (a.outcome === 'failed') p.failed += 1;
    p.last5 = [...p.last5, a.outcome].slice(-5);
    p.lastTime = a.time; p.lastDay = a.day;
    const once = [...new Set(a.wrong)];  // a place clicked twice in one question counts once
    instead.set(a.target, [...(instead.get(a.target) ?? []), ...once]);
    for (const id of once) if (id) forOthers.set(id, [...(forOthers.get(id) ?? []), a.target]);
  }
  for (const p of out.values()) {
    p.rate = rate(p.first, p.asked);
    p.medianMs = median(firstMs.get(p.id) ?? []);
    p.clickedInstead = topCounts(instead.get(p.id) ?? []);
    p.clickedFor = topCounts(forOthers.get(p.id) ?? []);
  }
  return out;
}

// Trouble first: most failures, then the lowest rate, then most asked.
export function troubleOrder(a, b) {
  return (b.asked - b.first) - (a.asked - a.first) || (a.rate ?? 2) - (b.rate ?? 2) || b.asked - a.asked;
}

// One place's asks, newest first.
export function placeHistory(asks, id) {
  return asks.filter((a) => a.target === id).reverse();
}

// { region, places, asked (places asked at least once), asks, perPlace
//   (asks per place), first, rate, medianMs (until the right click), lastDay },
// one per region of `places`.
export function byRegion(asks, places, placeStats = byPlace(asks, places)) {
  const out = new Map();
  for (const p of places) {
    if (!out.has(p.region)) out.set(p.region, { region: p.region, places: 0, asked: 0, asks: 0, first: 0, rate: null, ms: [], lastDay: null });
    const r = out.get(p.region);
    const s = placeStats.get(p.id);
    r.places += 1;
    if (s.asked) r.asked += 1;
    r.asks += s.asked;
    r.first += s.first;
    if (s.lastDay && (!r.lastDay || s.lastDay > r.lastDay)) r.lastDay = s.lastDay;
  }
  const regionOf = new Map(places.map((p) => [p.id, p.region]));
  for (const a of asks) if (correctMs(a) !== null && regionOf.has(a.target)) out.get(regionOf.get(a.target)).ms.push(correctMs(a));
  for (const r of out.values()) { r.rate = rate(r.first, r.asks); r.perPlace = r.places ? r.asks / r.places : 0; r.medianMs = median(r.ms); delete r.ms; }
  return [...out.values()];
}

// ----- modes, hours, speed -----

// Per mode: { mode, asks, first, rate, results: {1, 2, 3, miss, idk, guess, left, mixed} }.
// 'mixed' = right on the first click but mixed up (counted apart from 1).
export function byMode(asks, modes = ['easy', 'normal', 'hard']) {
  return modes.map((mode) => {
    const ms = asks.filter((a) => a.mode === mode);
    const results = Object.fromEntries([...RESULTS, 'mixed'].map((r) => [r, 0]));
    for (const a of ms) results[a.result === 1 && !a.firstTry ? 'mixed' : a.result] += 1;
    return { mode, ...tally(ms), results };
  });
}

// 24 hours: { hour, asks, first, rate }.
export function byHour(asks) {
  const out = Array.from({ length: 24 }, (_, hour) => ({ hour, asks: 0, first: 0, rate: null }));
  for (const a of asks) { const h = out[a.hour]; h.asks += 1; if (a.firstTry) h.first += 1; }
  for (const h of out) h.rate = rate(h.first, h.asks);
  return out;
}

// Times of first-try answers: { values (sorted ms), median, p90 }.
export function speed(asks) {
  const values = asks.filter((a) => a.firstTry && Number.isFinite(a.firstMs)).map((a) => a.firstMs).sort((a, b) => a - b);
  return { values, median: median(values), p90: values.length ? values[Math.floor(values.length * 0.9)] : null };
}

// ----- mix-ups -----

// oneWay: asked A, clicked B ({ asked, clicked, n, lastDay }); bothWays: the
// pair either way round ({ a, b, n, ab, ba, lastDay }, a < b). "I don't know"
// isn't a mix-up; a place clicked twice in one question counts once. With
// `min`, bothWays keeps only pairs seen at least that often (a pattern, not
// a slip), and oneWay only directions of those pairs.
export function mixUps(asks, { min = 1 } = {}) {
  const one = new Map();
  for (const x of asks) {
    for (const c of new Set(x.wrong)) {  // once per question (Tyler, 2026-11-19)
      if (!c) continue;
      const k = x.target + '>' + c;
      if (!one.has(k)) one.set(k, { asked: x.target, clicked: c, n: 0, lastDay: null });
      const m = one.get(k);
      m.n += 1;
      if (!m.lastDay || x.day > m.lastDay) m.lastDay = x.day;
    }
  }
  const both = new Map();
  for (const m of one.values()) {
    const [a, b] = [m.asked, m.clicked].sort();
    const k = a + '|' + b;
    if (!both.has(k)) both.set(k, { a, b, n: 0, ab: 0, ba: 0, lastDay: null });
    const p = both.get(k);
    p.n += m.n;
    if (m.asked === a) p.ab += m.n; else p.ba += m.n;
    if (!p.lastDay || m.lastDay > p.lastDay) p.lastDay = m.lastDay;
  }
  const byN = (x, y) => y.n - x.n || (y.lastDay ?? '').localeCompare(x.lastDay ?? '');
  const kept = [...both.values()].filter((p) => p.n >= min);
  const keys = new Set(kept.map((p) => p.a + '|' + p.b));
  const oneKept = [...one.values()].filter((m) => keys.has([m.asked, m.clicked].sort().join('|')));
  return { oneWay: oneKept.sort(byN), bothWays: kept.sort(byN) };
}

// ----- rounds -----

// Newest first: { key, day, time, scope, mode, replay, size, asked, first,
// rate, playMs, finished }.
export function roundList(rounds) {
  return rounds.map((r) => {
    const t = tally(r.asks);
    return { key: r.key, day: r.day, time: r.time, scope: r.scope, mode: r.mode, replay: r.replay,
             size: r.size, asked: t.asks, first: t.first, rate: t.rate, playMs: r.playMs, finished: r.finished };
  }).sort((a, b) => b.time - a.time);
}

// ----- improvement over time -----

// Time until the right click, averaged per place per day, and per region
// per day (over all that region's answers). Asks over capMs are left out;
// misses ("I don't know" too) are left out unless includeMisses, and then
// count with the time spent on them. Returns { places: Map id -> [{ day,
// avg, n }], regions: Map region -> [{ day, avg, n }] }, days in order.
export function improvement(asks, places, { includeMisses = false, capMs = 40000 } = {}) {
  const regionOf = new Map(places.map((p) => [p.id, p.region]));
  const add = (m, k, day, v) => {
    if (!m.has(k)) m.set(k, new Map());
    const d = m.get(k);
    if (!d.has(day)) d.set(day, { day, sum: 0, n: 0 });
    const x = d.get(day); x.sum += v; x.n += 1;
  };
  const byPlace = new Map(), byRegion = new Map();
  for (const a of asks) {
    if (!regionOf.has(a.target)) continue;
    const ok = correctMs(a) !== null;
    if (!ok && !includeMisses) continue;
    if (!ok && a.result === 'left') continue;  // walked away: not an answer
    const v = ok ? correctMs(a) : a.ms;
    if (!(v <= capMs)) continue;
    add(byPlace, a.target, a.day, v);
    add(byRegion, regionOf.get(a.target), a.day, v);
  }
  const finish = (m) => new Map([...m].map(([k, d]) => [k, [...d.values()]
    .sort((x, y) => x.day.localeCompare(y.day)).map(({ day, sum, n }) => ({ day, avg: sum / n, n }))]));
  return { places: finish(byPlace), regions: finish(byRegion) };
}
