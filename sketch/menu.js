// Menu sketch, round 2 (2026-11-25). Tyler's notes on round 1: the US as a
// part of North America; Click | Type and Easy | Normal | Hard as two
// choices, not one list; the sentence explaining the round behind an info
// button; the preview isn't useful enough yet, so it comes three ways:
//   a  Game, tuned   the round's real first moment, minus what is the same
//                    in every mode (degrees, progress, timer, keys)
//   b  Annotated     close up on the real map around the question; the
//                    question and its input together in one card, the rules
//                    as tags under it, a label pointing at what is special
//   c  Diagram       a made-up map in the game's own classes and colours
//                    (so borders, plain land, dots and pins look as in play),
//                    with the same card
// Switch: the speck in the top-right corner, or keys 1 2 3. Words are
// placeholders. Nothing is saved; settings change only the preview.

import { loadSet, placesInScope, scopeOf, capitalOf, pinSpots, flagOf } from '../src/sets.js';
import { createMap, mainPart } from '../src/map.js';
import { viewOf, mainShapes } from '../src/layout.js';
import { createPanels } from '../src/panels.js';
import { createFlagBoard } from '../src/flags.js';
import { modeRules } from '../src/game.js';
import { loadSettings, applySettings, TOGGLES } from '../src/settings.js';

const $ = (s) => document.querySelector(s);
const root = document.documentElement;
const d3 = window.d3;
const NS = 'http://www.w3.org/2000/svg';

// ----- what can be asked -----

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const WHAT = [
  { id: 'location', name: (n) => cap(n.many), desc: (n) => `Find or name each ${n.one}` },
  { id: 'capital', name: () => 'Capitals', desc: (n) => `Each ${n.one}'s capital` },
  { id: 'flag', name: () => 'Flags', desc: (n) => `Each ${n.one}'s flag, no map` },
  { id: 'city', name: () => 'Cities', desc: () => "The world's major cities", worldOnly: true },
];
const UNSAVED = new Set(['capital', 'flag', 'city']);
const MODE_WORD = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const QTYPE_WORD = { locate: 'Click', name: 'Type' };

// What a round gives you and what you do, in one standard shape (the info
// button shows it with every rule tag under it). n: the set's noun.
const TASK = (n) => ({
  'location:locate': `A ${n.one} is named. Click it on the map.`,
  'location:name': `A ${n.one} is shown in blue. Type its name.`,
  'location:name:hard': `A pin is shown on plain land. Type the ${n.one} it's in.`,
  'capital:locate': `A capital is named. Click its ${n.one}.`,
  'capital:name': `A ${n.one} is shown. Type its capital.`,
  'capital:name:hard': `A ${n.one} is shown. Type its capital, then click where it is.`,
  'flag:locate': `A ${n.one} is named. Click its flag.`,
  'flag:name': `A flag is shown. Type its ${n.one}.`,
  'city:locate': 'A city is named. Click its dot.',
  'city:locate:hard': 'A city is named. Click where it is.',
  'city:name': 'A city is shown. Type it and its country.',
});
const taskOf = (n, c) => TASK(n)[`${c.layer}:${c.qtype}:${c.mode}`] ?? TASK(n)[`${c.layer}:${c.qtype}`];

// The question asked in each region's preview (its earlier answers are its nearest neighbours).
const SAMPLE = {
  world: 'BRA', africa: 'KEN', asia: 'MNG', europe: 'POL', 'north-america': 'MEX',
  'south-america': 'PER', oceania: 'PNG', all: 'US-CO',
};
const CITY_SAMPLE = {
  world: 'city:tokyo', africa: 'city:nairobi', asia: 'city:tokyo', europe: 'city:paris',
  'north-america': 'city:chicago', 'south-america': 'city:buenos-aires', oceania: 'city:sydney',
};

// ----- state (from the address; nothing remembered) -----

const params = new URLSearchParams(location.search);
const pick = (k, list, d) => (list.includes(params.get(k)) ? params.get(k) : d);
const state = {
  p: pick('p', ['a', 'b', 'c', 't'], 't'),
  cur: pick('cur', ['modern', 'sharp', 'classic', 'outline', 'pixel'], 'modern'),   // the thumbnail's pointer   // b (annotated) is off the switch (Tyler: not the box)
  what: pick('what', WHAT.map((w) => w.id), 'location'),
  where: params.get('where') || 'europe',
  qtype: pick('q', ['locate', 'name'], 'locate'),
  mode: pick('mode', ['easy', 'normal', 'hard'], 'normal'),
  info: false,
  dd: true,                                                          // What as a dropdown (Tyler: yes)
  ddOpen: false,
  naOpen: null,   // North America's folder: open or shut (null: open when it or the US is picked)
};
let settings = loadSettings();
if (params.get('theme')) settings.theme = params.get('theme');
settings = applySettings(settings);

// World first, so the menu shows at once; the US map loads behind it.
const sets = { world: await loadSet('world'), us: null };
const setOf = (where) => (where === 'us' ? sets.us : sets.world);
const scopeIdOf = (where) => (where === 'us' ? 'all' : where);
if (state.where !== 'us' && !sets.world.scopes.some((s) => s.id === state.where)) state.where = 'europe';
if (state.where === 'us' && state.what === 'city') state.what = 'location';

const views = {};
function addView(id, set) {
  const holder = $(id === 'us' ? '#map-us' : '#map-world');
  const map = createMap(holder, { places: set.places, shapes: mainShapes(set), lakes: set.lakes });
  views[id] = { set, map, holder, drawn: null };
}
addView('world', sets.world);
let panels = null, panelsSet = null;
const boards = { world: createFlagBoard($('#flags'), sets.world), us: null };
const usLoaded = loadSet('us').then((set) => {
  sets.us = set;
  addView('us', set);
  boards.us = createFlagBoard($('#flags'), set);
});
if (state.where === 'us') await usLoaded;
usLoaded.then(() => update());

// ----- the column -----

function button(text, on, onclick) {
  const b = document.createElement('button');
  b.textContent = text;
  b.classList.toggle('pressed', on);
  b.setAttribute('aria-pressed', String(on));
  b.onclick = onclick;
  return b;
}
const countOf = (set, scope) => placesInScope(set, scope, state.what === 'location' || !set.layers?.[state.what] ? 'location' : state.what).length;

const CHEVRON = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"><path d="M6 3.5 10.5 8 6 12.5"/></svg>';

