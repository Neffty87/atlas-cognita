// The example: a small picture of the game partway through a round, beside the
// menu (src/menu.js) and on the settings page (src/settings-page.js). Tyler,
// 2026-12-23: shown mid-round, so the difference in what gets coloured shows,
// and asking places everyone knows.
//
// The picture is the game page itself in a frame (index.html?example), so it
// can't drift from a real round. In that mode main.js reads and saves no
// answers, has no menu, takes no focus and doesn't run the clock; it only
// draws the round it is asked for (geo.example). The round is played ahead
// here with the game's own rules (partway).

import { click, current } from './game.js';
import { answerId } from './questions.js';

const SIZE = [1120, 640];   // px: the small screen's own size (the picture is this, scaled)
const SHARE = 0.45;         // how far into the round
const SECONDS_EACH = 3.4;   // what the clock says: so long per question

// What each region's picture asks, and the answer just before it (the one
// Normal and Hard still show). Placeholders (Tyler's call).
const ASKED = {
  world: ['BRA', 'USA'], africa: ['EGY', 'ZAF'], asia: ['IND', 'CHN'], europe: ['FRA', 'ESP'],
  'north-america': ['USA', 'CAN'], 'south-america': ['BRA', 'ARG'], oceania: ['AUS', 'NZL'], all: ['US-TX', 'US-CA'],
};
const ASKED_CITY = {
  world: ['city:london', 'city:new-york'], africa: ['city:cairo', 'city:lagos'], asia: ['city:tokyo', 'city:beijing'],
  europe: ['city:paris', 'city:london'], 'north-america': ['city:new-york', 'city:los-angeles'],
  'south-america': ['city:rio-de-janeiro', 'city:buenos-aires'], oceania: ['city:sydney', 'city:melbourne'],
};

// World typing rounds zoom in on the place asked, so there the answer before
// it is a neighbour, still in view.
const NEIGHBOUR = { BRA: 'ARG', 'city:london': 'city:paris' };

// A fixed number for a name, so a picture looks the same every time.
export const fixed = (s) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

// Plays a fresh round ahead to about halfway: most answers right first time,
// a few on a later try, a few missed. Gives the target now being asked.
export function partway(round, now) {
  const q = round.queue;
  let [askId, lastId] = (round.question.layer === 'city' ? ASKED_CITY : ASKED)[round.scope] ?? [];
  if (round.question.typed && round.scope === 'world') lastId = NEIGHBOUR[askId] ?? lastId;
  const ask = q.find((t) => answerId(t) === askId) ?? q[0];
  const last = q.find((t) => t !== ask && answerId(t) === lastId) ?? q.find((t) => t !== ask);
  const rest = q.filter((t) => t !== ask && t !== last).sort((a, b) => fixed(a.id) - fixed(b.id));
  const before = Math.max(0, Math.round(q.length * SHARE) - 1);
  round.queue = [...rest.slice(0, before), last, ask, ...rest.slice(before)].filter(Boolean);
  round.chosen ??= {};
  const wrong = answerId(rest.at(-1) ?? ask);
  const tries = round.settings.maxAttempts;
  while (current(round) && current(round) !== ask) {
    const t = current(round);
    const roll = t === last ? 12 : fixed(t.id + '!') % 13;   // 0: missed; 1, 2: 2nd try; 3: 3rd try, where there is one
    const misses = roll === 0 ? tries : roll < 3 ? 1 : roll === 3 && tries > 2 ? 2 : 0;
    for (let i = 0; i < misses; i++) click(round, wrong, now);
    round.chosen[t.id] = t.capitalIndex ?? 0;
    for (let i = 0; i < 4 && current(round) === t; i++) click(round, answerId(t), now);   // named, shown, placed
    if (current(round) === t) break;   // can't happen; never hang the page
  }
  round.startedAt = now - Math.round(round.index * SECONDS_EACH) * 1000;
  return ask;
}

// The picture, in `shot` (.shot in app.css). show() takes a round's choice:
// { set, scope, layer, qtype, mode }. One frame per map set, made when first
// needed and kept, so changing the choice redraws at once.
export function createExample(shot) {
  const frames = {};
  let asked = 0;
  const fit = () => { shot.style.setProperty('--shot-scale', shot.clientWidth / SIZE[0]); };
  new ResizeObserver(fit).observe(shot);
  fit();

  async function started(frame) {
    for (let i = 0; i < 800 && frame.isConnected; i++) {
      try { if (frame.contentWindow.geo?.example) return frame.contentWindow.geo; } catch { return null; }
      await new Promise((r) => setTimeout(r, 25));
    }
    return null;
  }
  function frameFor(set) {
    if (!frames[set]) {
      const frame = document.createElement('iframe');
      frame.src = new URL(`../index.html?example&set=${encodeURIComponent(set)}`, import.meta.url).href;
      frame.title = 'Example of a round';
      frame.tabIndex = -1;
      frame.inert = true;
      frame.setAttribute('aria-hidden', 'true');
      [frame.width, frame.height] = SIZE;
      shot.append(frame);
      frames[set] = { frame, game: started(frame) };
    }
    return frames[set];
  }
  return {
    async show({ set, ...choice }) {
      const mine = ++asked;
      const { frame, game } = frameFor(set);
      const geo = await game;
      if (mine !== asked || !geo) return;   // another choice since, or it never loaded
      frame.getBoundingClientRect();        // (it may have been hidden: its size comes back first)
      geo.example(choice);
      for (const f of Object.values(frames)) f.frame.classList.toggle('on', f.frame === frame);
    },
  };
}
