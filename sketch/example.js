// A small game screen, partway through a round, for sketch/screens-3.html and
// sketch/settings.html. It is the real game page in a frame: a real round is
// started, fast-forwarded with the game's own rules (src/game.js), then drawn
// by the page itself. Nothing is saved: the moves never go through the page's
// saving, and the frame's requests to write the log are stopped as well.
import { click, skip, current } from '../src/game.js';
import { answerId } from '../src/questions.js';
import { applySettings, loadSettings } from '../src/settings.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The question asked, and the answer just before it (the one Normal and Hard
// still show): places nearly everyone knows. PLACEHOLDERS for Tyler.
const ASKED = {
  world: ['BRA', 'USA'], africa: ['EGY', 'ZAF'], asia: ['IND', 'CHN'], europe: ['FRA', 'ESP'],
  'north-america': ['USA', 'CAN'], 'south-america': ['BRA', 'ARG'], oceania: ['AUS', 'NZL'], all: ['US-TX', 'US-CA'],
};
const ASKED_CITY = {
  world: ['city:london', 'city:new-york'], africa: ['city:cairo', 'city:lagos'], asia: ['city:tokyo', 'city:beijing'],
  europe: ['city:paris', 'city:london'], 'north-america': ['city:new-york', 'city:los-angeles'],
  'south-america': ['city:rio-de-janeiro', 'city:buenos-aires'], oceania: ['city:sydney', 'city:melbourne'],
};
const SHARE = 0.45;   // how far into the round
const hash = (s) => [...s].reduce((a, c) => (Math.imul(a ^ c.charCodeAt(0), 16777619)) >>> 0, 2166136261);

const latest = new WeakMap();   // frame -> the newest request, so an older one stops
export async function drawExample(frame, { set = 'world', scope = 'europe', layer = 'location', qtype = 'locate', mode = 'normal' } = {}) {
  const me = {};
  latest.set(frame, me);
  const stale = () => latest.get(frame) !== me || !frame.isConnected;
  const src = new URL(`../index.html?set=${set}`, import.meta.url).href;
  if (frame.dataset.set !== set) { frame.dataset.set = set; frame.src = src; }
  const ready = () => frame.contentWindow?.location.href === src && frame.contentWindow.geo;
  for (let i = 0; i < 600 && !ready(); i++) { await wait(40); if (stale()) return; }
  if (!ready()) return;
  const W = frame.contentWindow, D = frame.contentDocument, g = W.geo;
  if (!W.exampleReady) {
    W.exampleReady = true;
    const real = W.fetch.bind(W);
    W.fetch = (url, o) => (o?.method === 'POST' ? Promise.resolve(new W.Response('{"written":0}')) : real(url, o));
    W.navigator.sendBeacon = () => true;
    // Hard: the last answer held halfway through its fade.
    D.head.append(Object.assign(D.createElement('style'), { textContent: `
      :root[data-map="plain"] .place.faded.tint-1 { fill: color-mix(in oklab, var(--answer-1) 45%, var(--map-land)) !important; }
      :root[data-map="plain"] :is(.dot, .point).faded.tint-1 .mark { fill: var(--answer-1) !important; opacity: 0.5 !important; }
      /* Dots bigger, so their colours show in the small picture; edges as thin as in a round. */
      :root { --map-point-size: 1.9 !important; --map-point-big: 2.9 !important; }
      .place.ex-hover:not(.tint-1, .tint-2, .tint-3, .tint-miss) { fill: var(--map-land-hover); }` }));
  }
  applySettings(loadSettings(), D.documentElement);
  g.startRound(scope, null, mode, qtype, layer);
  const round = g.round, q = round.queue, now = W.performance.now();
  const [askId, lastId] = (layer === 'city' ? ASKED_CITY : ASKED)[scope] ?? [];
  const ask = q.find((t) => t.id === askId) ?? q[0];
  const last = q.find((t) => t.id === lastId && t !== ask) ?? q.find((t) => t !== ask);
  const rest = q.filter((t) => t !== ask && t !== last).sort((a, b) => hash(a.id) - hash(b.id));
  const n = Math.max(0, Math.round(q.length * SHARE) - 1);
  round.queue.splice(0, q.length, ...rest.slice(0, n), last, ask, ...rest.slice(n));
  const wrong = answerId(rest.at(-1) ?? ask);
  for (let i = 0; i <= n; i++) {
    const t = current(round);
    const roll = t === last ? 12 : hash(t.id + '!') % 13;   // 0: missed, 1 and 2: 2nd try, 3: 3rd try where there is one
    if (roll < (round.settings.maxAttempts > 2 ? 4 : 3)) for (let k = roll === 0 ? round.settings.maxAttempts : roll === 3 ? 2 : 1; k > 0; k--) click(round, wrong, now);
    round.chosen[t.id] = t.capitalIndex ?? 0;
    for (let k = 0; k < 4 && current(round) === t; k++) click(round, answerId(t), now);
  }
  // Have the page draw it: one more move, taken back with its own Undo.
  skip(round, now);
  D.querySelector('#undo').disabled = false;
  D.querySelector('#undo').click();
  D.querySelector('#feedback').textContent = '';
  // The clock, held where a round this far along would be.
  const secs = Math.round((n + 1) * 3.4);
  D.querySelector('#timer').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  for (let i = W.setInterval(() => {}, 1e6); i > 0; i--) W.clearInterval(i);
  D.querySelectorAll('.ex-hover').forEach((e) => e.classList.remove('ex-hover'));
  // Clicking on the map: the mouse over the one asked. Typing: half a name.
  const spot = g.map.project(ask.capital?.at ?? ask.at ?? ask.anchor);
  const onMap = layer !== 'flag', typed = qtype === 'name' || (layer === 'capital' && mode !== 'easy');
  D.querySelector('#answer').value = '';
  if (typed) D.querySelector('#answer').value = (layer === 'capital' ? ask.capital?.name ?? ask.name : ask.name).slice(0, 3);
  D.activeElement?.blur();
  const r = D.querySelector('#map').getBoundingClientRect();
  if (typed || (onMap && !spot)) return { pointer: null };
  let at = spot && [r.left + spot[0], r.top + spot[1]];
  if (!onMap) {
    const cell = D.querySelector(`.flag-cell[data-id="${ask.id}"]`);
    cell?.scrollIntoView({ block: 'center' });
    const c = cell?.getBoundingClientRect();
    if (!c) return { pointer: null };
    at = [c.left + c.width * 0.6, c.top + c.height * 0.55];
  }
  if (onMap && !round.settings.placeKm) D.querySelector(`#map .place[data-id="${answerId(ask)}"]`)?.classList.add('ex-hover');
  D.querySelector('#map').dispatchEvent(new W.MouseEvent('mousemove', { bubbles: true, clientX: at[0], clientY: at[1] }));
  return { pointer: at };
}