function buildColumn() {
  const set = setOf(state.where);
  // What: a row of buttons, or a dropdown with a line about each.
  const whatOk = (w) => !(w.worldOnly && state.where === 'us');
  $('#what').hidden = state.dd;
  $('#what-dd').hidden = !state.dd;
  if (!state.dd) {
    $('#what').replaceChildren(...WHAT.map((w) => {
      const b = button(w.name(set.noun), state.what === w.id, () => { state.what = w.id; update(); });
      b.disabled = !whatOk(w);
      if (b.disabled) b.title = 'Not for the United States';
      return b;
    }));
  } else {
    // Keyboard (see "keyboard" below): Enter opens it; Shift opens it and
    // steps through the options; Enter or Tab picks; Esc shuts it.
    const cur = WHAT.find((w) => w.id === state.what);
    $('#what-dd').classList.toggle('open', state.ddOpen);
    const trigger = document.createElement('button');
    trigger.className = 'dd-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-controls', 'what-list');
    trigger.setAttribute('aria-expanded', String(state.ddOpen));
    trigger.innerHTML = `<span class="dd-name">${cur.name(set.noun)}</span><span class="dd-chev">${CHEVRON}</span>`;
    trigger.onclick = () => setDD(!state.ddOpen);
    const list = document.createElement('div');
    list.className = 'dd-list';
    list.id = 'what-list';
    list.setAttribute('role', 'listbox');
    list.hidden = !state.ddOpen;
    list.append(...WHAT.map((w) => {
      const b = button('', state.what === w.id, () => { state.what = w.id; state.ddOpen = false; update(); $('#what-dd .dd-trigger').focus(); });
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(state.what === w.id));
      b.tabIndex = -1;
      b.innerHTML = `<span class="dd-name">${w.name(set.noun)}</span>`;
      b.disabled = !whatOk(w);
      if (!whatOk(w)) b.title = 'Not for the United States';
      return b;
    }));
    $('#what-dd').replaceChildren(trigger, list);
  }

  // Where: a tree. North America is a folder that opens to the United States,
  // a region like the others, one level down. Its chevron sits after the name
  // (Tyler). A click on the chevron opens or shuts
  // it; a click on the row picks it (and opens it); picking it again (a click,
  // or Enter from the keyboard) opens or shuts it.
  const naOpen = state.naOpen ?? (state.where === 'north-america' || state.where === 'us');
  const usOk = Boolean(sets.us) && state.what !== 'city';
  const row = (id, name, count, level, { folder = false, disabled = false, title = '' } = {}) => {
    const r = document.createElement('div');
    r.className = `node lvl${level}` + (folder ? ' folder' : '');
    r.setAttribute('role', 'treeitem');
    const chev = folder ? `<span class="chev${naOpen ? ' open' : ''}" title="${naOpen ? 'Close' : 'Open: the United States'}">${CHEVRON}</span>` : '';
    const b = button('', state.where === id, (e) => {
      if (folder && (e.target.closest('.chev') || state.where === id)) {
        state.naOpen = !naOpen;
        buildColumn();
        $('#where .folder button').focus();
        return;
      }
      state.where = id;
      if (folder) state.naOpen = true;
      update();
    });
    b.classList.add('region');
    b.innerHTML = `<span class="nm">${name}${chev}</span><span class="count">${count}</span>`;
    if (folder) b.setAttribute('aria-expanded', String(naOpen));
    if (folder && !naOpen && state.where === 'us') b.classList.add('holds');   // shut, with the pick inside it
    b.disabled = disabled;
    if (title) b.title = title;
    r.append(b);
    return r;
  };
  const nodes = [];
  for (const sc of sets.world.scopes) {
    const folder = sc.id === 'north-america';
    nodes.push(row(sc.id, sc.name, countOf(sets.world, sc.id), 0, { folder }));
    if (folder && naOpen) {
      const kids = document.createElement('div');
      kids.className = 'kids';
      kids.setAttribute('role', 'group');
      kids.append(row('us', 'United States', sets.us && usOk ? countOf(sets.us, 'all') : '', 1,
        { disabled: !usOk, title: sets.us && !usOk ? 'No cities for the United States' : '' }));
      nodes.push(kids);
    }
  }
  $('#where').replaceChildren(...nodes);

  // How
  $('#q-pair').hidden = state.what === 'capital';   // capitals: the modes are the rungs
  $('#m-pair').hidden = state.what === 'flag';      // flags: no modes
  $('#qtype').replaceChildren(...['locate', 'name'].map((q) => button(QTYPE_WORD[q], state.qtype === q, () => { state.qtype = q; update(); })));
  $('#mode').replaceChildren(...['easy', 'normal', 'hard'].map((m) => button(MODE_WORD[m], state.mode === m, () => { state.mode = m; update(); })));
  rove();
}

// Open or shut the What dropdown; open puts the keyboard on the current pick.
function setDD(open, focus = true) {
  state.ddOpen = open;
  buildColumn();
  if (!focus) return;
  if (open) ($('#what-list button.pressed:not(:disabled)') || $('#what-list button:not(:disabled)')).focus();
  else $('#what-dd .dd-trigger').focus();
}

// One Tab stop per group (its pick); the arrow keys move and pick within it.
function rove() {
  for (const g of document.querySelectorAll('#where, #qtype, #mode, #theme-seg')) {
    const items = [...g.querySelectorAll('button')].filter((b) => !b.disabled);
    const on = items.find((b) => b.classList.contains('pressed')) || items[0];
    for (const b of g.querySelectorAll('button')) b.tabIndex = b === on ? 0 : -1;
  }
}

// What the round would be: its layer, question type and mode.
function chosen() {
  if (state.what === 'capital') return { layer: 'capital', qtype: state.mode === 'easy' ? 'locate' : 'name', mode: state.mode };
  if (state.what === 'flag') return { layer: 'flag', qtype: state.qtype, mode: 'normal' };
  return { layer: state.what, qtype: state.qtype, mode: state.mode };
}
function howWords(c) {
  if (c.layer === 'capital') return MODE_WORD[c.mode];
  if (c.layer === 'flag') return QTYPE_WORD[c.qtype];
  return `${QTYPE_WORD[c.qtype]} · ${MODE_WORD[c.mode]}`;
}

// ----- the round, described: the question, the input, the rules as tags -----

