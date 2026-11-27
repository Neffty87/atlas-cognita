// Made-up play for the stats playground (sketch/playground.html; Tyler,
// 2026-11-27: "I don't have any of my own data" for Capitals and Cities).
// Plain logic: it writes log lines in the real format (PLAN.md, AGENTS.md
// "Log") for one map set, so history.js and the stats page read them as they
// would read real play. Nothing here is saved anywhere.
//
//   fakeLog(set, { seed, days, skill, today })  ->  [log line, ...]
//
// How it plays: on most days a few rounds of Countries, Capitals or (where
// the set has them) Cities, over a region or the whole map, in every mode
// and question type. Each target has a made-up knack (around `skill`, 0..1)
// that grows with each ask, so Recall rises over time; Hard is harder. A
// wrong answer is usually the target's "lookalike" (its nearest neighbour in
// the region), so mix-ups form patterns. Capitals Hard places the capital
// (a "place" line), several capitals are named in any order (`capital`),
// and Cities Click Hard clicks land some km off (`at`).

import { quizOf } from './quizzes.js';
import { modeRules, roundChoice } from './game.js';

// A small seeded random source (mulberry32), so a seed always makes the same log.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAY = 86400000;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// A point km away from [lon, lat] in a random direction.
function offset([lon, lat], km, rnd) {
  const th = rnd() * 2 * Math.PI;
  const dLat = (km / 111) * Math.cos(th);
  const dLon = (km / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)))) * Math.sin(th);
  return [Math.round((lon + dLon) * 1000) / 1000, Math.round(clamp(lat + dLat, -85, 85) * 1000) / 1000];
}
const near = (a, b) => (a[0] - b[0]) ** 2 * Math.cos((a[1] * Math.PI) / 180) ** 2 + (a[1] - b[1]) ** 2;

