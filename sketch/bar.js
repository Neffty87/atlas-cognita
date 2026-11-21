// Bottom bar sketch (2026-11-21): the round screen drawn still, with the
// real map and the game's own styles, and four bars to compare in click
// and typing rounds. Nothing here plays: the switches redraw the picture.
// ?bar=now|a|b|c&q=locate|name&mode=easy|normal|hard&moment=asking|wrong|missed

import { loadSet, placesInScope, scopeOf, pinSpots } from '../src/sets.js';
import { createMap } from '../src/map.js';
import { viewOf } from '../src/layout.js';
import { drawTicks } from '../src/ticks.js';

const $ = (s) => document.querySelector(s);

const CHOICES = {
  bar: [['now', 'Today'], ['a', 'A: Quiet'], ['b', 'B: Box in the middle'], ['c', 'C: Box and keys only']],
  q: [['locate', 'Click'], ['name', 'Type']],
  mode: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']],
  moment: [['asking', 'Typing'], ['wrong', 'After a wrong answer'], ['missed', 'After a miss']],
};
const NOTES = {
  now: "Today's bar.",
  a: 'A: no lat/long, no first-try counter; tries as squares that fill as they are used.',
  b: 'B: the box wider, in the middle; one "Alt+" for the keys, shorter words. No lat/long, no first-try counter.',
  c: 'C: the bar holds only the box and the keys; mode, tries and time move under the progress number.',
};
const TRIES = { easy: 3, normal: 2, hard: 2 };
const MODE = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

const params = new URLSearchParams(location.search);
const state = {};
for (const [k, list] of Object.entries(CHOICES)) {
  state[k] = list.some(([v]) => v === params.get(k)) ? params.get(k) : list[k === 'bar' ? 1 : k === 'q' ? 1 : 0][0];
}
if (!params.get('mode')) state.mode = 'normal';

const set = await loadSet('world');
const scope = scopeOf(set, 'europe');
const map = createMap($('#map'), { places: set.places, shapes: set.shapes });
map.setView(viewOf(set, scope, placesInScope(set, 'europe').map((p) => p.id)));
const ticks = () => {
  const hud = $('#hud-tl');
  drawTicks($('#ticks'), map, { top: hud.offsetTop + hud.offsetHeight + 6 });
};
map.onZoom(ticks);
new ResizeObserver(ticks).observe($('#hud-tl'));

const ASKED = 'DEU';
const asked = set.byId.get(ASKED);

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

// ----- the picture -----

const key = (k, text, { typing, short = false, disabled = false, id = '' } = {}) => {
  const name = k.length === 1 ? k.toUpperCase() : k;
  const shown = short ? name : typing && k.length === 1 ? 'Alt+' + name : name;
  return `<button ${id ? `id="${id}"` : ''} ${disabled ? 'disabled' : ''}><kbd>${shown}</kbd>${text}</button>`;
};

function tries(used, max) {
  return `<span class="tries" title="${used} of ${max} tries used">${
    Array.from({ length: max }, (_, i) => `<i class="${i < used ? 'used' : ''}"></i>`).join('')}</span>`;
}