function describe(c, set, scope) {
  const rules = modeRules(c.qtype, c.mode, c.layer);
  const n = set.noun;
  const typed = c.qtype === 'name';
  const sample = c.layer === 'city' ? CITY_SAMPLE[scope.id] : SAMPLE[scope.id];
  const place = c.layer === 'city' ? set.cityById.get(sample) : set.byId.get(sample);
  let prompt;
  if (c.layer === 'flag') prompt = typed ? `Name this flag's ${n.one}` : `Click the flag of <b>${place.name}</b>`;
  else if (c.layer === 'capital') prompt = typed ? (rules.place ? 'Name the capital, then place it' : 'Name this capital') : `<b>${capitalOf(set, sample)?.name}</b>: click its ${n.one}`;
  else if (c.layer === 'city') prompt = typed ? 'Name this city and its country' : `Click on <b>${place.name}</b>`;
  else prompt = typed ? `Name this ${n.one}` : `Click on <b>${place.name}</b>`;

  // The rules as tags, always in this order and these words, read from the
  // game's own rules (game.js modeRules; main.js for what stays coloured):
  //   tries · borders · what's marked · spelling · how near counts · colours
  // Colours (one ladder, 2026-11-26): Easy keeps every answer; Hard on plain
  // land shows the latest then fades it (main.js fadeLatest); the rest show
  // only the latest.
  const tags = [`${rules.maxAttempts} tries`];
  if (c.layer !== 'flag') tags.push(rules.borders ? 'Borders' : 'No borders');
  if (c.layer === 'capital') tags.push(rules.points ? 'Capitals shown' : 'No capitals');
  if (c.layer === 'city') tags.push(rules.hidePoints ? (typed ? 'Only its dot' : 'No dots') : 'Cities shown');
  if (c.layer === 'location' && typed && rules.pin) tags.push('Pin only');
  if (typed) tags.push(rules.forgiveTypo ? 'One typo OK' : 'Exact spelling');
  if (rules.bufferPx && !typed && c.layer === 'location') tags.push('Near misses OK');
  if (rules.place || (rules.placeKm && !typed)) tags.push(`Within ${rules.placeKm} km`);
  if (c.layer === 'flag') { if (!typed) tags.push('Answers fade'); }
  else if (rules.lockAnswered) tags.push('Answers stay');
  else if (c.mode === 'hard' && !rules.borders) tags.push('Last answer fades');
  else tags.push('Last answer only');
  const noColours = false;  // every round colours its answers now (kept for the preview code)
  const input = c.layer === 'flag' && !typed ? 'grid' : typed ? (rules.place ? 'type-place' : 'type') : 'click';
  return { rules, typed, sample, place, prompt, tags, input, n, noColours };
}

// The places nearest a place (by anchor), for the earlier answers shown.
function nearest(list, from, k) {
  const at = from.anchor ?? from.at;
  const d = (p) => d3.geoDistance(at, p.anchor ?? p.at);
  return list.filter((p) => p.id !== from.id).sort((a, b) => d(a) - d(b)).slice(0, k);
}

// ----- the preview -----

let drawSeq = 0;   // each drawing's number: a late frame from an older one draws nothing
function drawPreview() {
  drawSeq += 1;
  const c = chosen();
  const view = views[state.where === 'us' ? 'us' : 'world'];
  const { set } = view;
  const scope = scopeOf(set, scopeIdOf(state.where));
  const D = describe(c, set, scope);
  const { rules, typed } = D;
  const flags = c.layer === 'flag';
  document.body.dataset.p = state.p;

  // The page's attributes, as main.js sets them during a round (the diagram uses them too).
  if (!rules.borders && !flags) root.dataset.map = 'plain'; else delete root.dataset.map;
  if (c.layer !== 'location') root.dataset.layer = c.layer; else delete root.dataset.layer;
  if (rules.place || rules.hidePoints) root.dataset.points = 'hidden'; else delete root.dataset.points;
  if (typed) document.body.dataset.q = 'name'; else delete document.body.dataset.q;

  const onMap = state.p !== 'c';
  for (const v of Object.values(views)) v.holder.hidden = !(onMap && v === view);
  $('#diagram').hidden = state.p !== 'c';
  $('#hud').hidden = state.p !== 'a';
  $('#bar').hidden = state.p !== 'a';
  $('#card').hidden = state.p !== 'b';
  $('#callouts').replaceChildren();
  $('#callout-lines').replaceChildren();
  const thumb = state.p === 't' || state.p === 'c';
  $('#thumb').hidden = !thumb;
  $('#th-marks').replaceChildren();
  if (thumb) thumbText(c, D, set, scope);

  // The card (b, c): the question with its input, the rules as tags.
  $('#card-q').innerHTML = D.prompt;
  $('#card-in').innerHTML = inputMock(D, c);
  $('#chips').replaceChildren(...D.tags.map((t) => Object.assign(document.createElement('span'), { className: 'chip', textContent: t })));

  if (state.p === 'c') {
    $('#flags').hidden = true;
    if (panels) panels.show(scope.id, false, c.layer, false);
    drawDiagram(c, D);
    $('#th-flags').replaceChildren();
  } else {
    drawOnMap(c, D, view, scope);
  }

  // The column's words.
  $('#explain').innerHTML = `${taskOf(D.n, c)}<br><span class="muted">${D.tags.join(' · ')}</span>`;
  $('#unsaved').hidden = !UNSAVED.has(c.layer);
  $('#unsaved').textContent = `${WHAT.find((w) => w.id === c.layer).name(D.n)} rounds aren't saved yet.`;
  $('#go-line').textContent = `${state.where === 'us' ? 'United States' : scope.name} · ${WHAT.find((w) => w.id === state.what).name(D.n)} · ${howWords(c)}`;
}

function inputMock(D, c) {
  const box = (text) => `<div class="mock-box">${text}<span class="caret"></span></div>`;
  const pointer = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path class="ptr" d="M3 1.5v11.2l3-2.8 2 4.6 2-.9-2-4.5h4.2z"/></svg>';
  if (D.input === 'type') return box(c.layer === 'city' ? 'City, Country' : 'Name, then Enter');
  if (D.input === 'type-place') return box('Name, then Enter') + `<div class="mock-click">${pointer} then click where it is</div>`;
  if (D.input === 'grid') return `<div class="mock-click">${pointer} click its flag</div>`;
  return `<div class="mock-click">${pointer} click on the map</div>`;
}

