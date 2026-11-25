// Capital dots sketch (2026-11-25; Tyler: capitals should look like the
// cities, keeping the capitals' behaviour). One map at the game's size that
// flips between looks (keys 1, 2, 3), with the capitals' own behaviour:
//   Easy     every capital shown; hovering a country grows its capital(s);
//            a click paints the country (the "A click" switch)
//   Normal   every capital shown; N asks another country (the last one
//            asked turns green, as only the latest answer is coloured)
//   Hard     after a missed placement: only the asked capital, pulsing,
//            and any painted ones; N for another
//   End      every capital and the painted countries; clicks paint
// Above the map, the dots' sizes side by side, measured from the page.
// ?look=now|proposed|colours&mode=…&region=…&theme=light|dark

import { loadSet, placesInScope, scopeOf } from '../src/sets.js';
import { createMap, pointMark, MAP_SETTINGS } from '../src/map.js';
import { viewOf } from '../src/layout.js';

const $ = (s) => document.querySelector(s);
const root = document.documentElement;
const LOOKS = { now: 'Capitals now', proposed: 'Proposed: the cities’ dots', colours: 'Cities’ colours, capitals’ sizes' };
const NOTES = {
  easy: 'Hover a country: its capital grows. Click to paint it.',
  normal: 'N: ask another country.',
  hard: 'N: another country. Unanswered capitals are hidden, as in the game.',
  end: 'Click to paint a country.',
};

const set = await loadSet('world');
const params = new URLSearchParams(location.search);
const state = {
  look: 'proposed', mode: 'easy', paint: 'tint-1', region: 'europe', theme: 'light', outlines: 'on',
};
for (const k of Object.keys(state)) if (params.get(k)) state[k] = params.get(k);

// Region buttons from the set's scopes.
$('[data-pick="region"]').innerHTML = set.scopes.map((s) => `<button data-value="${s.id}">${s.name}</button>`).join('');

const map = createMap($('#map'), { places: set.places, shapes: set.shapes });
const paints = new Map();   // country id -> tint class (kept across switches)
let asked = null, lastAsked = null, hovered = null;
let targets = [];           // the region's capitals (several for a few countries)
const pointsOf = (cid) => targets.filter((t) => t.answer === cid).map((t) => t.id);

function markCountry(cid, cls, on = true) {
  for (const id of new Set([cid, ...pointsOf(cid)])) (on ? map.mark : map.unmark)(id, cls);
}

function hover(cid) {
  if (state.mode !== 'easy') cid = null;
  if (cid === hovered) return;
  if (hovered) markCountry(hovered, 'hovered', false);
  hovered = cid;
  if (cid) markCountry(cid, 'hovered');
}
$('#map').addEventListener('mouseover', (e) => hover(e.target.closest?.('.place.askable, .dot')?.getAttribute('data-id') ?? null));
$('#map').addEventListener('mouseleave', () => hover(null));

map.onClick((id) => {
  if (!id || !(state.mode === 'easy' || state.mode === 'end') || !targets.some((t) => t.answer === id)) return;
  if (state.paint === 'clear') paints.delete(id); else paints.set(id, state.paint);
  drawMarks();
});

function askAnother() {
  const ids = [...new Set(targets.map((t) => t.answer))].filter((id) => id !== asked);
  lastAsked = asked;
  asked = ids[Math.floor(Math.random() * ids.length)];
  drawMarks();
}

// ----- the map -----

let drawnRegion = null;
function drawMap() {
  const scope = scopeOf(set, state.region);
  if (drawnRegion !== state.region) {
    targets = placesInScope(set, state.region, 'capital');
    map.setView(viewOf(set, scope, set.places.filter((p) => p.askable && (!scope.regions || scope.regions.includes(p.region))).map((p) => p.id)));
    map.setZoomable?.(state.region === 'world');
    drawnRegion = state.region;
    asked = null; lastAsked = null;
    askAnother();
  }
  map.setPoints(targets.map((t) => ({ id: t.id, lonLat: t.capital.at })));
  drawMarks();
}

// Marks as the game sets them in this mode.
function drawMarks() {
  map.clearMarks();
  hovered = null;
  if (state.mode === 'hard') root.dataset.points = 'hidden'; else delete root.dataset.points;
  if (state.mode === 'easy' || state.mode === 'end') {
    for (const [id, cls] of paints) markCountry(id, cls);
  } else {
    if (lastAsked) markCountry(lastAsked, 'tint-1');
    markCountry(asked, 'asked');
    if (state.mode === 'hard') markCountry(asked, 'reveal');
  }
  const cap = targets.find((t) => t.answer === asked)?.capital?.name ?? '';
  $('#map-label').innerHTML = `<b>${LOOKS[state.look]}</b> · ${scopeOf(set, state.region).name}`
    + (state.mode === 'normal' || state.mode === 'hard' ? ` · asked: ${set.byId.get(asked)?.name} (${cap})` : '');
}