export function fakeLog(set, { seed = 1, days = 90, skill = 0.55, today = Date.now() } = {}) {
  const rnd = random(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const tz = -new Date(today).getTimezoneOffset();
  const session = 's-fake' + seed.toString(36);
  const layers = ['location', 'capital', 'city'].filter((l) => quizOf(l).has(set));
  const whole = set.scopes.find((s) => !s.regions) ?? set.scopes[0];

  // Per quiz: every target with where it is, what answers it, and its lookalike.
  const quiz = {};
  for (const layer of layers) {
    const q = quizOf(layer);
    const all = q.targets(set, whole.id).map((t) => ({
      id: t.id, answer: t.answer ?? t.id, region: t.region,
      at: t.capital?.at ?? t.at ?? t.anchor, name: q.name(set, t, { typed: true }),
    }));
    for (const t of all) {
      const others = all.filter((u) => u.answer !== t.answer && u.region === t.region);
      t.lookalike = others.sort((a, b) => near(a.at, t.at) - near(b.at, t.at))[0] ?? null;
      // A knack of its own around `skill`; some targets much worse.
      t.knack = clamp(skill + (rnd() - 0.5) * 0.7 - (rnd() < 0.15 ? 0.3 : 0), 0.02, 0.97);
      t.seen = 0;
    }
    quiz[layer] = { all, byId: new Map(all.map((t) => [t.id, t])) };
  }

  const lines = [];
  let seq = 0, roundNo = 0;
  const start = today - days * DAY;
  for (let d = 0; d < days; d++) {
    if (rnd() < 0.2) continue;                       // a day off
    const rounds = 1 + Math.floor(rnd() * 3);
    let clock = start + d * DAY + (8 + rnd() * 12) * 3600000;
    for (let k = 0; k < rounds; k++) {
      const layer = rnd() < 0.45 ? 'location' : pick(layers);
      const scope = rnd() < 0.35 ? whole : pick(set.scopes.filter((s) => s.regions) .concat([whole]));
      const mode = pick(['easy', 'easy', 'normal', 'normal', 'hard']);
      const { qtype } = roundChoice({ layer, qtype: rnd() < 0.5 ? 'locate' : 'name', mode });
      const rules = modeRules(qtype, mode, layer);
      const tries = rules.maxAttempts;
      let targets = quiz[layer].all.filter((t) => !scope.regions || scope.regions.includes(t.region));
      targets = targets.filter(() => rnd() < (targets.length > 30 ? 25 / targets.length : 1)).sort(() => rnd() - 0.5);
      if (!targets.length) continue;
      const round = `r-fake-${++roundNo}`;
      const begun = clock;
      // Several capitals of one country are named in any order: the n-th slot
      // of a country gets a capital named at random from those left.
      const left = new Map();
      for (const t of targets) { if (!left.has(t.answer)) left.set(t.answer, []); left.get(t.answer).push(t.id); }
      for (const ids of left.values()) ids.sort(() => rnd() - 0.5);

      targets.forEach((slot, i) => {
        const named = layer === 'capital' && qtype === 'name' ? quiz[layer].byId.get(left.get(slot.answer).shift()) : slot;
        const t = named;
        const p = clamp(t.knack + (1 - t.knack) * (1 - Math.exp(-t.seen / 12)) + (mode === 'easy' ? 0.08 : mode === 'hard' ? -0.15 : 0), 0.02, 0.98);
        t.seen += 1;
        const base = {
          v: 2, type: 'answer', session, round, set: set.id, layer, qtype, scope: scope.id, mode,
          target: slot.id, tries, first_today: true, left: targets.length - i, tz,
          ...(named.id !== slot.id ? { capital: named.id } : {}),
        };
        const line = (o) => {
          const ms = Math.round((1200 + 9000 * (1 - p) * rnd() + 800 * rnd()) * (qtype === 'name' ? 1.6 : 1));
          clock += ms;
          lines.push({ ...base, seq: ++seq, ts: new Date(clock).toISOString().slice(0, 19) + 'Z', ms,
                       round_ms: Math.round(clock - begun), ...o });
        };
        const typed = (u) => (qtype === 'name' ? { typed: u ? u.name : 'xx' } : {});
        const spot = (u, km) => (layer === 'city' && mode === 'hard' && qtype === 'locate' ? { at: offset(u.at, km, rnd) } : {});
        let right = false;
        for (let a = 1; a <= tries && !right; a++) {
          if (rnd() < (a === 1 ? p : 0.55 + p / 3)) {
            right = true;
            line({ clicked: t.answer, correct: true, attempt: a, ...typed(t), ...spot(t, 10 + rnd() * 60) });
          } else if (a === 1 && rnd() < 0.08) {
            line({ clicked: null, correct: false, attempt: a });           // "I don't know"
            break;
          } else {
            const pool = quiz[layer].all.filter((u) => u.region === t.region && u.answer !== t.answer);
            const other = (rnd() < 0.65 && t.lookalike) || (pool.length ? pick(pool) : null);
            if (layer === 'city' && mode === 'hard' && qtype === 'locate' && (!other || rnd() < 0.5)) {
              line({ clicked: null, correct: false, attempt: a, at: offset(t.at, 120 + rnd() * 700, rnd) });   // nowhere near a city
            } else if (!other || (qtype === 'name' && rnd() < 0.2)) {
              line({ clicked: null, correct: false, attempt: a, typed: 'xx' });   // a word naming nothing (or a click on the sea)
            } else {
              line({ clicked: other.answer, correct: false, attempt: a, ...typed(other), ...spot(other, 20) });
            }
          }
        }
        // Capitals Hard: then place it (a "place" line), right or some way off.
        if (rules.place) {
          const ok = rnd() < 0.4 + p / 2;
          line({ type: 'place', clicked: ok ? t.answer : null, correct: ok, attempt: 1,
                 ...(ok ? {} : { at: offset(t.at, 100 + rnd() * 500, rnd) }) });
        }
      });
      clock += (10 + rnd() * 60) * 60000;
    }
  }
  return lines;
}