function bar() {
  const typing = state.q === 'name';
  const max = TRIES[state.mode];
  const used = state.moment === 'asking' ? 0 : state.moment === 'wrong' ? 1 : max;
  const tag = `<span id="mode-tag">${typing ? 'Type · ' : ''}${MODE[state.mode]}</span>`;
  const typed = state.moment === 'asking' ? 'Germ' : '';
  const box = (cls = '') => (typing
    ? `<input id="answer" class="${cls}" type="text" value="${typed}" placeholder="Name, then Enter" aria-label="Country name">` : '');
  const attempts = state.moment === 'missed' ? '' : `try ${used + 1} of ${max}`;
  const score = '<span id="score">first try: 9/11 (82%)</span>';
  const timer = '<span id="timer">1:42</span>';
  const coords = '<span id="coords">51.3°N  10.4°E</span>';
  const keys = [
    key('z', 'Undo', { typing }), key('d', "I don't know", { typing, disabled: state.moment === 'missed' }),
    key('p', 'Pause', { typing }), key('Esc', 'Menu', { typing }),
  ].join('');
  $('#hud-status').innerHTML = '';
  switch (state.bar) {
    case 'now':
      return `${tag}${box()}<span id="attempts">${attempts}</span>${score}${timer}${coords}<span id="keys">${keys}</span>`;
    case 'a':
      return `${tag}${box()}${tries(used, max)}${timer}<span id="keys" class="push">${keys}</span>`;
    case 'b': {
      const short = (k, text, dis) => key(k, text, { typing, short: true, disabled: dis });
      const group = `<span class="key-group">${typing ? '<span class="lead">Alt+</span>' : ''}${
        short('z', 'undo')}<span class="dotsep">·</span>${short('d', "don't know", state.moment === 'missed')}<span class="dotsep">·</span>${
        short('p', 'pause')}</span>${short('Esc', 'menu')}`;
      return `${tag}${tries(used, max)}${box('middle')}${timer}<span id="keys" class="compact${typing ? '' : ' push'}">${group}</span>`;
    }
    case 'c':
      $('#hud-status').innerHTML = `<span class="tag">${typing ? 'Type · ' : ''}${MODE[state.mode]}</span>${tries(used, max)}<span>1:42</span>`;
      return `${box('wide')}<span id="keys" class="push">${keys}</span>`;
  }
  return '';
}

function hud() {
  const typing = state.q === 'name';
  const hard = state.mode === 'hard';
  let prompt, feedback = '', cls = '';
  if (!typing) {
    prompt = `Click on <b>${asked.name}</b>`;
    if (state.moment === 'wrong') { feedback = "That's Poland."; cls = 'wrong'; }
    if (state.moment === 'missed') { feedback = `That's Poland. ${asked.name} is in Western Europe.`; cls = 'reveal'; }
  } else if (state.moment === 'missed') {
    prompt = `<span class="answer">${asked.name}</span>`;
    feedback = `You typed Poland. Type ${asked.name} to go on.`;
  } else {
    prompt = hard ? 'Name the country at the pin' : 'Name this country';
    if (state.moment === 'wrong') { feedback = "That's Poland."; cls = 'wrong'; }
  }
  $('#prompt').innerHTML = prompt;
  const f = $('#feedback');
  f.textContent = feedback;
  f.className = cls;
}

// The map as it would be at this point in a round: a few answered places
// coloured (all in Easy, the latest in Normal, none in typing Hard), the
// asked place blue in typing Easy / Normal, a pin in typing Hard.
function marks() {
  const typing = state.q === 'name';
  const hard = state.mode === 'hard';
  map.clearMarks();
  map.setPin(null);
  const answered = [['FRA', 'tint-1'], ['ESP', 'tint-2'], ['ITA', 'tint-1'], ['POL', 'tint-1']];
  const shown = state.mode === 'easy' ? answered : typing && hard ? [] : answered.slice(-1);
  for (const [id, cls] of shown) map.mark(id, cls);
  if (state.moment === 'wrong') map.mark('POL', 'wrong');
  if (typing && hard) {
    const spots = pinSpots(set, ASKED);
    map.setPin(spots[0]);
    if (state.moment === 'missed') map.mark(ASKED, 'reveal');
  } else if (typing) {
    map.mark(ASKED, state.moment === 'missed' ? 'reveal' : 'asked');
  } else if (state.moment === 'missed') {
    map.mark(ASKED, 'reveal');
  }
}

function draw() {
  const typing = state.q === 'name';
  document.documentElement.dataset.map = state.mode === 'hard' ? 'plain' : '';
  if (state.mode !== 'hard') delete document.documentElement.dataset.map;
  if (typing) document.body.dataset.q = 'name'; else delete document.body.dataset.q;
  document.documentElement.dataset.sketchBar = state.bar;
  $('#bar').innerHTML = bar();
  hud();
  marks();
  ticks();
  for (const b of document.querySelectorAll('#sketch-switch button')) {
    const on = state[b.parentElement.dataset.pick] === b.dataset.v;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
  }
  $('#sketch-note').textContent = NOTES[state.bar];
  history.replaceState(null, '', '?' + new URLSearchParams(state));
}

draw();
