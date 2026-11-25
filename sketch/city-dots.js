// Sketch (2026-11-25): the Cities dots compared on small maps of Western
// Europe at about the game's scale, drawn by the real map and styled by the
// real app.css. Each map overrides only the dot's colours: --map-city (the
// inside), --map-city-ring (the edge), --map-city-hover (the inside of the
// city that grows under the mouse). Three tests (the Test switch):
//   1  edge: lighter (land + ink) against darker (land + near-black), each a
//      step less and more visible (round 1 of this sketch)
//   2  dark map: the darker edge across, the inside down, each from the
//      game's current value to more visible (Tyler: between current and a
//      touch more visible; try the inside too)
//   3  light map: which way the dots go from the land: darker and darker on
//      hover, lighter and lighter (Tyler's pick, now in the game), or a mix;
//      the Edge switch gives each at the current edge or a more visible one
//   4  light map, lighter dots: the edge across (a touch less, current, a
//      touch more visible), the inside down (current, then lighter)
// "Show hovered" grows Paris on every map at once, to compare that look.

import { loadSet, placesInScope, scopeOf } from '../src/sets.js';
import { createMap } from '../src/map.js';

const HIT_PX = 30;   // as the game (CITY_HIT_PX)
const mixInk = (land) => `color-mix(in oklab, var(--map-land) ${land}%, var(--ink))`;
const mixBlack = (land) => `color-mix(in oklab, var(--map-land) ${land}%, var(--grey-14))`;
const mixWhite = (land) => `color-mix(in oklab, var(--map-land) ${land}%, var(--white))`;
// The game's values (tokens.css). Dark: inside land 80% + ink (Tyler, test 2,
// inside +1), hovered 18 points lighter. Light: land 50% + white, hovered white.
const NOW = { inside: 80, edge: 55, hoverStep: 18, lightInside: 50, lightEdge: 62 };

const TESTS = {
  1: {
    title: 'Edge: lighter against darker',
    theme: 'dark', columns: 3,
    note: 'Rows: the edge mixed from the land and ink (lighter on the dark map) or near-black (darker in both themes). Columns: a step less visible, the current mix, a step more visible. The inside is the game\'s.',
    cells: () => [
      ...[[68, 'A step less visible'], [55, 'Current'], [42, 'A step more visible']].map(([e, col]) => ({
        title: `Lighter edge (round 2) · ${col}`, detail: `edge: land ${e}% + ink`, current: false,
        ring: mixInk(e),
      })),
      ...[[70, 'A step less visible'], [55, 'Current'], [40, 'A step more visible']].map(([e, col]) => ({
        title: `Darker edge (now) · ${col}`, detail: `edge: land ${e}% + near-black`, current: e === NOW.edge,
        ring: mixBlack(e),
      })),
    ],
  },
  2: {
    title: 'Dark map: edge × inside',
    theme: 'dark', columns: 3,
    note: `Across: the darker edge, current, a touch more visible, then the earlier "more visible" step. Down: the inside, current, then two steps more visible. Hovered, the inside always steps ${NOW.hoverStep} points lighter than its own.`,
    cells: () => {
      const out = [];
      for (const [inside, row] of [[86, 'inside round 2'], [80, "inside +1 (Tyler's pick)"], [74, 'inside +2']]) {
        for (const [edge, col] of [[55, 'edge current'], [48, 'edge a touch more'], [40, 'edge more']]) {
          out.push({
            title: `${row} · ${col}`,
            detail: `inside: land ${inside}% + ink · edge: land ${edge}% + near-black`,
            current: inside === NOW.inside && edge === NOW.edge,
            fill: mixInk(inside), hover: mixInk(inside - NOW.hoverStep), ring: mixBlack(edge),
          });
        }
      }
      return out;
    },
  },
  3: {
    title: 'Light map: which way',
    theme: 'light', columns: 2, edgeSwitch: true,
    note: 'Which way the dots go from the land, and which way the hovered one steps. All with the darker edge (Edge switch: current or more visible).',
    cells: (edge) => [
      { title: 'Darker, darker on hover', detail: 'inside: land 86% + ink · hover: land 68% + ink',
        fill: mixInk(86), hover: mixInk(68) },
      { title: "Lighter, lighter on hover (Tyler's pick)", detail: 'inside: land 50% + white · hover: white', current: edge === NOW.edge,
        fill: mixWhite(50), hover: 'var(--white)' },
      { title: 'Mix: lighter, darker on hover', detail: 'inside: land 50% + white · hover: land 68% + ink', fill: mixWhite(50), hover: mixInk(68) },
      { title: 'Mix: darker, lighter on hover', detail: 'inside: land 86% + ink · hover: white', fill: mixInk(86), hover: 'var(--white)' },
    ].map((c) => ({ ...c, ring: mixBlack(edge), detail: `${c.detail} · edge: land ${edge}% + near-black` })),
  },
  4: {
    title: 'Light map: edge × inside',
    theme: 'light', columns: 3,
    note: "Lighter dots (Tyler's pick from test 3). Across: the darker edge, a touch less visible, current, a touch more (on the light map it is already strong). Down: the inside, current, then lighter (whiter). Hovered is always white, so as the inside gets whiter its colour step shrinks and the grow does more of the work.",
    cells: () => {
      const out = [];
      for (const [inside, row] of [[50, 'inside current'], [35, 'inside lighter'], [20, 'inside lighter still']]) {
        for (const [edge, col] of [[62, 'edge a touch less'], [55, 'edge current'], [48, 'edge a touch more']]) {
          out.push({
            title: `${row} · ${col}`,
            detail: `inside: land ${inside}% + white · edge: land ${edge}% + near-black · hover: white`,
            current: inside === NOW.lightInside && edge === NOW.lightEdge,
            fill: mixWhite(inside), hover: 'var(--white)', ring: mixBlack(edge),
          });
        }
      }
      return out;
    },
  },
};