// a and b: the real map (b close up around the question, with labels).
function drawOnMap(c, D, view, scope) {
  const { set, map } = view;
  const { rules, typed, sample } = D;
  const flags = c.layer === 'flag';
  const close = state.p === 'b' || state.p === 't';
  const key = close && !flags ? `crop:${state.p}:${c.layer}:${sample}` : scope.id;
  if (view.drawn !== key) {
    map.setView(close && !flags ? (state.p === 't' ? thumbView(set, c, D) : cropView(set, c, D))
      : viewOf(set, scope, placesInScope(set, scope.id).map((p) => p.id)));
    view.drawn = key;
  }
  if (panelsSet !== set.id) {
    panels = createPanels({ main: map, set, container: $('#panels'), areas: $('#panel-areas'), onClick: () => {} });
    panelsSet = set.id;
  }
  map.clearMarks();
  map.clearStyles();
  map.setPin(null);
  panels.setPin(null);
  const n = set.noun;
  const fades = c.mode === 'hard' && !rules.borders;   // the latest answer shows, then fades
  const fade = (id) => { if (fades) map.setStyle(id, 'opacity', 0.28); };
  let points = null;
  const callouts = [];   // [lonLat, text, id of the place it labels (the label goes beside it)]

  if (c.layer === 'city') {
    const cities = placesInScope(set, scope.id, 'city');
    const city = set.cityById.get(sample);
    const near = nearest(cities, city, 3);
    points = cities.map((x) => ({ id: x.id, lonLat: x.at }));
    const done = rules.tintFor === Infinity ? [[near[0], 'tint-1'], [near[1], 'tint-1'], [near[2], 'tint-2']] : [[near[0], 'tint-1']];
    if ((!rules.hidePoints || typed) && !D.noColours) for (const [p, cls] of done) if (p) { map.mark(p.id, cls); fade(p.id); }
    if (typed) {
      map.mark(sample, 'asked');
      if (rules.hidePoints) points = [{ id: sample, lonLat: city.at }];
      callouts.push([city.at, 'Name this city and its country']);
    } else if (rules.hidePoints) callouts.push([city.at, `${city.name} is here: a click within ${rules.placeKm} km counts`]);
    else if (near[0]) callouts.push([near[0].at, rules.lockAnswered ? 'Answered: stays coloured' : 'Your latest answer']);
  } else if (c.layer === 'capital') {
    const targets = placesInScope(set, scope.id, 'capital');
    const country = set.byId.get(sample);
    const near = nearest(placesInScope(set, scope.id), country, 3);
    points = rules.points ? targets.map((t) => ({ id: t.id, lonLat: t.capital.at })) : null;
    const capital = capitalOf(set, sample);
    if (!typed) {
      for (const [p, cls] of [[near[0], 'tint-1'], [near[1], 'tint-1'], [near[2], 'tint-2']]) if (p) { map.mark(p.id, cls); map.mark(p.id, 'off'); }
      const other = capitalOf(set, near[0]?.id);
      if (other) callouts.push([other.at, 'Every capital is marked']);
    } else {
      map.mark(sample, 'asked');
      if (near[0]) map.mark(near[0].id, 'tint-1');
      callouts.push(rules.place ? [country.anchor, `Name the capital of this ${n.one}, then click where it is`, sample] : [capital.at, 'Name this capital']);
    }
  } else if (!flags) {
    const place = set.byId.get(sample);
    const near = nearest(placesInScope(set, scope.id), place, 3);
    const done = rules.tintFor === Infinity ? [[near[0], 'tint-1'], [near[1], 'tint-1'], [near[2], 'tint-2']] : [[near[0], 'tint-1']];
    for (const [p, cls] of done) if (p) { map.mark(p.id, cls); fade(p.id); if (rules.lockAnswered) map.mark(p.id, 'off'); }
    if (typed && rules.pin) {
      const spot = pinSpots(set, sample)[0];
      map.setPin(spot);
      panels.setPin(spot);
      callouts.push([spot, `Which ${n.one} is this pin in?`]);
    } else if (typed) {
      map.mark(sample, 'asked');
      callouts.push([place.anchor, `Name this ${n.one}`, sample]);
    } else if (near[0]) {
      callouts.push([near[0].anchor, rules.lockAnswered ? "Answered: stays coloured, can't be clicked again"
        : !rules.borders ? 'Your latest answer: shows, then fades' : 'Your latest answer: coloured until the next', near[0].id]);
    }
  }
  map.setPoints(points);
  panels.setPoints(points);
  panels.show(scope.id, !flags && !close, c.layer, true);

  // Flags: the board in place of the map (b: below the card; t: big flags instead).
  $('#flags').hidden = !flags || state.p === 't';
  const board = boards[state.where === 'us' ? 'us' : 'world'];
  board.clear();
  if (flags) {
    const ids = placesInScope(set, scope.id, 'flag').map((p) => p.id).filter((id) => flagOf(set, id));
    if (typed) board.one(sample);
    else {
      board.grid(shuffleFixed(ids));
      for (const id of shuffleFixed(ids).filter((id) => id !== sample).slice(0, 2)) { board.mark(id, 'tint-1'); board.mark(id, 'off'); }
    }
  }

  // a: the game's own question line and bar, trimmed to what differs.
  const total = placesInScope(set, scope.id, c.layer === 'location' ? 'location' : c.layer).length;
  $('#caption').textContent = `Preview · ${state.where === 'us' ? 'United States' : scope.name}`;
  $('#prompt').innerHTML = D.prompt;
  $('#progress').innerHTML = `<span class="n">1</span><span class="of">/${total}</span>`;
  $('#mode-tag').textContent = c.layer === 'location' ? howWords(c) : `${WHAT.find((w) => w.id === c.layer).name(n)} · ${howWords(c)}`;
  $('#answer').hidden = !typed;
  $('#answer').placeholder = c.layer === 'city' ? 'City, Country' : 'Name, then Enter';

  const drawnFor = drawSeq;
  requestAnimationFrame(() => {
    if (drawSeq !== drawnFor) return;   // drawn again since
    placeBoard();
    $('#callouts').replaceChildren();
    $('#callout-lines').replaceChildren();
    $('#th-marks').replaceChildren();
    if (state.p === 'b' && !flags) drawCallouts(map, callouts);
    if (state.p === 't' && !flags) thumbMarks(c, D, set, scope, map);
  });
}

