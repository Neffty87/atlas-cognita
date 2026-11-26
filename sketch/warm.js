// Warm paper sketch (2026-11-26): warm light schemes with a softer, more
// yellow paper, on a still round screen (the real map and app.css).
// A scheme replaces the palette's raw colours only, the names the light
// roles in tokens.css are built from:
//   --grey-f6 paper, sea, dot inside   --grey-e4 land     --grey-d5 land hovered
//   --grey-ed territories              --grey-9a borders  --grey-da lat/long lines
//   --grey-c8 interface lines          --grey-2b ink      --grey-6e quiet ink
//   --grey-5c dot edge                 --white            --grey-14 near-black
// so the roles, the settings and Hard's plain map behave as in the game.
// All values were made in OKLCH: one hue per scheme, paper and land at the
// game's lightness, chroma rising from A to C; ink a warm brown-black.
// ?paper=now|cream|manila|butter|atlas&answers=radix|warm|earthy&screen=easy|hard|end

import { loadSet, placesInScope, scopeOf } from '../src/sets.js';
import { createMap } from '../src/map.js';
import { viewOf, mainShapes } from '../src/layout.js';
import { drawTicks } from '../src/ticks.js';

const $ = (s) => document.querySelector(s);
const root = document.documentElement;

const ROLE = {
  'grey-f6': 'paper / sea', 'grey-e4': 'land', 'grey-d5': 'land hovered', 'grey-ed': 'territories',
  'grey-9a': 'borders', 'grey-da': 'lat/long lines', 'grey-c8': 'interface lines', 'grey-2b': 'ink',
  'grey-6e': 'quiet ink', 'grey-5c': 'dot edge', 'white': 'white', 'grey-14': 'near-black',
};

const PAPERS = {
  now: {
    label: 'Now (neutral)',
    note: "The game today: neutral greys, for comparison.",
    colours: {
      'grey-f6': '#f6f6f6', 'grey-e4': '#e4e4e4', 'grey-d5': '#d5d5d5', 'grey-ed': '#ededed',
      'grey-9a': '#9a9a9a', 'grey-da': '#dadada', 'grey-c8': '#c8c8c8', 'grey-2b': '#2b2b2b',
      'grey-6e': '#6e6e6e', 'grey-5c': '#5c5c5c', 'white': '#ffffff', 'grey-14': '#141414',
    },
    keep: true,   // the game's own values: nothing overridden
  },
  cream: {
    label: 'A · Cream',
    note: 'A: the faintest warmth. Off-white paper with a touch of yellow, land a step darker in the same hue, a brown-black ink. Reads as "warm white" more than "yellow".',
    colours: {
      'grey-f6': '#f8f4e8', 'grey-e4': '#e8e3d4', 'grey-d5': '#dcd6c6', 'grey-ed': '#f0ebde',
      'grey-9a': '#9d988c', 'grey-da': '#e0dbcd', 'grey-c8': '#ccc7ba', 'grey-2b': '#342c24',
      'grey-6e': '#756a5c', 'grey-5c': '#65584b', 'white': '#fdfcf8', 'grey-14': '#18130d',
    },
  },
  manila: {
    label: 'B · Manila',
    note: 'B: a soft yellow paper, like a manila folder or an old index card. About twice A\'s colour; land and lines follow it.',
    colours: {
      'grey-f6': '#f8f1db', 'grey-e4': '#eae0c4', 'grey-d5': '#ddd3b4', 'grey-ed': '#f1e9cf',
      'grey-9a': '#a09880', 'grey-da': '#e1d8bd', 'grey-c8': '#d0c7ad', 'grey-2b': '#352c22',
      'grey-6e': '#776a58', 'grey-5c': '#675847', 'white': '#fffcf4', 'grey-14': '#19120b',
    },
  },
  butter: {
    label: 'C · Butter',
    note: 'C: clearly yellow, leaning a little greener: legal-pad or butter paper. The most colour of the four; the land turns straw.',
    colours: {
      'grey-f6': '#f9f1ce', 'grey-e4': '#eae1b3', 'grey-d5': '#ded3a2', 'grey-ed': '#f1e9c1',
      'grey-9a': '#a19973', 'grey-da': '#e2d8ad', 'grey-c8': '#d1c89f', 'grey-2b': '#352c20',
      'grey-6e': '#776a55', 'grey-5c': '#675843', 'white': '#fffcf0', 'grey-14': '#19130a',
    },
  },
  atlas: {
    label: 'D · Old atlas',
    note: 'D: B\'s paper, but the land a warmer ochre/tan than the paper, so land and sea part more by hue than by lightness; sepia ink. The most "printed map" of the four.',
    colours: {
      'grey-f6': '#f9efdb', 'grey-e4': '#f2ddb9', 'grey-d5': '#e7cfa9', 'grey-ed': '#f1e7d0',
      'grey-9a': '#a89678', 'grey-da': '#e2d6be', 'grey-c8': '#d1c6af', 'grey-2b': '#3a2a1d',
      'grey-6e': '#7e6751', 'grey-5c': '#6f553f', 'white': '#fffbf4', 'grey-14': '#1c1108',
    },
  },
};

