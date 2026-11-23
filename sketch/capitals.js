// Capital markers sketch (2026-11-22): the capitals modes drawn still, with
// the real map and the game's own styles. Round 2 (Tyler): the marker is
// the land's colour with a border edge, medium size; circles plain or with
// a dot (diamond to compare); how a hovered country's capital stands out in
// Easy; and a striped look for the asked country with a blue capital.
// Nothing is answered: the switches redraw the picture.
// ?shape=circle|ringed|diamond&hover=bigger|thicker|both&hoverColour=same|step
//  &asked=fill|stripes&mode=easy|normal|hard|end&region=europe|africa|south-america
//  &theme=light|dark&outlines=on|off&graticule=on|off

import { loadSet, placesInScope, scopeOf, capitalOf } from '../src/sets.js';
import { createMap } from '../src/map.js';
import { viewOf } from '../src/layout.js';
import { drawTicks } from '../src/ticks.js';

const $ = (s) => document.querySelector(s);

const CHOICES = {
  shape: [['circle', 'Circle'], ['ringed', 'Circle with a dot'], ['diamond', 'Diamond']],
  hover: [['bigger', 'Bigger'], ['thicker', 'Thicker edge'], ['both', 'Both']],
  hoverColour: [['same', 'Colour stays'], ['step', 'Colour steps, like the country']],
  asked: [['hover', 'Like a hovered country'], ['fill', 'Blue fill'], ['stripes', 'Stripes and outline, blue capital'],
          ['stripes-plain', 'Stripes, outline on the capital only']],
  mode: [['easy', 'Easy'], ['normal', 'Normal'], ['normal-miss', 'Normal, after a miss'], ['hard', 'Hard, after a miss'], ['end', 'End screen']],
  region: [['europe', 'Europe'], ['africa', 'Africa'], ['south-america', 'South America']],
  theme: [['light', 'Light'], ['dark', 'Dark']],
  outlines: [['on', 'Outlines'], ['off', 'No outlines']],
  graticule: [['on', 'Lat/long lines'], ['off', 'No lines']],
};
const HINT = {
  easy: 'Hover a country: its capital stands out (the hover switches).',
  normal: 'The asked country and its capital (the Asked switch).',
  'normal-miss': 'After a missed name: the asked country and its capital pulse (the Asked switch).',
  hard: 'After a missed placement: the asked country and its capital shown (the Asked switch).',
  end: 'The end screen: answered countries and their capitals in the answer colours.',
};

// Per region: the asked country, and some answered ones (for the colours).
const SCENES = {
  europe: { asked: 'DEU', answered: { FRA: 'tint-1', ESP: 'tint-1', ITA: 'tint-2', POL: 'tint-miss', SWE: 'tint-1' } },
  africa: { asked: 'ETH', answered: { NGA: 'tint-1', EGY: 'tint-1', KEN: 'tint-miss', COD: 'tint-2', ZAF: 'tint-1' } },
  'south-america': { asked: 'PER', answered: { BRA: 'tint-1', ARG: 'tint-miss', COL: 'tint-1' } },
};

const params = new URLSearchParams(location.search);
const DEFAULTS = { shape: 'circle', hover: 'bigger', hoverColour: 'step', asked: 'hover', mode: 'easy',
                   region: 'europe', theme: 'light', outlines: 'on', graticule: 'on' };
const state = {};
for (const [k, list] of Object.entries(CHOICES)) {
  state[k] = list.some(([v]) => v === params.get(k)) ? params.get(k) : DEFAULTS[k];
}

const set = await loadSet('world');
const map = createMap($('#map'), { places: set.places, shapes: set.shapes });
// The asked country's stripes: blue and land, half and half, at 45 degrees.
map.element.insertAdjacentHTML('afterbegin', `<defs>
  <pattern id="asked-stripes" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
    <rect class="stripe-bg" width="6" height="6"></rect><rect class="stripe" width="2" height="6"></rect>
  </pattern></defs>`);
const ticks = () => {
  const hud = $('#hud-tl');
  drawTicks($('#ticks'), map, { top: hud.offsetTop + hud.offsetHeight + 6 });
};
map.onZoom(ticks);
new ResizeObserver(ticks).observe($('#hud-tl'));