// ----- t: the thumbnail -----
// Like a video thumbnail: only what makes this round different, enlarged and
// put in the middle, even where that isn't exactly how the game looks.
// The question big at the top; the map close round the question with what
// is special drawn big on it (the pointer on the place to click, the pin, the
// placing crosshair and its reach, bigger dots); the typing box and a few
// big rule tags at the bottom; the edges fade to paper behind the words.

// The tags worth a place on a thumbnail: what differs from the plainest round.
const PLAIN_TAGS = new Set(['Borders', 'Capitals shown', 'Cities shown', 'Last answer only']);

function thumbText(c, D, set, scope) {
  $('#th-q').innerHTML = D.prompt;
  const box = (t) => `<div class="th-box"><span class="th-caret"></span><span>${t}</span></div>`;
  $('#th-in').innerHTML = D.input === 'type' ? box(c.layer === 'city' ? 'City, Country' : 'Name, then Enter')
    : D.input === 'type-place' ? box('Name, then Enter') : '';
  $('#th-tags').replaceChildren(...D.tags.filter((t) => !PLAIN_TAGS.has(t))
    .map((t) => Object.assign(document.createElement('span'), { className: 'th-tag', textContent: t })));
  // Flags (t only): a few flags, big, instead of the whole grid.
  const fl = $('#th-flags');
  fl.replaceChildren();
  fl.hidden = !(c.layer === 'flag' && state.p === 't');
  if (fl.hidden) return;
  const img = (id, cls = '') => {
    const f = flagOf(set, id);
    const fig = document.createElement('figure');
    fig.className = 'th-flag ' + cls;
    fig.innerHTML = `<img src="${f.url}" alt="" style="aspect-ratio:${f.ratio}">`;
    return fig;
  };
  if (D.typed) { fl.append(img(D.sample, 'one')); return; }
  const others = shuffleFixed(placesInScope(set, scope.id, 'flag').map((p) => p.id).filter((id) => id !== D.sample && flagOf(set, id)));
  const pick = img(D.sample, 'target hover');
  pick.insertAdjacentHTML('beforeend', `<svg class="th-ptr" viewBox="-6 -6 40 50" aria-hidden="true">${pointerSvg(0, 0)}</svg>`);
  fl.append(img(others[0]), pick, img(others[1], 'done'), img(others[2]));   // a 2 x 2 square (CSS)
}

// The pointer, tip at 0,0. Five looks (switch "Cursor"), each drawn here as
// our own path, nothing copied from a theme:
//   modern   after Bibata Modern Classic, the cursor in Tyler's Emacs
//            (GPL-3.0): tailless, rounded corners, black with a white edge
//   sharp    the same with sharp corners (after Bibata Original)
//   classic  the familiar arrow with a tail (after Adwaita / Breeze), thinner edge
//   outline  tailless, paper inside, an ink line round it: the notebook's line art
//   pixel    a 1-bit arrow on a pixel grid, like the progress number's pixel face
const POINTER = 'M0,0L27,25.5L15,28L0,38Z';
const CLASSIC = 'M0,0L0,31L7.2,24.4L12,35L16.6,33L11.8,22.6L22,22.6Z';
const PIXEL_ROWS = [   // e = edge, b = body
  'e', 'ee', 'ebe', 'ebbe', 'ebbbe', 'ebbbbe', 'ebbbbbe', 'ebbbbbbe', 'ebbbbbbbe', 'ebbbbbbbbe',
  'ebbbbbeeeee', 'ebbebbe', 'ebe ebbe', 'ee  ebbe', 'e    ebbe', '     ebbe', '      ee',
];
const PIXEL_SVG = (() => {
  const c = 2.6;
  let out = '';
  PIXEL_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== ' ') out += `<rect class="${ch === 'e' ? 'px-edge' : 'px-body'}" x="${x * c}" y="${y * c}" width="${c + 0.05}" height="${c + 0.05}"/>`;
  }));
  return out;
})();
const pointerSvg = (x, y, s = 1) => {
  const open = `<g class="th-pointer cur-${state.cur}" transform="translate(${x},${y}) scale(${s})">`;
  if (state.cur === 'pixel') return open + PIXEL_SVG + '</g>';
  const d = state.cur === 'classic' ? CLASSIC : POINTER;
  return open + `<path class="edge" d="${d}"/><path class="body" d="${d}"/></g>`;
};

// Where the pointer goes on a place: not on its middle, but off towards its
// lower right, still inside it (so the place is hovered, as in the game).
function tipOn(map, id, from) {
  const dir = [0.8, 0.6];
  let edge = 0;
  for (let d = 4; d < 700; d += 3) {
    if (map.distanceTo(id, [from[0] + dir[0] * d, from[1] + dir[1] * d]) > 0) { edge = d; break; }
  }
  const k = edge * 0.6;
  return [from[0] + dir[0] * k, from[1] + dir[1] * k];
}

// The big marks on the map, at their places on screen.
function thumbMarks(c, D, set, scope, map) {
  const svg = $('#th-marks');
  const el = (tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    svg.append(e);
    return e;
  };
  const at = (lonLat) => map.project(lonLat);
  const pointer = (xy) => xy && svg.insertAdjacentHTML('beforeend', pointerSvg(xy[0], xy[1]));
  const cross = (lonLat, km) => {
    const xy = at(lonLat);
    if (!xy) return;
    const kpp = map.kmPerPx(lonLat);
    const r = Math.max(20, kpp ? km / kpp : 20);
    el('circle', { class: 'th-ring', cx: xy[0], cy: xy[1], r });
    el('path', { class: 'th-cross', d: `M${xy[0] - 12},${xy[1]}h24M${xy[0]},${xy[1] - 12}v24` });
  };
  // Click rounds: what the pointer is on looks hovered, as in the game (the
  // country lighter, or the city's dot grown in its hover colour; Capitals
  // Easy: the country and its capital), and the pointer sits off to the side.
  const { rules, typed, sample } = D;
  if (c.layer === 'city') {
    const city = set.cityById.get(sample);
    if (!typed && rules.hidePoints) cross(city.at, rules.placeKm);
    else if (!typed) {
      map.mark(sample, 'hovered');
      const xy = at(city.at);
      if (xy) pointer([xy[0] + 9, xy[1] + 8]);
    }
  } else if (c.layer === 'capital') {
    if (!typed) {
      map.mark(sample, 'th-hover');
      map.mark(sample, 'hovered');   // its capital's dot (same id)
      const xy = at(set.byId.get(sample).anchor);
      if (xy) pointer(tipOn(map, sample, xy));
    } else if (rules.place) cross(capitalOf(set, sample).at, rules.placeKm);
  } else if (typed && rules.pin) {
    const xy = at(pinSpots(set, sample)[0]);
    if (xy) el('circle', { class: 'th-pin', cx: xy[0], cy: xy[1], r: 13 });
  } else if (!typed) {
    map.mark(sample, 'th-hover');
    const xy = at(set.byId.get(sample).anchor);
    if (xy) pointer(tipOn(map, sample, xy));
  }
}