// Answer hues. The 2nd and 3rd tries' reds are made from --red in tokens.css,
// so they follow. Radix is the game's.
const ANSWERS = {
  radix: { label: 'Radix (now)', colours: { green: '#46a758', red: '#e5484d', blue: '#0090ff' }, keep: true,
    note: 'Radix green / red / blue, as in the game.' },
  warm: { label: 'Warm', colours: { green: '#5d9847', red: '#d0513b', blue: '#2b74bd' },
    note: 'A touch warmer and quieter: a leafier green, a vermilion red, a deeper ink blue.' },
  earthy: { label: 'Earthy', colours: { green: '#6d8c4d', red: '#b85637', blue: '#37719f' },
    note: 'Map-printer colours: moss green, terracotta red, slate blue. Softest on the paper, least punchy.' },
};

const SCREENS = { easy: 'Round, Easy', hard: 'Round, Hard (plain land)', end: 'Round done' };
const CHOICES = {
  paper: Object.entries(PAPERS).map(([v, p]) => [v, p.label]),
  answers: Object.entries(ANSWERS).map(([v, a]) => [v, a.label]),
  screen: Object.entries(SCREENS),
  dots: [['off', 'No dots'], ['on', 'City dots']],
  outlines: [['on', 'Outlines'], ['off', 'Gaps']],
};

const params = new URLSearchParams(location.search);
const state = {};
for (const [k, list] of Object.entries(CHOICES)) {
  state[k] = list.some(([v]) => v === params.get(k)) ? params.get(k) : list[k === 'paper' ? 2 : 0][0];
}

// ----- the map -----

const set = await loadSet('world');
const scope = scopeOf(set, 'europe');
const map = createMap($('#map'), { places: set.places, shapes: mainShapes(set), lakes: set.lakes });
map.setView(viewOf(set, scope, placesInScope(set, 'europe').map((p) => p.id)));
const cities = placesInScope(set, 'europe', 'city').map((c) => ({ id: c.id, lonLat: c.at }));
const ticks = () => {
  const hud = $('#hud-tl');
  drawTicks($('#ticks'), map, { top: hud.offsetTop + hud.offsetHeight + 6 });
};
map.onZoom(ticks);
new ResizeObserver(ticks).observe($('#hud-tl'));