// Easy: the hovered country's capital reacts with it (the class "hovered").
let hovered = null;
$('#map').addEventListener('mouseover', (e) => {
  const id = state.mode === 'easy' ? e.target.closest('.place.askable, .dot')?.getAttribute('data-id') : null;
  if (id === hovered) return;
  if (hovered) map.unmark(hovered, 'hovered');
  hovered = id || null;
  if (hovered) map.mark(hovered, 'hovered');
});
$('#map').addEventListener('mouseleave', () => { if (hovered) map.unmark(hovered, 'hovered'); hovered = null; });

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

// Hide the switches to see the whole map (the button, or H).
function fold(on = !$('#sketch-switch').classList.contains('folded')) {
  $('#sketch-switch').classList.toggle('folded', on);
  $('#sketch-fold').textContent = on ? 'Show switches' : 'Hide switches';
}
$('#sketch-fold').onclick = () => fold();
document.addEventListener('keydown', (e) => { if (e.key === 'h' || e.key === 'H') fold(); });

// ----- the picture -----

let drawnRegion = null;
function draw() {
  for (const [k] of Object.entries(CHOICES)) {
    for (const b of document.querySelectorAll(`[data-pick="${k}"] button`)) {
      const on = b.dataset.v === state[k];
      b.classList.toggle('pressed', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  const root = document.documentElement;
  root.dataset.theme = state.theme;
  root.dataset.hover = state.hover;
  root.dataset.hoverColour = state.hoverColour;
  root.dataset.asked = state.asked;
  map.setPointShape(state.shape);
  root.dataset.layer = 'capital';
  if (state.outlines === 'off') root.dataset.outlines = 'off'; else delete root.dataset.outlines;
  if (state.graticule === 'off') root.dataset.graticule = 'off'; else delete root.dataset.graticule;
  document.body.dataset.screen = state.mode === 'end' ? 'end' : 'game';
  if (['normal', 'normal-miss', 'hard'].includes(state.mode)) document.body.dataset.q = 'name';
  else delete document.body.dataset.q;

  const scope = scopeOf(set, state.region);
  const places = placesInScope(set, state.region);
  if (drawnRegion !== state.region) {
    map.setView(viewOf(set, scope, places.map((p) => p.id)));
    drawnRegion = state.region;
  }
  const { asked, answered } = SCENES[state.region];
  const cap = (id) => capitalOf(set, id).name;

  // Marks, as the game would set them for this moment.
  map.clearMarks();
  hovered = null;
  const tint = (ids) => { for (const id of ids) map.mark(id, answered[id]); };
  if (state.mode === 'easy') {
    tint(Object.keys(answered));
    for (const id of Object.keys(answered)) map.mark(id, 'off');
  } else if (state.mode === 'normal' || state.mode === 'normal-miss') {
    tint([Object.keys(answered)[0]]);
    map.mark(asked, 'asked');
    if (state.mode === 'normal-miss') map.mark(asked, 'reveal');
  } else if (state.mode === 'hard') {
    map.mark(asked, 'asked');
    map.mark(asked, 'reveal');
  } else {
    tint(Object.keys(answered));
  }
  const points = state.mode === 'hard' ? [asked]
    : state.mode === 'end' ? [asked, ...Object.keys(answered)]
    : places.map((p) => p.id);
  map.setPoints(points.map((id) => ({ id, lonLat: capitalOf(set, id).at })));

  $('#caption').textContent = `Geography trainer · ${scope.name} · capitals ${state.mode === 'end' ? '(end screen)' : CHOICES.mode.find(([v]) => v === state.mode)[1]}`;
  $('#prompt').innerHTML = state.mode === 'easy' ? `<b>${cap(asked)}</b>: click its country`
    : state.mode === 'normal' ? 'Name this capital'
    : state.mode === 'hard' || state.mode === 'normal-miss' ? `<span class="answer">${cap(asked)}</span>`
    : '';
  $('#feedback').textContent = state.mode === 'hard' ? `Too far. ${cap(asked)} is here: click it to go on.`
    : state.mode === 'normal-miss' ? `You typed Munich. Type ${cap(asked)} to go on.` : '';
  $('#feedback').className = state.mode === 'hard' ? 'reveal' : '';
  $('#sketch-note').textContent = HINT[state.mode];

  const q = new URLSearchParams(state);
  history.replaceState(null, '', '?' + q);
  ticks();
}

draw();