// ----- the sizes, side by side -----

const STATES = [
  ['rest', 'At rest', 'var(--map-land)', []],
  ['hovered', 'Its country hovered (Easy)', 'var(--map-land-hover)', ['hovered']],
  ['asked', 'Asked or shown', 'var(--map-land-hover)', ['asked']],
  ['green', 'On a first-try country', 'var(--answer-1)', ['tint-1']],
  ['red', 'On a missed country', 'var(--answer-miss)', ['tint-miss']],
];
const BIG = 7, BOX = 16;   // the magnified view: BOX px of map at BIG times

function dotSvg(cls, bg, scale) {
  const r = MAP_SETTINGS.pointRadius, c = BOX / 2;
  return `<svg width="${BOX * scale}" height="${BOX * scale}" viewBox="0 0 ${BOX} ${BOX}">
    <rect width="${BOX}" height="${BOX}" fill="${bg}"></rect>
    <g class="${['point', ...cls].join(' ')}"><path class="mark" d="${pointMark(MAP_SETTINGS.pointShape, c, c, r)}"></path></g></svg>`;
}

function drawStrip() {
  const head = '<div class="head"></div>' + STATES.map(([, label]) => `<div class="head">${label}</div>`).join('');
  const rows = Object.entries(LOOKS).map(([look, name]) => {
    const cells = STATES.map(([key, , bg, cls]) => `<div class="cellbox" data-look="${look}" data-state="${key}">
        ${dotSvg(cls, bg, BIG)}<div class="real">${dotSvg(cls, bg, 1)}<span class="num"></span></div></div>`).join('');
    return `<div class="look${look === state.look ? ' on' : ''}"><b>${name}</b></div>${cells}`;
  }).join('');
  $('#strip').innerHTML = head + rows;
  setTimeout(measure, 250);   // after the 90 ms grow
}

// The width across each real-size dot, its edge included (the bounding box
// of the mark under its CSS scale, plus the stroke's outer half each side).
function measure() {
  for (const box of document.querySelectorAll('.cellbox')) {
    const mark = box.querySelector('.real svg .mark');
    const w = mark.getBoundingClientRect().width;
    const scale = w / mark.getBBox().width;
    const stroke = parseFloat(getComputedStyle(mark).strokeWidth) * scale;
    box.querySelector('.num').innerHTML = `${(w + stroke).toFixed(1)} px <small>(${w.toFixed(1)} inside)</small>`;
  }
}

// ----- switches -----

function draw() {
  for (const seg of document.querySelectorAll('[data-pick]')) {
    for (const b of seg.querySelectorAll('button')) {
      const on = b.dataset.value === state[seg.dataset.pick];
      b.classList.toggle('pressed', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  root.dataset.theme = state.theme;
  if (state.outlines === 'off') root.dataset.outlines = 'off'; else delete root.dataset.outlines;
  $('#map').dataset.look = state.look;
  $('#paint-row').hidden = !(state.mode === 'easy' || state.mode === 'end');
  $('#mode-note').textContent = NOTES[state.mode];
  // Normal and Hard are typing rounds: countries don't react to the mouse.
  if (state.mode === 'normal' || state.mode === 'hard') document.body.dataset.q = 'name'; else delete document.body.dataset.q;
  drawMap();
  drawStrip();
  history.replaceState(null, '', '?' + new URLSearchParams({ look: state.look, mode: state.mode, region: state.region, theme: state.theme }));
}

for (const seg of document.querySelectorAll('[data-pick]')) {
  for (const b of seg.querySelectorAll('button')) b.onclick = () => { state[seg.dataset.pick] = b.dataset.value; draw(); };
}
$('#fill').onclick = () => {
  const ids = [...new Set(targets.map((t) => t.answer))];
  const kinds = ['tint-1', 'tint-1', 'tint-1', 'tint-2', 'tint-miss'];
  for (const id of ids) if (Math.random() < 0.5) paints.set(id, kinds[Math.floor(Math.random() * kinds.length)]);
  drawMarks();
};
$('#clear').onclick = () => { paints.clear(); drawMarks(); };
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const look = { 1: 'now', 2: 'proposed', 3: 'colours' }[e.key];
  if (look) { state.look = look; draw(); }
  if ((e.key === 'n' || e.key === 'N') && (state.mode === 'normal' || state.mode === 'hard')) askAnother();
});

draw();