// A round in progress: every outcome on screen at once.
const ANSWERED = [
  ['FRA', 'tint-1'], ['ESP', 'tint-1'], ['ITA', 'tint-1'], ['GBR', 'tint-1'], ['SWE', 'tint-1'],
  ['POL', 'tint-2'], ['ROU', 'tint-1'], ['HUN', 'tint-3'], ['NOR', 'tint-1'], ['FIN', 'tint-1'],
  ['GRC', 'tint-1'], ['BGR', 'tint-miss'], ['PRT', 'tint-1'], ['UKR', 'tint-2'], ['IRL', 'tint-1'],
];
const MISSES = [
  ['Bulgaria', 'miss', 'missed'], ['Hungary', 3, '3 tries'], ['Poland', 2, '2 tries'],
  ['Ukraine', 2, '2 tries'], ['Slovakia', 2, 'clicked for Slovenia'], ['Moldova', 'miss', 'missed'],
];

function marks() {
  map.clearMarks();
  map.setPoints(state.dots === 'on' ? cities : []);
  const shown = state.screen === 'hard' ? ANSWERED.slice(-1) : ANSWERED;
  for (const [id, cls] of shown) map.mark(id, cls);
  if (state.screen !== 'end') map.mark('DEU', 'reveal');
  if (state.dots === 'on' && state.screen !== 'end') map.mark('city:paris', 'hovered');
}

function screen() {
  const end = state.screen === 'end';
  document.body.dataset.screen = end ? 'end' : 'game';
  $('#end').hidden = !end;
  $('#hud').hidden = end;
  $('#mode-tag').textContent = state.screen === 'hard' ? 'Hard' : 'Easy';
  $('#prompt').innerHTML = 'Click on <b>Germany</b>';
  const f = $('#feedback');
  f.textContent = "That's Poland. Germany is in Western Europe.";
  f.className = 'reveal';
  $('#misses').innerHTML = MISSES.map(([name, t, note]) =>
    `<li><span class="tint-swatch tint-${t}"></span>${name} <span class="muted">${note}</span></li>`).join('');
  if (state.screen === 'hard') root.dataset.map = 'plain'; else delete root.dataset.map;
  if (state.dots === 'on') root.dataset.layer = 'city'; else delete root.dataset.layer;
  if (state.outlines === 'off') root.dataset.outlines = 'off'; else delete root.dataset.outlines;
}

// ----- the colours -----

function colours() {
  for (const scheme of [PAPERS.now, ANSWERS.radix]) {
    for (const name of Object.keys(scheme.colours)) root.style.removeProperty('--' + name);
  }
  for (const scheme of [PAPERS[state.paper], ANSWERS[state.answers]]) {
    if (scheme.keep) continue;
    for (const [name, value] of Object.entries(scheme.colours)) root.style.setProperty('--' + name, value);
  }
  const p = PAPERS[state.paper];
  $('#sketch-note').textContent = `${p.note} ${ANSWERS[state.answers].note}`;
  const a = ANSWERS[state.answers].colours;
  const sw = (value, label) => `<span class="sw"><i style="background:${value}"></i>${label} <code>${value}</code></span>`;
  $('#swatches').innerHTML = Object.entries(p.colours).map(([k, v]) => sw(v, ROLE[k])).join('')
    + sw(a.green, 'first try') + sw(a.red, 'missed') + sw(a.blue, 'look here');
}

// ----- the switches -----

for (const [k, list] of Object.entries(CHOICES)) {
  const seg = document.querySelector(`[data-pick="${k}"]`);
  for (const [v, label] of list) {
    const b = document.createElement('button');
    b.textContent = label;
    b.dataset.v = v;
    b.onclick = () => { state[k] = v; draw(); };
    seg.append(b);
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') $('#sketch-switch').hidden = !$('#sketch-switch').hidden;
  const i = Number(e.key) - 1;
  const papers = Object.keys(PAPERS);
  if (i >= 0 && i < papers.length) { state.paper = papers[i]; draw(); }
});

function draw() {
  screen();
  colours();
  marks();
  requestAnimationFrame(ticks);
  for (const b of document.querySelectorAll('#sketch-switch [data-pick] button')) {
    const on = state[b.parentElement.dataset.pick] === b.dataset.v;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
  }
  history.replaceState(null, '', '?' + new URLSearchParams(state));
}

draw();