// The thumbnail's view: tight round the question, the question in the middle.
function thumbView(set, c, D) {
  let lon, lat, w, h;
  if (c.layer === 'city') {
    [lon, lat] = D.place.at; w = 40; h = 22;
  } else {
    const f = set.shapes.features.find((x) => x.id === D.sample);
    const [[x0, y0], [x1, y1]] = d3.geoBounds(mainPart(f, d3));
    lon = (x0 + x1) / 2; lat = (y0 + y1) / 2;
    w = Math.max(3 * (x1 - x0), set.id === 'us' ? 34 : 20);
    h = Math.max(3 * (y1 - y0), set.id === 'us' ? 19 : 11);
  }
  return { id: 'thumb', center: lon, view: [[lon - w / 2, lat - h / 2], [lon + w / 2, lat + h / 2]] };
}

// A view close around the question (b): its country (or city, or pin) with
// room on the top-left for the card.
function cropView(set, c, D) {
  let lon, lat, w, h;
  if (c.layer === 'city') {
    [lon, lat] = D.place.at; w = 34; h = 20;
  } else {
    const f = set.shapes.features.find((x) => x.id === D.sample);
    const [[x0, y0], [x1, y1]] = d3.geoBounds(mainPart(f, d3));
    lon = (x0 + x1) / 2; lat = (y0 + y1) / 2;
    w = Math.max(3.2 * (x1 - x0), set.id === 'us' ? 38 : 26);
    h = Math.max(3.2 * (y1 - y0), set.id === 'us' ? 21 : 15);
  }
  lon -= w * 0.14; lat += h * 0.12;   // the question sits right of and below the middle
  return { id: 'crop', center: lon, view: [[lon - w / 2, lat - h / 2], [lon + w / 2, lat + h / 2]] };
}

// Labels with a thin line to what they point at (b).
function drawCallouts(map, list) {
  const box = $('#mapwrap').getBoundingClientRect();
  const card = $('#card').getBoundingClientRect();
  const lines = $('#callout-lines');
  for (const [lonLat, text, id] of list) {
    const xy = map.project(lonLat);
    if (!xy) continue;
    const [x, y] = xy;
    // Clear of the place it labels: from its box's edge, not its middle.
    const pb = id ? map.boxOf(id) : null;
    const gapR = pb ? Math.max(70, pb[2] - x + 30) : 70, gapL = pb ? Math.max(70, x - pb[0] + 30) : 70;
    const gapU = pb ? Math.max(70, y - pb[1] + 16) : 70;
    const label = document.createElement('div');
    label.className = 'callout';
    label.textContent = text;
    $('#callouts').append(label);
    const lw = label.offsetWidth, lh = label.offsetHeight;
    // Right and up from the point, else left; never over the card.
    let lx = x + gapR, ly = y - gapU - lh;
    if (lx + lw > box.width - 16) lx = x - gapL - lw;
    if (lx < 16) lx = Math.min(box.width - lw - 16, x + 40);
    if (ly < 16) ly = y + 60;
    if (lx < card.right - box.left + 12 && ly < card.bottom - box.top + 12) ly = Math.max(ly, card.bottom - box.top + 16);
    label.style.left = lx + 'px';
    label.style.top = ly + 'px';
    const ax = lx > x ? lx : lx + lw, ay = ly + lh / 2;
    const line = document.createElementNS(NS, 'path');
    line.setAttribute('d', `M${x},${y}L${ax},${ay}`);
    line.setAttribute('class', 'callout-line');
    const dot = document.createElementNS(NS, 'circle');
    Object.entries({ cx: x, cy: y, r: 3.5, class: 'callout-dot' }).forEach(([k, v]) => dot.setAttribute(k, v));
    lines.append(line, dot);
  }
}

// A fixed shuffle, so the grid doesn't jump on every change.
function shuffleFixed(ids) {
  const h = (s) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return [...ids].sort((a, b) => h(a) - h(b));
}

function placeBoard() {
  if ($('#flags').hidden) return;
  const above = state.p === 'a'
    ? Math.max($('#hud-tl').offsetTop + $('#hud-tl').offsetHeight, $('#hud-tr').offsetTop + $('#hud-tr').offsetHeight)
    : $('#card').hidden ? 0 : $('#card').offsetTop + $('#card').offsetHeight;
  $('#flags').style.top = above + 14 + 'px';
  boards[state.where === 'us' ? 'us' : 'world']?.fit();
}

// ----- c: the diagram, a made-up map drawn with the game's classes -----

const DIA = (() => {
  const W = 520, H = 300;
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = [];
  for (let r = 0; r < 5; r++) for (let q = 0; q < 8; q++) {
    pts.push([30 + q * 66 + (r % 2) * 22 + (rnd() - 0.5) * 34, 26 + r * 62 + (rnd() - 0.5) * 30]);
  }
  const vor = d3.Delaunay.from(pts).voronoi([0, 0, W, H]);
  const inLand = ([x, y]) => ((x - 262) / 222) ** 2 + ((y - 150) / 118) ** 2 < 1 && !(x > 330 && x < 400 && y > 215);
  const land = pts.map((p, i) => i).filter((i) => inLand(pts[i]));
  const near = (x, y, skip = []) => land.filter((i) => !skip.includes(i))
    .sort((a, b) => Math.hypot(pts[a][0] - x, pts[a][1] - y) - Math.hypot(pts[b][0] - x, pts[b][1] - y))[0];
  const asked = near(300, 150);
  const done = [near(170, 120, [asked]), near(390, 110, [asked]), near(200, 200, [asked])];
  return { W, H, pts, vor, land, asked, done };
})();