const $ = (sel) => document.querySelector(sel);
const set = await loadSet('world');
const cities = placesInScope(set, 'europe', 'city').map((c) => ({ id: c.id, lonLat: c.at }));
// Western and central Europe, at about the game's Europe scale (~17 px a degree).
const view = { ...scopeOf(set, 'europe'), view: [[-6, 41], [21, 57]] };

const picked = { test: '4', theme: 'light', borders: 'lines', edge: '55', show: 'off' };
let maps = [];

function build() {
  const test = TESTS[picked.test];
  $('#note').textContent = test.note;
  $('#edge-row').hidden = !test.edgeSwitch;
  const grid = $('#grid');
  grid.replaceChildren();
  grid.style.gridTemplateColumns = `repeat(${test.columns}, 440px)`;
  const cells = test.cells(Number(picked.edge));
  const boxes = cells.map((c) => {
    const cell = document.createElement('section');
    cell.className = 'cell' + (c.current ? ' current' : '');
    const label = document.createElement('div');
    label.className = 'label';
    label.innerHTML = `<b>${c.title}</b>${c.current ? ' <span class="now">(the game now)</span>' : ''}<br><span class="muted">${c.detail}</span>`;
    const box = document.createElement('div');
    box.className = 'mapbox';
    if (c.fill) box.style.setProperty('--map-city', c.fill);
    if (c.ring) box.style.setProperty('--map-city-ring', c.ring);
    if (c.hover) box.style.setProperty('--map-city-hover', c.hover);
    cell.append(label, box);
    grid.append(cell);
    return box;
  });
  maps = boxes.map((box) => {
    const map = createMap(box, { places: set.places, shapes: set.shapes });
    map.setView(view);
    map.setPointHitRadius(HIT_PX);
    map.setPoints(cities);
    // The city whose click area the mouse is in grows (app.css "hovered"), as in the game.
    let hovered = null;
    const hover = (id) => {
      if (id === hovered) return;
      if (hovered) map.unmark(hovered, 'hovered');
      hovered = id;
      if (id) map.mark(id, 'hovered');
    };
    box.addEventListener('mouseover', (e) => hover(e.target.closest?.('.point')?.getAttribute('data-id') ?? null));
    box.addEventListener('mouseleave', () => hover(null));
    return map;
  });
  showHovered();
}

// "Show hovered": Paris grown on every map (a mark of its own, so the mouse doesn't take it away).
function showHovered() {
  for (const map of maps) {
    if (picked.show === 'on') map.mark('city:paris', 'hovered');
    else map.unmark('city:paris', 'hovered');
  }
}

// ----- switches -----

const root = document.documentElement;
const APPLY = {
  test: (v) => { pick('theme', TESTS[v].theme, false); build(); },
  theme: (v) => { root.dataset.theme = v; },
  borders: (v) => {
    delete root.dataset.map;
    delete root.dataset.outlines;
    if (v === 'gaps') root.dataset.outlines = 'off';
    if (v === 'none') root.dataset.map = 'plain';
  },
  edge: () => build(),
  show: () => showHovered(),
};
function pick(name, value, apply = true) {
  picked[name] = value;
  for (const b of document.querySelectorAll(`[data-pick="${name}"] button`)) {
    b.classList.toggle('pressed', b.dataset.value === value);
    b.setAttribute('aria-pressed', String(b.dataset.value === value));
  }
  if (name === 'theme' || apply) APPLY[name](value);
}
for (const seg of document.querySelectorAll('[data-pick]')) {
  for (const b of seg.querySelectorAll('button')) b.onclick = () => pick(seg.dataset.pick, b.dataset.value);
}
for (const name of ['borders', 'edge', 'show']) pick(name, picked[name], false);
APPLY.borders(picked.borders);
pick('test', picked.test);
