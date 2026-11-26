// Menu sketch (2026-11-25; Tyler: clear and approachable, one or two
// decisions, no region click that starts a round before it's set up, and a
// visual from the real game that shows what is about to happen).
//
// The column asks What (the quiz), Where (a region, or the United States,
// which brings its own map), then Level, then Play. The right side is a
// preview: the round's first moment on the real map, drawn with the game's
// own rules (game.js modeRules) and styles: borders or plain land, the dots,
// a pin, the island panels, the question, the bar.
//
// Level comes two ways (the switch hides in the bottom-right corner, keys 1
// and 2):
//   1  One scale: each quiz's combinations of Click / Type and Easy / Normal
//      / Hard as one ladder, easiest first (Capitals already works so).
//   2  Two choices: Question (Click | Type) and Mode (Easy | Normal | Hard),
//      as the game has them now, rows hidden where a quiz has no such choice.
// Words are placeholders. Nothing is saved; settings change only the preview.

import { loadSet, placesInScope, scopeOf, capitalOf, pinSpots, flagOf } from '../src/sets.js';
import { createMap } from '../src/map.js';
import { viewOf, mainShapes } from '../src/layout.js';
import { createPanels } from '../src/panels.js';
import { createFlagBoard } from '../src/flags.js';
import { modeRules } from '../src/game.js';
import { drawTicks } from '../src/ticks.js';
import { loadSettings, applySettings, TOGGLES } from '../src/settings.js';

const $ = (s) => document.querySelector(s);
const root = document.documentElement;

// ----- what can be asked -----

const WHAT = [
  { id: 'location', name: (n) => cap(n.many) },
  { id: 'capital', name: () => 'Capitals' },
  { id: 'flag', name: () => 'Flags' },
  { id: 'city', name: () => 'Cities', worldOnly: true },
];
const UNSAVED = new Set(['capital', 'flag', 'city']);
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

// Version 1: one ladder per quiz, easiest first (the builder's order, to be
// argued with). Recall (typing) is put above recognition (clicking) with
// the same help; taking the borders away is the bigger step.
const LADDERS = {
  location: [['locate', 'easy'], ['locate', 'normal'], ['name', 'easy'], ['name', 'normal'], ['locate', 'hard'], ['name', 'hard']],
  capital: [['locate', 'easy'], ['name', 'normal'], ['name', 'hard']],
  flag: [['locate', 'normal'], ['name', 'normal']],
  city: [['locate', 'easy'], ['locate', 'normal'], ['name', 'easy'], ['name', 'normal'], ['name', 'hard'], ['locate', 'hard']],
};

// A short name for each rung (version 1), and what the round does (both).
// n: the set's noun (country / state).
const LABEL = (n) => ({
  'location:locate:easy': 'Click · borders · 3 tries',
  'location:locate:normal': 'Click · borders',
  'location:name:easy': 'Name · borders',
  'location:name:normal': 'Name · no borders',
  'location:locate:hard': 'Click · no borders',
  'location:name:hard': 'Name · at a pin',
  'capital:locate:easy': `Click the capital's ${n.one}`,
  'capital:name:normal': 'Name the capital · capitals marked',
  'capital:name:hard': 'Name the capital, then place it',
  'flag:locate:normal': 'Click the flag',
  'flag:name:normal': `Name the flag's ${n.one}`,
  'city:locate:easy': 'Click the dot · borders · 3 tries',
  'city:locate:normal': 'Click the dot · no borders',
  'city:name:easy': 'Name · borders',
  'city:name:normal': 'Name · no borders',
  'city:name:hard': 'Name · only its dot',
  'city:locate:hard': 'Click its spot · no dots',
});
const EXPLAIN = (n) => ({
  'location:locate:easy': `A ${n.one} is named: click it. Borders are drawn. 3 tries; answered ${n.many} stay coloured and can't be clicked again.`,
  'location:locate:normal': `A ${n.one} is named: click it. Borders are drawn. 2 tries; only your latest answer stays coloured.`,
  'location:locate:hard': `A ${n.one} is named: click it on plain land, no borders. A click just outside it still counts.`,
  'location:name:easy': `A ${n.one} is shown in blue: type its name. Borders are drawn; one letter off still counts.`,
  'location:name:normal': `A ${n.one} is shown in blue on plain land: type its name, spelled right.`,
  'location:name:hard': `A pin on plain land: type the ${n.one} it's in.`,
  'capital:locate:easy': `A capital is named: click its ${n.one}. Every capital is marked. 3 tries.`,
  'capital:name:normal': `A ${n.one} is shown with every capital marked: type its capital. One letter off still counts.`,
  'capital:name:hard': `A ${n.one} is shown, no capitals: type its capital, spelled right, then click where it is.`,
  'flag:locate:normal': `A ${n.one} is named: click its flag among the region's flags. 3 tries; answered flags fade.`,
  'flag:name:normal': `A flag is shown: type its ${n.one}, spelled right. 2 tries.`,
  'city:locate:easy': 'A city is named: click its dot. Borders are drawn. 3 tries; answered cities stay coloured.',
  'city:locate:normal': 'A city is named: click its dot. No borders. 2 tries.',
  'city:locate:hard': 'A city is named: click where it is. No dots, no borders; within 75 km counts.',
  'city:name:easy': 'A city is shown in blue: type it and its country. Borders are drawn; one letter off still counts.',
  'city:name:normal': 'A city is shown in blue, no borders, the other cities marked: type it and its country.',
  'city:name:hard': 'Only the city is shown, on plain land: type it and its country.',
});
const MODE_WORD = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const QTYPE_WORD = { locate: 'Click', name: 'Type' };