function drawDiagram(c, D) {
  const { W, H, pts, vor, land, asked, done } = DIA;
  const { rules, typed } = D;
  const el = (tag, attrs = {}) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dia' });
  if (c.layer === 'flag') { drawFlagDiagram(svg, el, typed); $('#diagram').replaceChildren(svg); return; }

  svg.append(el('rect', { x: 0, y: 0, width: W, height: H, class: 'sphere' }));
  svg.append(el('path', { class: 'graticule', d: [60, 120, 180, 240].map((y) => `M0,${y}H${W}`).join('') + [80, 180, 280, 380, 480].map((x) => `M${x},0V${H}`).join('') }));
  const tint = new Map();
  const showDone = !(c.layer === 'location' && typed && !rules.borders && !rules.pin) && c.layer !== 'city';
  if (showDone) {
    const list = rules.tintFor === Infinity ? [[done[0], 'tint-1'], [done[1], 'tint-1'], [done[2], 'tint-2']] : [[done[0], 'tint-1']];
    for (const [i, cls] of list) tint.set(i, cls);
  }
  const fades = c.mode === 'hard' && !rules.borders;
  for (const i of land) {
    const cls = ['place', 'askable'];
    if (tint.has(i)) cls.push(tint.get(i));
    if (i === asked && typed && !rules.pin && c.layer !== 'city') cls.push('asked');
    const p = el('path', { d: vor.renderCell(i), class: cls.join(' ') });
    if (fades && tint.has(i)) p.setAttribute('style', 'opacity: 0.28');
    if (i === land[land.length - 3] && !typed && c.layer !== 'city') p.classList.add('th-hover');
    svg.append(p);
  }
  const [ax, ay] = pts[asked];
  // Dots: capitals (one per tile) or cities (some tiles).
  const dotsOn = (c.layer === 'capital' && rules.points) || (c.layer === 'city' && !rules.hidePoints);
  if (dotsOn) {
    const which = c.layer === 'city' ? land.filter((i, k) => k % 2 === 0 || i === asked) : land;
    for (const i of which) {
      const g = el('g', { class: 'point' + (i === asked && typed ? ' asked' : '') + (c.layer === 'city' && i === which[1] && i !== asked ? ' tint-1' : '') });
      g.append(el('circle', { class: 'mark', cx: pts[i][0] + 6, cy: pts[i][1] - 4, r: 2.8 }));
      svg.append(g);
    }
  } else if (c.layer === 'city' && typed) {
    const g = el('g', { class: 'point asked' });
    g.append(el('circle', { class: 'mark', cx: ax + 6, cy: ay - 4, r: 2.8 }));
    svg.append(g);
  }
  if (c.layer === 'location' && typed && rules.pin) svg.append(el('circle', { class: 'th-pin', cx: ax, cy: ay, r: 9 }));
  // Click: a pointer over a tile; Hard's buffer as a dashed edge; placing as a crosshair in a ring.
  if (!typed && !(c.layer === 'city' && rules.hidePoints)) {
    const t = land[land.length - 3];
    const [px, py] = c.layer === 'city' ? [pts[land[4]][0] + 6, pts[land[4]][1] - 4] : pts[t];
    if (rules.bufferPx && c.layer === 'location') svg.append(el('path', { class: 'dia-ring', d: vor.renderCell(t) }));
    svg.insertAdjacentHTML('beforeend', pointerSvg(px + 10, py + 8, 0.62));
  }
  if (rules.place || (c.layer === 'city' && rules.hidePoints && !typed)) {
    const [x, y] = [ax + 40, ay + 10];
    svg.append(el('circle', { class: 'th-ring', cx: x, cy: y, r: 20 }));
    svg.append(el('path', { class: 'th-cross', d: `M${x - 9},${y}h18M${x},${y - 9}v18` }));
  }
  $('#diagram').replaceChildren(svg);
}

function drawFlagDiagram(svg, el, typed) {
  const shades = [['fa', 'fb', 'fc'], ['fc', 'fa', 'fb'], ['fb', 'fc', 'fa'], ['fa', 'fc', 'fa'], ['fc', 'fb', 'fc'], ['fb', 'fa', 'fb'], ['fa', 'fb', 'fa'], ['fc', 'fa', 'fc']];
  const flag = (x, y, w, h, s, cls = '') => {
    const g = el('g', { class: 'dia-flag ' + cls });
    s.forEach((f, k) => g.append(el('rect', { x, y: y + (k * h) / 3, width: w, height: h / 3 + 0.5, class: f })));
    g.append(el('rect', { x, y, width: w, height: h, class: 'edge' }));
    svg.append(g);
  };
  if (typed) { flag(160, 50, 200, 134, shades[0]); return; }
  shades.forEach((s, k) => flag(38 + (k % 4) * 116, 46 + Math.floor(k / 4) * 106, 96, 64, s, k === 1 || k === 6 ? 'done' : ''));
  svg.insertAdjacentHTML('beforeend', pointerSvg(300, 96, 0.62));
}

// ----- updating -----

function update() {
  const url = new URL(location.href);
  for (const [k, v] of Object.entries({ p: state.p, cur: state.cur, what: state.what, where: state.where, q: state.qtype, mode: state.mode })) url.searchParams.set(k, v);
  history.replaceState(null, '', url);
  const had = document.activeElement?.closest('#col') ? document.activeElement.closest('.seg, #where, .dd')?.id : null;
  buildColumn();
  drawPreview();
  syncDev();
  if (had) document.querySelector(`#${had} button.pressed`)?.focus();
}

$('#info').onclick = () => {
  state.info = !state.info;
  $('#explain').hidden = !state.info;
  $('#info').setAttribute('aria-expanded', String(state.info));
  $('#info').classList.toggle('on', state.info);
};

// ----- settings (the preview only) -----