// ----- samples for the preview: a question and a few earlier answers -----

const SAMPLE = {
  world: ['BRA', 'AUS', 'CAN', 'IND'], africa: ['KEN', 'NGA', 'EGY', 'ZAF'], asia: ['MNG', 'IND', 'CHN', 'IRN'],
  europe: ['POL', 'FRA', 'ESP', 'SWE'], 'north-america': ['MEX', 'USA', 'CAN', 'CUB'],
  'south-america': ['PER', 'BRA', 'ARG', 'CHL'], oceania: ['PNG', 'AUS', 'NZL', 'FJI'], all: ['US-CO', 'US-TX', 'US-CA', 'US-NY'],
};
const CITY_SAMPLE = {
  world: 'city:tokyo', africa: 'city:nairobi', asia: 'city:tokyo', europe: 'city:paris',
  'north-america': 'city:chicago', 'south-america': 'city:buenos-aires', oceania: 'city:sydney',
};

// ----- state (from the address; nothing remembered) -----

const params = new URLSearchParams(location.search);
const state = {
  v: params.get('v') === '2' ? '2' : '1',
  what: WHAT.some((w) => w.id === params.get('what')) ? params.get('what') : 'location',
  where: params.get('where') || 'europe',
  rung: { location: 3, capital: 1, flag: 0, city: 1 },    // version 1, per quiz
  qtype: 'locate', mode: 'normal',                        // version 2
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

// One map (and its panels) per set, each in its own holder; only one shows.
const views = {};
function addView(id, set) {
  const holder = $(id === 'us' ? '#map-us' : '#map-world');
  const map = createMap(holder, { places: set.places, shapes: mainShapes(set), lakes: set.lakes });
  views[id] = { set, map, holder, drawn: null };
}
addView('world', sets.world);
// The panels live in one container: rebuilt for whichever set shows.
let panels = null, panelsSet = null;
const board = createFlagBoard($('#flags'), sets.world);
let usBoard = null;
const usLoaded = loadSet('us').then((set) => {
  sets.us = set;
  addView('us', set);
  usBoard = createFlagBoard($('#flags'), set);
});
if (state.where === 'us') await usLoaded;
usLoaded.then(() => update());

// ----- the column -----

function buildColumn() {
  const set = setOf(state.where);
  // What
  $('#what').replaceChildren(...WHAT.map((w) => {
    const b = button(w.name(set.noun), state.what === w.id, () => { state.what = w.id; update(); });
    b.disabled = w.worldOnly && state.where === 'us';
    if (b.disabled) b.title = 'World only';
    return b;
  }));
  // Where: World's regions, then the United States (its own map).
  const places = [...sets.world.scopes.map((s) => ({ id: s.id, name: s.name, set: sets.world, scope: s.id })),
                  { id: 'us', name: 'United States', set: sets.us, scope: 'all' }];
  $('#where').replaceChildren(...places.map((p) => {
    const layer = state.what === 'location' ? 'location' : state.what;
    const ok = Boolean(p.set) && !(p.id === 'us' && state.what === 'city');
    const n = !p.set ? '…' : ok ? placesInScope(p.set, p.scope, p.set.layers?.[layer] || layer === 'location' ? layer : 'location').length : '';
    const b = button('', state.where === p.id, () => { state.where = p.id; update(); });
    b.innerHTML = `<span>${p.name}</span><span class="count">${n}</span>`;
    b.disabled = !ok;
    if (!ok && p.set) b.title = 'No cities for the United States';
    if (p.id === 'us') b.classList.add('us');
    return b;
  }));
  // Level
  $('#ladder').hidden = state.v !== '1';
  $('#two').hidden = state.v !== '2';
  const L = LABEL(set.noun);
  if (state.v === '1') {
    const rungs = LADDERS[state.what];
    $('#ladder').replaceChildren(...rungs.map(([q, m], i) => {
      const b = button('', state.rung[state.what] === i, () => { state.rung[state.what] = i; update(); });
      b.innerHTML = `<span class="n">${i + 1}</span><span>${L[`${state.what}:${q}:${m}`]}</span>`;
      return b;
    }));
  } else {
    $('#q-pair').hidden = state.what === 'capital';   // capitals: the modes are the rungs
    $('#m-pair').hidden = state.what === 'flag';      // flags: no modes
    $('#qtype').replaceChildren(...['locate', 'name'].map((q) => button(QTYPE_WORD[q], state.qtype === q, () => { state.qtype = q; update(); })));
    $('#mode').replaceChildren(...['easy', 'normal', 'hard'].map((m) => button(MODE_WORD[m], state.mode === m, () => { state.mode = m; update(); })));
  }
}

function button(text, on, onclick) {
  const b = document.createElement('button');
  b.textContent = text;
  b.classList.toggle('pressed', on);
  b.setAttribute('aria-pressed', String(on));
  b.onclick = onclick;
  return b;
}

// What the round would be: its layer, question type and mode.
function chosen() {
  if (state.v === '1') {
    const [qtype, mode] = LADDERS[state.what][state.rung[state.what]];
    return { layer: state.what, qtype, mode };
  }
  if (state.what === 'capital') return { layer: 'capital', qtype: state.mode === 'easy' ? 'locate' : 'name', mode: state.mode };
  if (state.what === 'flag') return { layer: 'flag', qtype: state.qtype, mode: 'normal' };
  return { layer: state.what, qtype: state.qtype, mode: state.mode };
}

function levelWords(c) {
  const set = setOf(state.where);
  if (state.v === '1') return `Level ${state.rung[state.what] + 1}: ${LABEL(set.noun)[`${c.layer}:${c.qtype}:${c.mode}`]}`;
  if (c.layer === 'capital') return MODE_WORD[c.mode];
  if (c.layer === 'flag') return QTYPE_WORD[c.qtype];
  return `${QTYPE_WORD[c.qtype]} · ${MODE_WORD[c.mode]}`;
}

// ----- the preview -----

function drawPreview() {
  const c = chosen();
  const view = views[state.where === 'us' ? 'us' : 'world'];
  const { set, map } = view;
  const scope = scopeOf(set, scopeIdOf(state.where));
  const rules = modeRules(c.qtype, c.mode, c.layer);
  const typed = c.qtype === 'name';
  const flags = c.layer === 'flag';
  const key = `${c.layer}:${c.qtype}:${c.mode}`;

  // The page's attributes, as main.js sets them during a round.
  if (!rules.borders && !flags) root.dataset.map = 'plain'; else delete root.dataset.map;
  if (c.layer !== 'location') root.dataset.layer = c.layer; else delete root.dataset.layer;
  if (rules.place || rules.hidePoints) root.dataset.points = 'hidden'; else delete root.dataset.points;
  if (typed) document.body.dataset.q = 'name'; else delete document.body.dataset.q;

  for (const v of Object.values(views)) v.holder.hidden = v !== view;
  if (view.drawn !== scope.id) {
    map.setView(viewOf(set, scope, placesInScope(set, scope.id).map((p) => p.id)));
    view.drawn = scope.id;
  }
  if (panelsSet !== set.id) {
    panels = createPanels({ main: map, set, container: $('#panels'), areas: $('#panel-areas'), onClick: () => {} });
    panelsSet = set.id;
  }

  // Marks: the question and a few earlier answers, by the mode's rules.
  map.clearMarks();
  map.setPin(null);
  panels.setPin(null);
  const [askedId, ...earlier] = SAMPLE[scope.id];
  const answered = rules.tintFor === Infinity ? [[earlier[0], 'tint-1'], [earlier[1], 'tint-1'], [earlier[2], 'tint-2']]
    : [[earlier[0], 'tint-1']];
  let points = null, prompt = '', asked = askedId;
  const n = set.noun;

  if (c.layer === 'city') {
    const cities = placesInScope(set, scope.id, 'city');
    asked = CITY_SAMPLE[scope.id] ?? cities[0]?.id;
    const others = cities.filter((x) => x.id !== asked);
    points = rules.points ? cities.map((x) => ({ id: x.id, lonLat: x.at })) : null;
    const city = set.cityById.get(asked);
    prompt = typed ? 'Name this city and its country' : `Click on <b>${city?.name ?? ''}</b>`;
    if (!rules.hidePoints || typed) {
      for (const [i, [, cls]] of answered.entries()) if (others[i]) map.mark(others[i].id, cls);
    }
    if (typed) map.mark(asked, 'asked');
    if (typed && rules.hidePoints) points = [{ id: asked, lonLat: city.at }];
  } else if (c.layer === 'capital') {
    const targets = placesInScope(set, scope.id, 'capital');
    points = rules.points ? targets.map((t) => ({ id: t.id, lonLat: t.capital.at })) : null;
    const capital = capitalOf(set, askedId);
    if (!typed) {
      prompt = `<b>${capital?.name ?? ''}</b>: click its ${n.one}`;
      for (const [id, cls] of answered) { map.mark(id, cls); if (rules.lockAnswered) map.mark(id, 'off'); }
    } else {
      prompt = 'Name this capital';
      map.mark(askedId, 'asked');
      map.mark(earlier[0], 'tint-1');
    }
  } else if (!flags) {
    prompt = typed ? `Name this ${n.one}` : `Click on <b>${set.byId.get(askedId)?.name ?? ''}</b>`;
    // Typing Normal colours nothing during the round (main.js); Hard shows a pin.
    if (!(typed && !rules.borders && !rules.pin)) {
      for (const [id, cls] of answered) { map.mark(id, cls); if (rules.lockAnswered) map.mark(id, 'off'); }
    }
    if (typed && rules.pin) {
      const spot = pinSpots(set, askedId)[0];
      map.setPin(spot);
      panels.setPin(spot);
    } else if (typed) map.mark(askedId, 'asked');
  }
  map.setPoints(points);
  panels.setPoints(points);
  panels.show(scope.id, !flags, c.layer, true);

  // Flags: the board in place of the map.
  $('#flags').hidden = !flags;
  const b = state.where === 'us' ? usBoard : board;
  b.clear();
  if (flags) {
    const ids = placesInScope(set, scope.id, 'flag').map((p) => p.id).filter((id) => flagOf(set, id));
    if (typed) { b.one(askedId); prompt = `Name this flag's ${n.one}`; }
    else {
      b.grid(shuffleFixed(ids));
      for (const id of earlier.slice(0, 2)) { b.mark(id, 'tint-1'); b.mark(id, 'off'); }
      prompt = `Click the flag of <b>${set.byId.get(askedId)?.name ?? ''}</b>`;
    }
  }

  // The question, the progress, the bar: as a round's first moment.
  const total = placesInScope(set, scope.id, c.layer === 'location' ? 'location' : c.layer).length;
  $('#caption').textContent = `Preview · ${state.where === 'us' ? 'United States' : scope.name}`;
  $('#prompt').innerHTML = prompt;
  $('#progress').innerHTML = `<span class="n">1</span><span class="of">/${total}</span>`;
  const tag = c.layer === 'location' ? `${QTYPE_WORD[c.qtype]} · ${MODE_WORD[c.mode]}`
    : c.layer === 'flag' ? `Flags · ${QTYPE_WORD[c.qtype]}` : `${WHAT.find((w) => w.id === c.layer).name(n)} · ${MODE_WORD[c.mode]}`;
  $('#mode-tag').textContent = tag;
  $('#answer').hidden = !typed;
  for (const k of document.querySelectorAll('#keys kbd')) k.textContent = (typed ? 'Alt+' : '') + k.textContent.replace('Alt+', '');
  // Esc stays Esc.
  document.querySelectorAll('#keys kbd')[2].textContent = 'Esc';

  // The words in the column.
  $('#explain').textContent = EXPLAIN(n)[key] ?? '';
  $('#unsaved').hidden = !UNSAVED.has(c.layer);
  $('#unsaved').textContent = `${WHAT.find((w) => w.id === c.layer).name(n)} rounds aren't saved yet.`;
  $('#go-line').textContent = `${state.where === 'us' ? 'United States' : scope.name} · ${WHAT.find((w) => w.id === state.what).name(n)} · ${levelWords(c)}`;

  requestAnimationFrame(redrawTicks);
}

// A fixed shuffle, so the grid doesn't jump on every change.
function shuffleFixed(ids) {
  const h = (s) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return [...ids].sort((a, b) => h(a) - h(b));
}

function redrawTicks() {
  const view = views[state.where === 'us' ? 'us' : 'world'];
  const hud = $('#hud-tl');
  const flags = chosen().layer === 'flag';
  if (flags) { $('#ticks').replaceChildren(); placeBoard(); return; }
  drawTicks($('#ticks'), view.map, { top: hud.offsetTop + hud.offsetHeight + 6, leftGaps: [] });
}
function placeBoard() {
  const tl = $('#hud-tl'), tr = $('#hud-tr');
  $('#flags').style.top = Math.max(tl.offsetTop + tl.offsetHeight, tr.offsetTop + tr.offsetHeight) + 12 + 'px';
  (state.where === 'us' ? usBoard : board).fit?.();
}

function update() {
  const url = new URL(location.href);
  url.searchParams.set('v', state.v);
  url.searchParams.set('what', state.what);
  url.searchParams.set('where', state.where);
  history.replaceState(null, '', url);
  const had = document.activeElement?.closest('#col') ? document.activeElement.closest('section, #two')?.id : null;
  buildColumn();
  drawPreview();
  syncDev();
  // Keep the keyboard where it was: on the picked button of the same group.
  if (had) document.querySelector(`#${had} button.pressed`)?.focus();
}

// ----- settings (the preview only) -----

$('#toggles').replaceChildren(...TOGGLES.map((t) => {
  const b = document.createElement('button');
  b.className = 'check';
  b.dataset.toggle = t.id;
  b.textContent = { outlines: 'Country outlines', graticule: 'Latitude/longitude lines', latLabels: 'Latitude labels',
                    lonLabels: 'Longitude labels', muted: 'Muted colours' }[t.id];
  b.onclick = () => { settings = applySettings({ ...settings, [t.id]: !settings[t.id] }); syncSettings(); redrawTicks(); };
  return b;
}));
for (const b of document.querySelectorAll('[data-theme-pick]')) {
  b.onclick = () => { settings = applySettings({ ...settings, theme: b.dataset.themePick }); syncSettings(); syncDev(); };
}
function syncSettings() {
  for (const b of document.querySelectorAll('[data-theme-pick]')) b.classList.toggle('pressed', b.dataset.themePick === settings.theme);
  for (const b of document.querySelectorAll('[data-toggle]')) b.setAttribute('aria-pressed', String(settings[b.dataset.toggle]));
}
$('#to-settings').onclick = () => {
  const open = $('#settings').hidden;
  $('#settings').hidden = !open;
  $('#to-settings').setAttribute('aria-expanded', String(open));
  $('#to-settings').classList.toggle('pressed', open);
};
document.addEventListener('click', (e) => {
  if (!$('#settings').hidden && !e.target.closest('#settings, #to-settings')) $('#to-settings').click();
});

// ----- play (the sketch only says what it would start) -----

let toastTimer = null;
$('#play-btn').onclick = () => {
  $('#toast').textContent = `In the game this starts: ${$('#go-line').textContent}`;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 2200);
};

// ----- the sketch's switches: bottom-right speck, keys 1 and 2 -----

function syncDev() {
  for (const b of document.querySelectorAll('[data-dev="v"] button')) b.classList.toggle('pressed', b.dataset.value === state.v);
  const dark = root.dataset.theme === 'dark' || (root.dataset.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  for (const b of document.querySelectorAll('[data-dev="theme"] button')) b.classList.toggle('pressed', b.dataset.value === (dark ? 'dark' : 'light'));
}
for (const b of document.querySelectorAll('[data-dev="v"] button')) b.onclick = () => { state.v = b.dataset.value; update(); };
for (const b of document.querySelectorAll('[data-dev="theme"] button')) {
  b.onclick = () => { settings = applySettings({ ...settings, theme: b.dataset.value }); syncSettings(); syncDev(); };
}
for (const b of document.querySelectorAll('#dev button, #keys button, #flags button')) b.tabIndex = -1;
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === '1' || e.key === '2') { state.v = e.key; update(); }
});

// The column's Tab order wraps inside it (as the game's menu does).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const items = [...document.querySelectorAll('#col button, #col a')].filter((b) => !b.disabled && b.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items.at(-1), at = document.activeElement;
  if (!items.includes(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
});

new ResizeObserver(() => requestAnimationFrame(redrawTicks)).observe($('#mapwrap'));
syncSettings();
update();
$('#play-btn').focus();
window.sketch = { state, views, chosen, update };