$('#toggles').replaceChildren(...TOGGLES.map((t) => {
  const b = document.createElement('button');
  b.className = 'check';
  b.dataset.toggle = t.id;
  b.textContent = { outlines: 'Country outlines', graticule: 'Latitude/longitude lines', latLabels: 'Latitude labels',
                    lonLabels: 'Longitude labels', muted: 'Muted colours' }[t.id];
  b.onclick = () => { settings = applySettings({ ...settings, [t.id]: !settings[t.id] }); syncSettings(); };
  return b;
}));
for (const b of document.querySelectorAll('[data-theme-pick]')) {
  b.onclick = () => { settings = applySettings({ ...settings, theme: b.dataset.themePick }); syncSettings(); syncDev(); };
}
function syncSettings() {
  for (const b of document.querySelectorAll('[data-theme-pick]')) b.classList.toggle('pressed', b.dataset.themePick === settings.theme);
  rove();
  for (const b of document.querySelectorAll('[data-toggle]')) b.setAttribute('aria-pressed', String(settings[b.dataset.toggle]));
}
$('#to-settings').onclick = () => {
  const open = $('#settings').hidden;
  $('#settings').hidden = !open;
  $('#to-settings').setAttribute('aria-expanded', String(open));
  $('#to-settings').classList.toggle('pressed', open);
  if (open) $('#theme-seg button[tabindex="0"]')?.focus();
};
document.addEventListener('click', (e) => {
  if (!$('#settings').hidden && !e.target.closest('#settings, #to-settings')) $('#to-settings').click();
  // (A click that redrew the column hits a button no longer on the page: not "outside".)
  if (state.ddOpen && e.target.isConnected && !e.target.closest('#what-dd')) { state.ddOpen = false; buildColumn(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (state.ddOpen) { state.ddOpen = false; buildColumn(); $('#what-dd .dd-trigger')?.focus(); }
  else if (!$('#settings').hidden) { $('#to-settings').click(); $('#to-settings').focus(); }
});

// ----- play (the sketch only says what it would start) -----

let toastTimer = null;
$('#play-btn').onclick = () => {
  $('#toast').textContent = `In the game this starts: ${$('#go-line').textContent}`;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 2200);
};

// ----- the sketch's switches: top-right speck, keys 1 2 3 -----

function syncDev() {
  for (const b of document.querySelectorAll('[data-dev="p"] button')) b.classList.toggle('pressed', b.dataset.value === state.p);
  for (const b of document.querySelectorAll('[data-dev="cur"] button')) b.classList.toggle('pressed', b.dataset.value === state.cur);
  const dark = root.dataset.theme === 'dark' || (root.dataset.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  for (const b of document.querySelectorAll('[data-dev="theme"] button')) b.classList.toggle('pressed', b.dataset.value === (dark ? 'dark' : 'light'));
}
for (const b of document.querySelectorAll('[data-dev="p"] button')) b.onclick = () => { state.p = b.dataset.value; update(); };
for (const b of document.querySelectorAll('[data-dev="cur"] button')) b.onclick = () => { state.cur = b.dataset.value; update(); };
for (const b of document.querySelectorAll('[data-dev="theme"] button')) {
  b.onclick = () => { settings = applySettings({ ...settings, theme: b.dataset.value }); syncSettings(); syncDev(); };
}
for (const b of document.querySelectorAll('#dev button, #keys button')) b.tabIndex = -1;
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const p = { 1: 'a', 2: 't', 3: 'c' }[e.key];
  if (p) { state.p = p; update(); }
});

// ----- keyboard (Tyler, 2026-11-25) -----
// Tab moves between the sections (What, Where, Question, Mode, (i), Play,
// Stats, Settings; it wraps; Shift+Tab goes back). A tap of Shift on its own
// steps the keyboard to the next option in the section (round and round; in
// Where, North America opens on the way to the United States). Tab then picks
// that option and moves on; Enter picks it and stays; Esc goes back to the
// pick. The What dropdown opens on the first Shift.

const GROUPS = '#where, #qtype, #mode, #theme-seg, #what-list';
const groupOf = (el) => el?.closest?.(GROUPS) ?? null;
// The one Tab stop for a group, looked up fresh (the column is redrawn on a pick).
function anchorOf(id) {
  if (id === 'what-list') return $('#what-dd .dd-trigger');
  return $(`#${id} button[tabindex="0"]`);
}
// The options Shift steps through: the group's buttons, and in Where the
// United States too while North America is shut.
function stepFrom(el) {
  const trigger = el?.closest?.('.dd-trigger');
  if (trigger) {                       // What: open, and step past the pick
    setDD(true);
    return stepFrom(document.activeElement);
  }
  const g = groupOf(el);
  if (!g) return;
  const items = [...g.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null);
  const i = items.indexOf(el);
  let next = items[(i + 1) % items.length];
  // Where: after North America comes the United States, opening the folder.
  if (g.id === 'where' && el.closest('.folder') && !$('#where .kids') && sets.us && state.what !== 'city') {
    state.naOpen = true;
    buildColumn();
    next = $('#where .kids button');
  }
  next?.focus();
}

let shiftAlone = false;   // Shift went down and nothing else has happened since
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Shift') shiftAlone = false;
  else if (!e.repeat) shiftAlone = true;
  if (e.key === 'Tab' || e.key === 'Shift' || e.key === 'Enter') document.body.dataset.kb = '1';
});
document.addEventListener('keyup', (e) => {
  if (e.key !== 'Shift' || !shiftAlone) return;
  shiftAlone = false;
  if ($('#col').contains(document.activeElement)) stepFrom(document.activeElement);
});
document.addEventListener('pointerdown', () => { shiftAlone = false; delete document.body.dataset.kb; });

// Tab: pick what Shift stepped to, then the next section (wrapping in the column).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  e.preventDefault();
  let at = document.activeElement;
  const g = groupOf(at);
  if (g) {
    const id = g.id;
    if (at.tagName === 'BUTTON' && !at.classList.contains('pressed') && !at.disabled) at.click();   // pick it
    if (id === 'what-list' && state.ddOpen) setDD(false, false);
    at = anchorOf(id);
  }
  const items = [...document.querySelectorAll('#col button, #col a')].filter((b) => !b.disabled && b.offsetParent !== null && b.tabIndex >= 0);
  if (!items.length) return;
  const k = items.indexOf(at);
  const next = k < 0 ? (e.shiftKey ? items.at(-1) : items[0]) : items[(k + (e.shiftKey ? -1 : 1) + items.length) % items.length];
  next.focus();
});

// Esc: back to the pick (and the dropdown shut).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const g = groupOf(document.activeElement);
  if (g && g.id !== 'what-list') anchorOf(g.id)?.focus();
});

// A new window size: draw the preview again (the map refits; labels move).
let resizeTimer = null;
new ResizeObserver(() => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { for (const v of Object.values(views)) v.drawn = null; drawPreview(); }, 150);
}).observe($('#mapwrap'));
syncSettings();
update();
$('#play-btn').focus();
window.sketch = { state, views, chosen, update };
