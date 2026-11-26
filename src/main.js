// Boot, and switching between the menu, a round, and the end screen.
// Ties the map (drawing), the game (rules) and the store (saving) together.
//
// The map set comes from the address: index.html?set=us, else the one last
// picked on the menu's Map row (sets.js, chosenSet), else World. Picking
// another reloads the page with it (waiting for the clicks to be saved).
//
// In a round, every action other than clicking the map has a key. A
// button's key is in its data-key attribute (several keys separated by
// spaces); the first one is shown on the button. Pressing a key clicks the
// visible, enabled button that has it. Keys are placeholders (Tyler's call).
// The menu and end screen have no keys: Tab / Shift+Tab move between their
// buttons (wrapping around inside the panel), and Enter or Space presses one.
// Each screen puts focus on its most likely button when it opens.
//
// Typing rounds (question type "name", 2026-11-21) type into the box in the
// bar, so the keys are Alt + the same letter (shown as [Alt+D]); Esc is
// still Pause, and Enter answers. Tab moves between the box and the
// bar's buttons, wrapping around, and Undo, I don't know and Resume put
// the focus back in the box.
//
// Capitals (layer "capital"; Tyler's ladder, 2026-11-22): the modes are
// rungs, so the menu's Question row is hidden and the mode picks the
// question type (CAPITAL_QTYPE). Easy: a capital is named, click its
// country, with every capital marked as a dot (map.setPoints, not
// clickable). Normal: the country is shown with every capital marked,
// type its capital. Hard: the country is shown, type its capital, then
// click where it is (the place step, game.js). Their answers are NOT saved
// yet (PAUSED_LAYERS): Tyler is trying it out, and says when to start.
//
// Flags (layer "flag"; Tyler, 2026-11-22): Seterra's two modes, and neither
// uses the map (a deliberate exception to PLAN.md's "the map is the
// interface"). The flag board (src/flags.js) takes the map's place. The
// Question row picks the mode: Click = a country is named, click its flag in
// a grid of every flag in the region (shuffled once per round); Type = a flag
// is shown, type its country. No Easy / Normal / Hard (rounds run as
// 'normal'; game.js gives every mode the same rules). Not saved yet either.
//
// Cities (layer "city"; Tyler, 2026-11-25): the world's 75 major cities
// (data/sets/world/layers/city.json), each in one country. The Question row
// is back (Click | Type), and each mode takes away one kind of context
// (game.js, LAYER_MODES.city). Click: a city is named, click its dot (Easy:
// borders, answered dots locked; Normal: no borders); Hard: no dots, click
// its spot, judged by ground distance (cityAt). Type: a city's dot is blue
// (Hard: the only dot, on plain land); type the city and its country in one box
// (names.js, createCityNames). Feedback names the country. Not saved yet.

import './storage.js';  // moves the old storage keys first
import { createMap, MAP_SETTINGS } from './map.js';
import { SETTINGS, MODES, MODE_NAMES, MODE_IN_V1, modeRules, newRound, click, skip, undo, canUndo, pause, resume,
         current, score, elapsed, misses, askKey, outcome, endOutcome, shownResults,
         lockedPlaces, shuffled } from './game.js';
import { questionFor, LAYERS, answerId } from './questions.js';
import { createStore } from './store.js';
import { loadSet, scopeOf, placesInScope, pinSpots, capitalOf, capitalsOf, capitalTargetId, flagOf, SETS, chosenSet,
         rememberSet } from './sets.js';
import { createFlagBoard } from './flags.js';
import { createNames, createCapitalNames, createCityNames, nameKey } from './names.js';
import { THEMES, TOGGLES, loadSettings, saveSettings, applySettings } from './settings.js';
import { drawTicks } from './ticks.js';
import { viewOf, mainShapes, drawnElsewhere } from './layout.js';
import { createPanels } from './panels.js';
import { readLog, localParts } from './history.js';

const $ = (sel) => document.querySelector(sel);
const SET_NAME = chosenSet();
const QTYPES = ['locate', 'name'];  // click, type (the menu's Question row)
const CAPITAL_QTYPE = { easy: 'locate', normal: 'name', hard: 'name' };  // capitals: the mode's rung
const TINTS = ['tint-1', 'tint-2', 'tint-3', 'tint-miss'];
// Layers whose answers aren't written to the log (Tyler, 2026-11-21:
// "pause data collection on capitals until I tell you"). The round works
// as usual; only store.save is skipped. Empty this to start saving.
const PAUSED_LAYERS = new Set(['capital', 'flag', 'city']);

// A session names every line it writes, and session + seq is a line's
// identity (readers drop repeats by it), so two sessions must never share
// a name: the start time (ms, base 36) makes that so, and the random part
// keeps two pages opened in the same millisecond apart.
const session = 's-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
let roundCount = 0;
let seq = 0;  // numbers every log line of this session, so an undo line can point at one
let set, map, panels, board, round, timerId, feedbackTimer, names, capitalNames, cityNames;
let boardFor = null;     // the question a typing flags round's board was drawn for
let panelsOn = loadPanelsOn();  // island panels shown (I), remembered in this browser
let seenToday = new Set();
let dayKey = today();
let mode = loadMode();
let qtype = loadQtype();
let layer = loadLayer();
let zoomedFor = null;    // the question World's typing zoom was last set for
let lastScopeId = null;  // the menu focuses this region's button when it opens
let view = applySettings(loadSettings());  // theme and map elements (menu, "Settings")

// The chosen mode is remembered in this browser (a convenience only).
// atlas-cognita.mode is the old two-mode key (geo-trainer.mode before the
// rename; src/storage.js moved it), read once with the old meanings.
const MODE_LABEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const LAYER_LABEL = { location: 'Countries', capital: 'Capitals', flag: 'Flags', city: 'Cities' };
// n: what the set's places are called (set.noun: country/countries, state/states).
const MODE_NOTE = (n) => ({
  capital: {
    easy: `A capital is named: click its ${n.one}. Every capital is marked. ${modeRules('locate', 'easy', 'capital').maxAttempts} tries.`,
    normal: `A ${n.one} is shown with every capital marked: type its capital. ${modeRules('name', 'normal', 'capital').maxAttempts} tries; the spelling must be right.`,
    hard: `A ${n.one} is shown: type its capital, then click where it is. A click too far away makes it a miss.`,
  },
  locate: {
    easy: `${MODES.easy.maxAttempts} tries; answered ${n.many} stay coloured and can't be clicked again.`,
    normal: `${MODES.normal.maxAttempts} tries; answered ${n.many} stay clickable and stay coloured only until the next answer.`,
    hard: `Like Normal, with no borders: know where it is, not its shape. A click just outside a ${n.one} still counts.`,
  },
  // Cities (wording is a placeholder).
  'city-locate': {
    easy: `A city is named: click its dot. Borders shown; ${modeRules('locate', 'easy', 'city').maxAttempts} tries; answered cities stay coloured and can't be clicked again.`,
    normal: `A city is named: click its dot. No borders; ${modeRules('locate', 'normal', 'city').maxAttempts} tries.`,
    hard: `A city is named: click where it is, with no dots and no borders. Within ${modeRules('locate', 'hard', 'city').placeKm} km or ${modeRules('locate', 'hard', 'city').placePx} px counts.`,
  },
  'city-name': {
    easy: `A city is shown: type it and its country ("Osaka, Japan"). Borders shown; ${modeRules('name', 'easy', 'city').maxAttempts} tries; one letter off still counts; answered cities stay coloured.`,
    normal: 'A city is shown: type it and its country. No borders; the other cities are still marked.',
    hard: 'Only the city is marked, on plain land: type it and its country.',
  },
  name: {
    easy: `${modeRules('name', 'easy').maxAttempts} tries; one letter off still counts; answered ${n.many} stay coloured and can't be named again.`,
    normal: `No borders: only the ${n.one} to name is outlined, and the spelling must be right.`,
    hard: `No borders and no outline: a pin shows where, and you name the ${n.one}.`,
  },
});
// Flags: one note per question type (no modes). Wording is a placeholder.
// n: what the set's places are called (set.noun).
const FLAG_NOTE = (n) => ({
  locate: `A ${n.one} is named: click its flag among every flag in the region. ${modeRules('locate', 'normal', 'flag').maxAttempts} tries; answered flags fade.`,
  name: `A flag is shown: type its ${n.one}. ${modeRules('name', 'normal', 'flag').maxAttempts} tries; the spelling must be right.`,
});
// The Question row's titles, per quiz.
const QTYPE_TITLE = (n) => ({
  location: { locate: 'A place is named: click it on the map', name: 'A place is shown on the map: type its name' },
  flag: { locate: `A ${n.one} is named: click its flag`, name: `A flag is shown: type its ${n.one}` },
  city: { locate: 'A city is named: click it on the map', name: 'A city is shown on the map: type it and its country' },
});
const titleKey = (l) => (l === 'flag' || l === 'city' ? l : 'location');
function loadPanelsOn() {
  try { return localStorage.getItem('atlas-cognita.panels') !== 'off'; } catch { return true; }
}
function setPanelsOn(on) {
  panelsOn = on;
  try { localStorage.setItem('atlas-cognita.panels', on ? 'on' : 'off'); } catch { /* not remembered */ }
  showPanels();
}

function loadMode() {
  try {
    const m = localStorage.getItem('atlas-cognita.difficulty');
    if (MODES[m]) return m;
    return MODE_IN_V1[localStorage.getItem('atlas-cognita.mode')] || 'normal';
  } catch { return 'normal'; }
}
function loadQtype() {
  try {
    const q = localStorage.getItem('atlas-cognita.question');
    return QTYPES.includes(q) ? q : 'locate';
  } catch { return 'locate'; }
}
function loadLayer() {
  try {
    const l = localStorage.getItem('atlas-cognita.layer');
    return LAYERS.includes(l) ? l : 'location';
  } catch { return 'location'; }
}
function setLayer(l) {
  layer = l;
  try { localStorage.setItem('atlas-cognita.layer', l); } catch { /* not remembered */ }
  updateModeButtons();
}
function setQtype(q) {
  qtype = q;
  try { localStorage.setItem('atlas-cognita.question', q); } catch { /* not remembered */ }
  updateModeButtons();
}
function setMode(m) {
  mode = m;
  try { localStorage.setItem('atlas-cognita.difficulty', m); } catch { /* not remembered */ }
  updateModeButtons();
}
function updateModeButtons() {
  for (const b of document.querySelectorAll('[data-mode-pick]')) {
    const on = b.dataset.modePick === mode;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
  }
  for (const b of document.querySelectorAll('[data-qtype-pick]')) {
    const on = b.dataset.qtypePick === qtype;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
  }
  for (const b of document.querySelectorAll('[data-layer-pick]')) {
    const on = b.dataset.layerPick === layer;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
  }
  if (layer !== 'flag') $('#mode-note').textContent = MODE_NOTE(set.noun)[layer === 'location' ? qtype : layer === 'city' ? 'city-' + qtype : layer][mode];
  $('#qtype-note').textContent = layer === 'flag' ? FLAG_NOTE(set.noun)[qtype] : '';
  $('#qtype-note').hidden = layer !== 'flag';
  $('#layer-note').textContent = `${LAYER_LABEL[layer]} rounds aren't saved yet.`;
  $('#layer-note').hidden = !PAUSED_LAYERS.has(layer);
  for (const b of document.querySelectorAll('[data-qtype-pick]')) b.title = QTYPE_TITLE(set.noun)[titleKey(layer)][b.dataset.qtypePick];
  // A region's count is of what its rounds ask (US capitals: no D.C.).
  for (const b of document.querySelectorAll('#scopes [data-scope]')) {
    b.querySelector('.count').textContent = placesInScope(set, b.dataset.scope, set.layers?.[layer] ? layer : 'location').length;
  }
  $('#qtype-row').hidden = layer === 'capital';  // the capitals' modes are the rungs
  $('#mode-row').hidden = layer === 'flag';      // flags have no modes
}

// A typing round is on screen (its keys need Alt; the map can't be clicked).
const typingRound = () => Boolean(round?.question.typed);
const usesPin = () => typingRound() && round.settings.pin;
// Capitals Hard, after the name: the capital is placed by a click.
const placing = () => Boolean(round && round.step === 'place' && round.phase !== 'done');
const roundLayer = () => round?.question.layer ?? 'location';
const flagRound = () => roundLayer() === 'flag';  // the flag board instead of the map
const cityRound = () => roundLayer() === 'city';
// A place, a city or a capital target, by id (clicks, mix-ups and log lines carry any).
const placeOf = (id) => (id ? set.byId.get(id) ?? set.cityById.get(id) ?? set.capitalById.get(id) : undefined);

// ----- capitals: countries with several (Tyler, 2026-11-25) -----
// Each capital is its own target, answered by its country (answerId). Easy
// asks each by name. Normal and Hard ask the country once per capital, one
// after another (startRound groups them): the player names them in any
// order, so a target's capital is whichever was named for it (round.chosen,
// a number), or else the first not named yet.
const CAP_WORDS = ['', 'one', 'two', 'three', 'four'];
const pointIdsOf = (cid) => capitalsOf(set, cid).map((cap, i) => capitalTargetId(cid, cap, i));
function capitalsLeft(t, r = round) {
  const at = r.queue.findIndex((u) => u.id === t.id);
  const used = new Set(r.queue.slice(0, Math.max(at, 0))
    .filter((u) => answerId(u) === answerId(t) && r.chosen?.[u.id] !== undefined).map((u) => r.chosen[u.id]));
  return capitalsOf(set, answerId(t)).map((_, i) => i).filter((i) => !used.has(i));
}
function capitalShown(t, r = round) {
  if (!t.capital) return capitalOf(set, t.id);      // a country, not a round target
  if (!r?.question.typed) return t.capital;         // Easy: the one it asks
  const i = r.chosen?.[t.id] ?? capitalsLeft(t, r)[0] ?? t.capitalIndex;
  return capitalsOf(set, answerId(t))[i];
}
// "Pretoria (executive), Cape Town (legislative) and Bloemfontein (judicial)"
function capitalsList(cid, roles = true) {
  const parts = capitalsOf(set, cid).map((c) => (roles && c.role ? `${c.name} (${c.role})` : c.name));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
}
const severalCapitals = (cid) => capitalsOf(set, cid).length > 1;
// Typed capitals, after the first of several: "Name its other capital".
function capitalsPrompt(t) {
  const n = capitalsOf(set, answerId(t)).length, left = capitalsLeft(t).length;
  if (left === n) return `Name one of this ${set.noun.one}'s ${CAP_WORDS[n] ?? n} capitals`;
  return left === 1 ? 'Name its other capital' : `Name one of its other ${CAP_WORDS[left] ?? left} capitals`;
}
// Countries with several capitals asked one after another, each country's in their order.
function groupByAnswer(list) {
  const groups = new Map();
  for (const t of list) {
    if (!groups.has(answerId(t))) groups.set(answerId(t), []);
    groups.get(answerId(t)).push(t);
  }
  return [...groups.values()].flatMap((g) => g.sort((a, b) => (a.capitalIndex ?? 0) - (b.capitalIndex ?? 0)));
}
const countryOf = (city) => set.byId.get(city.country)?.name ?? city.country;
// A city with its country ("Osaka, Japan"), or its name alone when the city
// is its country (Singapore, Hong Kong; Tyler, 2026-11-25: name it once).
const cityLabel = (city) => (nameKey(city.name) === nameKey(countryOf(city)) ? city.name : `${city.name}, ${countryOf(city)}`);

// What is clicked or typed for a place in this round: its name, or its capital's.
// Cities: a typed answer is the city and its country ("Osaka, Japan").
function answerOf(place, r = round) {
  if (!place) return '';
  if (place.kind === 'city') return r?.question.typed ? cityLabel(place) : place.name;
  return r?.question.layer === 'capital' ? capitalShown(place, r)?.name ?? place.name : place.name;
}

const store = createStore({ onStatus: showSaving });

// Today's local day, by the same rule history.js uses for the log.
function today() {
  return localParts(Date.now()).day;
}

function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

// ----- buttons and keys -----

const KEY_NAMES = { Escape: 'Esc', ' ': 'Space' };

// Set a button's text, after its key: [D] I don't know ([Alt+D] in typing rounds).
function setLabel(button, text) {
  const key = (button.dataset.key || '').split(' ')[0];
  button.dataset.label = text;
  button.innerHTML = '';
  if (key) {
    const kbd = document.createElement('kbd');
    const name = KEY_NAMES[key] || key.toUpperCase();
    kbd.textContent = typingRound() && key.length === 1 ? 'Alt+' + name : name;
    button.append(kbd);
  }
  const word = document.createElement('span');
  word.className = 'word';  // dropped in a narrow typing bar (app.css)
  word.textContent = text;
  button.append(word);
}
function relabelKeys() {
  for (const b of document.querySelectorAll('#keys button[data-key]')) setLabel(b, b.dataset.label ?? b.textContent.trim());
}

// Tab inside an open panel cycles through its buttons instead of leaving it.
function wrapTab(e) {
  const panel = document.querySelector('.panel:not([hidden])');
  if (!panel) return;
  const items = [...panel.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  const at = document.activeElement;
  if (!panel.contains(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
}

// In a typing round, Tab goes round the answer box and the bar's buttons.
function wrapBarTab(e) {
  const box = $('#answer');
  const items = [box, ...$('#keys').querySelectorAll('button')]
    .filter((b) => !b.disabled && b.offsetParent !== null);
  if (!items.length) return;
  e.preventDefault();
  const i = items.indexOf(document.activeElement);
  const next = i < 0 ? (e.shiftKey ? items.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + items.length) % items.length;
  items[next].focus();
}

function onKey(e) {
  const typing = document.body.dataset.screen === 'game' && typingRound();
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) return typing ? wrapBarTab(e) : wrapTab(e);
  if (e.ctrlKey || e.metaKey || e.repeat) return;
  let key;
  if (typing) {
    const box = $('#answer');
    if (e.key === 'Escape') key = 'Escape';
    else if (e.altKey) {
      const letter = /^Key([A-Z])$/.exec(e.code);  // by position, so Alt never changes the letter
      if (!letter) return;
      key = letter[1].toLowerCase();
    } else {
      // A letter typed anywhere else goes into the box.
      if (e.target !== box && e.key.length === 1 && !box.disabled) box.focus();
      return;
    }
  } else {
    if (e.altKey) return;
    key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }
  for (const b of document.querySelectorAll('button[data-key]')) {
    if (b.disabled || b.offsetParent === null) continue;  // hidden or unusable
    if (b.dataset.key.split(' ').includes(key)) {
      e.preventDefault();
      b.click();
      return;
    }
  }
}

// ----- screens -----

// The bar stays on the end screen (without the in-round buttons). Hard
// mode's plain map is for the round only: the end screen has borders back.
function show(screen) {
  for (const id of ['menu', 'end']) $('#' + id).hidden = id !== screen;
  $('#bar').hidden = screen === 'menu';
  $('#keys').hidden = screen !== 'game';
  $('#hud').hidden = screen !== 'game';
  if (screen !== 'game' || typingRound()) $('#cursor-box').hidden = true;  // it names the answer
  setPaused(Boolean(screen === 'game' && round && round.pausedAt !== null));  // a new round is never paused
  if (screen === 'game' && round && !round.settings.borders) document.documentElement.dataset.map = 'plain';
  else delete document.documentElement.dataset.map;
  // Capitals rounds: the countries' own dots give way to the capitals'
  // (app.css). In Hard the one dot, the capital being placed, stays hidden
  // until it's answered; the end screen shows them all.
  const root = document.documentElement;
  if (screen !== 'menu' && round && roundLayer() !== 'location') root.dataset.layer = roundLayer();
  else delete root.dataset.layer;
  if (screen === 'game' && (round?.settings.place || round?.settings.hidePoints)) root.dataset.points = 'hidden';
  else delete root.dataset.points;
  if (screen !== 'menu' && typingRound()) document.body.dataset.q = 'name';
  else delete document.body.dataset.q;
  $('#answer').hidden = !(screen === 'game' && typingRound());
  $('#flags').hidden = !(screen !== 'menu' && round && flagRound());
  if (screen === 'menu') board?.clear();
  document.body.dataset.screen = screen;
  showPanels();
}

// Island panels, in the regions that have them, during a round and on its
// end screen (so the colours show there too). I hides or shows them.
// Insets (Alaska, Hawaii) are always shown, the menu's map included.
function showPanels() {
  const screen = document.body.dataset.screen;
  const has = Boolean(round && !flagRound() && panels.has(round.scope, roundLayer()));
  if (screen === 'menu') panels.show(set.scopes[0].id, true, 'location', false);
  else panels.show(round?.scope, Boolean(round) && !flagRound() && (screen === 'game' || screen === 'end'), roundLayer(), panelsOn);
  if (screen === 'game' && usesPin() && round.phase !== 'done') setPin(round.pins[current(round).id], current(round).id);
  const b = $('#panels-toggle');
  b.hidden = !has;
  b.classList.toggle('pressed', has && panelsOn);
  b.setAttribute('aria-pressed', String(has && panelsOn));
  if (map) redrawTicks();
}

// The view a scope is drawn with (src/layout.js: World centred on its
// countries, North America nudged; the rest as their boxes).
function viewFor(scope) {
  return viewOf(set, scope, placesInScope(set, scope.id).map((p) => p.id));
}

// ----- settings (on the menu) -----

function updateSettingsButtons() {
  for (const b of document.querySelectorAll('[data-theme-pick]')) {
    const on = b.dataset.themePick === view.theme;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
  }
  for (const b of document.querySelectorAll('[data-toggle]')) {
    b.setAttribute('aria-pressed', String(view[b.dataset.toggle]));
  }
}

function changeSettings(change) {
  view = applySettings({ ...view, ...change });
  saveSettings(view);
  updateSettingsButtons();
}

function setupSettings() {
  for (const b of document.querySelectorAll('[data-theme-pick]')) {
    if (THEMES.includes(b.dataset.themePick)) b.onclick = () => changeSettings({ theme: b.dataset.themePick });
  }
  for (const b of document.querySelectorAll('[data-toggle]')) {
    if (TOGGLES.some((t) => t.id === b.dataset.toggle)) {
      b.onclick = () => changeSettings({ [b.dataset.toggle]: !view[b.dataset.toggle] });
    }
  }
  updateSettingsButtons();
}

// ----- degrees along the edges, and the lat/long under the mouse -----

function redrawTicks() {
  const hud = $('#hud-tl');
  const top = $('#hud').hidden ? 14 : hud.offsetTop + hud.offsetHeight + 6;
  // No latitude labels where an island panel covers the left edge.
  const m = $('#map').getBoundingClientRect();
  const leftGaps = [...document.querySelectorAll('.island-panel')]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.left - m.left < 40)
    .map((r) => [r.top - m.top, r.bottom - m.top]);
  drawTicks($('#ticks'), map, { top, leftGaps });
  placeBoard();
}

// The flag board starts below the question and the progress.
function placeBoard() {
  const tl = $('#hud-tl'), tr = $('#hud-tr');
  if ($('#hud').hidden) { $('#flags').style.top = ''; return; }
  $('#flags').style.top = Math.max(tl.offsetTop + tl.offsetHeight, tr.offsetTop + tr.offsetHeight) + 12 + 'px';
}

const capital1 = (w) => w.charAt(0).toUpperCase() + w.slice(1);

function buildMenu() {
  $('#set-name').textContent = set.name;
  $('[data-toggle="outlines"]').textContent = `${capital1(set.noun.one)} outlines`;
  const places = $('[data-layer-pick="location"]');
  places.textContent = capital1(set.noun.many);
  places.title = `The ${set.noun.many} themselves`;
  $('[data-layer-pick="capital"]').title = `Each ${set.noun.one}'s capital`;
  $('[data-layer-pick="flag"]').title = `Each ${set.noun.one}'s flag (no map)`;
  $('[data-layer-pick="city"]').title = "The world's major cities";
  $('#set-picks').replaceChildren(...SETS.map((s) => {
    const b = document.createElement('button');
    b.dataset.setPick = s.id;
    b.textContent = s.name;
    const on = s.id === set.id;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
    b.onclick = () => { if (!on) switchSet(s.id); };
    return b;
  }));
  const list = $('#scopes');
  list.innerHTML = '';
  set.scopes.forEach((scope) => {
    const n = placesInScope(set, scope.id).length;
    const b = document.createElement('button');
    b.dataset.scope = scope.id;
    b.innerHTML = `<span>${scope.name}</span><span class="count">${n}</span>`;
    b.onclick = () => startRound(scope.id);
    list.appendChild(b);
  });
}

function showMenu() {
  stopTimer();
  hoverPoint(null);
  round = null;
  setPin(null);
  setPoints(null);
  relabelKeys();
  map.clearMarks();
  show('menu');
  map.setView(viewFor(set.scopes[0]));
  map.setZoomable(false);
  ($(`#scopes [data-scope="${lastScopeId}"]`) || $('#scopes button')).focus();
}

// ----- a round -----

function startRound(scopeId, targets = null, roundMode = mode, roundQtype = qtype, roundLayerId = layer) {
  const scope = scopeOf(set, scopeId);
  if (roundLayerId !== 'location' && !set.layers?.[roundLayerId]) roundLayerId = 'location';  // a set without that layer
  if (roundLayerId === 'capital') roundQtype = CAPITAL_QTYPE[roundMode];
  if (roundLayerId === 'flag') roundMode = 'normal';  // flags have no modes
  if (today() !== dayKey) { dayKey = today(); seenToday = new Set(); }
  roundCount += 1;
  lastScopeId = scopeId;
  const question = questionFor(roundLayerId, roundQtype);
  let list = targets || placesInScope(set, scopeId, roundLayerId);
  // Typed capitals: a country's several capitals one after another.
  const grouped = roundLayerId === 'capital' && question.typed;
  if (grouped) list = groupByAnswer(shuffled(list));
  round = newRound({
    id: 'r-' + roundCount,
    scope: scopeId,
    set: set.id,
    targets: list,
    settings: grouped ? { shuffle: false } : {},
    question,
    now: performance.now(),
    mode: roundMode,
    seenToday,
    replay: Boolean(targets),  // only "Replay misses" passes its own places
  });
  round.pins = {};
  round.chosen = {};  // capitals: target id -> the number of the capital named for it
  // Flags, Click: the grid holds every flag in the region (a replay too, so
  // the misses aren't found by elimination), shuffled apart from the queue
  // so a flag's place says nothing about when it's asked.
  round.gridOrder = roundLayerId === 'flag' ? shuffled(placesInScope(set, scopeId, 'flag').map((p) => p.id)) : null;
  zoomedFor = null;
  boardFor = null;
  map.clearMarks();
  hoveredPoint = null;
  setPin(null);
  feedback('');
  relabelKeys();
  $('#answer').value = '';
  // Capitals Easy and Normal: every capital in the region is a dot (a
  // replay too). Hard draws only the one being placed (syncPlacing).
  // Cities: every city in the region (a replay too, so misses aren't found
  // by elimination); in Click Hard they are there but hidden (app.css) until
  // one is coloured or shown.
  map.setPointHitRadius(cityRound() ? CITY_HIT_PX : null);
  setPoints(round.settings.points ? layerPoints(placesInScope(set, scopeId, roundLayerId)) : null);
  $('#caption').textContent = $('#end-caption').textContent = `Atlas Cognita · ${scope.name}`;
  show('game');  // first, so the map is fitted to the space left above the bar
  map.setView(viewFor(scope));
  // Typing rounds can zoom in a region too (Tyler, 2026-11-22); zoomToQuestion
  // takes it back to the whole region for each new question.
  map.setZoomable(!flagRound() && (Boolean(scope.zoom) || SETTINGS.zoomInRegions || round.question.typed));
  if (flagRound() && !round.question.typed) board.grid(round.gridOrder);
  $('#hint').hidden = !map.zoomable;
  if (usesPin()) pickPins();
  const how = round.question.typed ? 'Type' : 'Click';
  $('#mode-tag').textContent = roundLayer() === 'location'
    ? how + ' · ' + MODE_LABEL[round.mode]
    : LAYER_LABEL[roundLayer()] + ' · ' + (flagRound() ? how : cityRound() ? how + ' · ' + MODE_LABEL[round.mode] : MODE_LABEL[round.mode])
      + (PAUSED_LAYERS.has(roundLayer()) ? ' · not saved' : '');
  syncMarks();
  zoomToQuestion();
  updateBar();
  startTimer();
  focusBox();
}

// The fields every log line shares, for the current round. Added
// 2026-11-19 (no version bump, readers treat a missing field as unknown):
//   tz        minutes east of UTC when the line was written (-300 = UTC-5),
//             so a reader can find the local day even after travelling
//   round_ms  the round's clock at this line, pauses left out; the last line
//             of a round gives its playing time
//   replay    true on every line of a "Replay misses" round (absent otherwise)
function lineBase(type) {
  seq += 1;
  return {
    v: 2, type, seq, ts: nowIso(), tz: -new Date().getTimezoneOffset(), session,
    round: round.id, set: round.set,
    layer: round.question.layer, qtype: round.question.id, scope: round.scope, mode: round.mode,
    ...(round.replay ? { replay: true } : {}),
    round_ms: Math.round(elapsed(round, performance.now())),
  };
}

const lineOf = new WeakMap();  // answer event -> the log line written for it

// A place step's line is type "place" (capitals Hard): readers skip it for
// now, as they do any type they don't know. To settle before capitals are
// saved: how the stats read the two steps of one question.
function logEvent(ev) {
  const line = {
    ...lineBase(ev.step === 'place' ? 'place' : 'answer'),
    target: ev.target, clicked: ev.clicked, correct: ev.correct,
    attempt: ev.attempt, tries: round.settings.maxAttempts, ms: ev.ms, first_today: ev.first_today, left: ev.left,
    ...(ev.near ? { near: true } : {}),
    ...(ev.via ? { via: ev.via } : {}),
    ...(ev.typed !== undefined ? { typed: ev.typed } : {}),
    ...(ev.typo ? { typo: true } : {}),
    ...(ev.pin ? { pin: ev.pin } : {}),
    ...(ev.at ? { at: ev.at } : {}),
  };
  save(line);
  lineOf.set(ev, line);
  return line;
}

// Every log line goes through here: a paused layer's lines are dropped.
function save(line) {
  if (!PAUSED_LAYERS.has(line.layer)) store.save(line);
}

// Colour answered places by how they came out. In easy mode they're all
// coloured and locked ('off': not clickable); in normal and hard mode only
// the latest is coloured and none are locked. The answer waiting to be
// clicked is blue. `all` colours every one, mix-ups included (for the end
// of a round). Goes over the whole queue, so it also clears what an undo
// took back.
function syncMarks(all = false) {
  if (flagRound()) return syncBoard(all);
  // One ladder in every quiz (Tyler, 2026-11-26): Easy keeps every answer,
  // Normal the latest, Hard the latest until it fades (fadeLatest). The end
  // screen colours them all.
  const shown = new Set(all ? round.finished : shownResults(round));
  const faded = fadeLatest(shown, all);
  const locked = new Set(lockedPlaces(round));
  if (usesPin()) {
    const t = current(round);
    setPin(t && round.phase !== 'done' ? round.pins[t.id] : null, t?.id);
  }
  // Each target colours itself and its answer (a capital's country). A
  // country with several capitals takes the worst of theirs.
  const RANK = { 1: 0, 2: 1, mixed: 1, 3: 2, miss: 3 };
  const tint = new Map();
  const put = (id, o) => { if (!tint.has(id) || RANK[o] > RANK[tint.get(id)]) tint.set(id, o); };
  for (const t of round.queue) {
    const o = all ? endOutcome(round, t.id) : outcome(round, t.id);
    if (o === undefined || !shown.has(t.id)) continue;
    put(t.id, o);
    put(answerId(t), o);
  }
  // The answer waiting to be clicked; typing mode shows what is asked
  // (filled blue, or a pin in Hard; a capitals country with its capitals not named yet).
  const w = round.phase === 'revealed' ? current(round) : null;
  const reveal = new Set(w ? [w.id, answerId(w)] : []);
  const a = typingRound() && round.phase !== 'done' && round.settings.markAsked ? current(round) : null;
  const asked = new Set(!a ? [] : a.capital ? [answerId(a), ...capitalsLeft(a).map((i) => pointIdsOf(answerId(a))[i])] : [a.id]);
  const ids = new Set([...round.queue.flatMap((t) => [t.id, answerId(t)]), ...reveal, ...asked]);
  for (const id of ids) {
    for (const c of TINTS) map.unmark(id, c);
    const o = tint.get(id);
    if (o !== undefined) map.mark(id, o === 'miss' ? 'tint-miss' : o === 'mixed' ? 'tint-2' : 'tint-' + o);
    if (locked.has(id)) map.mark(id, 'off');
    else map.unmark(id, 'off');
    if (reveal.has(id)) map.mark(id, 'reveal');
    else map.unmark(id, 'reveal');
    if (asked.has(id)) map.mark(id, 'asked');
    else map.unmark(id, 'asked');
    if (faded === id) map.mark(id, 'faded');
    else map.unmark(id, 'faded');
  }
}

// Hard on plain land, click and type (Tyler, 2026-11-25 for Countries;
// 2026-11-26 Cities too; Capitals Hard keeps its borders and its colours):
// the latest answer shows in its colour, then fades back into the plain
// land after FADE_MS (app.css .faded; a city's dot fades out), so the map is
// plain again for the next question. A new
// answer, an undo or a "go on" after a miss starts it again; nothing fades
// while the answer waits to be clicked or typed. Returns the place faded now.
const FADE_MS = 3000;
let fade = { key: null, done: false, timer: null };
function fadeLatest(shown, all) {
  const on = !all && round.mode === 'hard' && !round.settings.borders && round.phase === 'asking';
  const id = on ? [...shown].at(-1) : undefined;
  const key = id === undefined ? null : `${round.id}|${round.finished.length}|${id}`;
  if (key !== fade.key) {
    clearTimeout(fade.timer);
    fade = { key, done: false, timer: key && setTimeout(() => { fade.done = true; if (round?.phase === 'asking') syncMarks(); }, FADE_MS) };
  }
  return fade.done ? id : null;
}

// Flags: the board's marks. Click: answered flags fade ('off', can't be
// clicked), the shown answer is outlined ('reveal'). Type: the asked flag,
// drawn again only when the question changes (so what was typed stays beside
// it), named once the answer is shown. The end screen (all) shows the
// round's flags as a grid in their colours, misses first (Tyler,
// 2026-11-23): END_ORDER, worst first, then the first tries, each group in
// the order asked. Click's flags that weren't asked (a replay shows the
// whole region) come last, uncoloured.
const END_ORDER = { miss: 0, 3: 1, 2: 2, mixed: 3, 1: 4 };
function syncBoard(all) {
  if (all) {
    const asked = round.queue.map((p) => p.id);
    const rank = (id) => END_ORDER[endOutcome(round, id)] ?? 5;
    const others = round.question.typed ? [] : round.gridOrder.filter((id) => !asked.includes(id));
    board.grid([...asked.sort((a, b) => rank(a) - rank(b)), ...others]);  // sort is stable: asked order within a group
    for (const { id } of round.queue) {
      const o = endOutcome(round, id);
      if (o !== undefined) board.mark(id, o === 'miss' ? 'tint-miss' : o === 'mixed' ? 'tint-2' : 'tint-' + o);
    }
    boardFor = null;
    return;
  }
  const t = current(round);
  if (round.question.typed) {
    const key = round.id + '|' + round.index;
    if (t && boardFor !== key) { board.one(t.id); boardFor = key; }
    if (t && round.phase === 'revealed') board.nameShown(t.name);
    return;
  }
  const locked = new Set(lockedPlaces(round));
  const waiting = round.phase === 'revealed' ? t.id : null;
  for (const id of round.gridOrder) {
    if (locked.has(id)) board.mark(id, 'off'); else board.unmark(id, 'off');
    if (id === waiting) board.mark(id, 'reveal'); else board.unmark(id, 'reveal');
  }
}

// A click on a flag in the grid (Flags, Click).
function onFlagPick(id) {
  if (!round || round.phase === 'done' || round.pausedAt !== null || !flagRound() || typingRound()) return;
  answer(id, false);
}

// Typing Hard: each place's pin, picked at the start of the round from its
// safe spots (data/sets/<set>/pins.json), so an undo goes back to the same
// one. Only spots inside the region's frame (Russia's stay in Europe on the
// Europe map), PIN_EDGE_PX in from its edges; if none are, the nearest to
// the middle.
// A place drawn only in an inset (Alaska) can have any of its spots.
const PIN_EDGE_PX = 24;
function pickPins() {
  const [w, h] = map.size;
  const away = new Set(drawnElsewhere(set));
  const inFrame = ([x, y]) => x >= PIN_EDGE_PX && x <= w - PIN_EDGE_PX && y >= PIN_EDGE_PX && y <= h - PIN_EDGE_PX;
  for (const p of round.queue) {
    const spots = pinSpots(set, p.id).map((s) => ({ s, xy: map.baseXY([s[0], s[1]]) })).filter((o) => o.xy);
    const inside = away.has(p.id) ? spots : spots.filter((o) => inFrame(o.xy));
    const pool = inside.length ? inside
      : [spots.reduce((a, b) => (Math.hypot(a.xy[0] - w / 2, a.xy[1] - h / 2) <= Math.hypot(b.xy[0] - w / 2, b.xy[1] - h / 2) ? a : b))];
    round.pins[p.id] = pool[Math.floor(Math.random() * pool.length)].s;
  }
}

// The pin ([lon, lat, …] or null): on the main map, and in an island panel
// too when one shows it (Tyler, 2026-11-22: both, like the asked country).
function setPin(spot, id = null) {
  const lonLat = spot ? [spot[0], spot[1]] : null;
  panels.setPin(lonLat, id);
  map.setPin(lonLat);
}

// The capitals' dots, on the main map and in the panels (null: none).
function setPoints(list) {
  map.setPoints(list);
  panels.setPoints(list);
}
const capitalPoints = (places) => places.map((p) => ({ id: p.id, lonLat: (p.capital ?? capitalOf(set, p.id)).at }));
// The dots for a round's layer: capitals, or the cities themselves.
const layerPoints = (places) => (cityRound() ? places.map((c) => ({ id: c.id, lonLat: c.at })) : capitalPoints(places));

// How far a placing click may be from a spot, in screen pixels at this zoom:
// placeKm on the ground or placePx on screen, whichever is more (PLACE).
function placeReachPx(lonLat, m = map) {
  const kpp = m.kmPerPx(lonLat);
  return Math.max(round.settings.placePx, kpp ? round.settings.placeKm / kpp : 0);
}

// Cities, Click Hard: the city a click on the map counts as. The asked city
// if the spot is within its reach; else the nearest other city of the
// region within its reach (a mix-up); else none. km: to the asked city.
function cityAt(lonLat, xy) {
  const R = 6371, d3 = window.d3, t = current(round);
  const km = (c) => d3.geoDistance(lonLat, c.at) * R;
  const px = (c) => { const p = map.project(c.at); return p ? Math.hypot(p[0] - xy[0], p[1] - xy[1]) : Infinity; };
  const near = (c) => px(c) <= placeReachPx(c.at);
  if (near(t)) return { id: t.id, km: km(t) };
  let best = null;
  for (const c of placesInScope(set, round.scope, 'city')) {
    if (c.id !== t.id && near(c) && (!best || px(c) < px(best))) best = c;
  }
  return { id: best?.id ?? null, km: km(t) };
}

// Capitals Hard: the place step draws the asked capital as the one dot
// (hidden until answered, app.css), so a click is judged by its distance
// (map.resolvePoint); the box waits meanwhile.
function syncPlacing() {
  document.body.toggleAttribute('data-placing', placing() && document.body.dataset.screen === 'game');
  if (!round?.settings.place) return;
  const t = current(round);
  // The capital named for it, under its country's id (a placing click answers the country).
  setPoints(placing() && t ? [{ id: answerId(t), lonLat: capitalShown(t).at }] : []);
}

// World typing rounds zoom to each new question (Tyler, 2026-11-22: the
// asked country should take up about the same share of the screen each
// time, with about the same amount of land around it):
//   fit       the country's main piece spans this share of the window (its
//             longer side, measured against the window's width or height)
//   context   but no closer than keeps its two nearest sizeable neighbours
//             (√area at least sizeableKm, territories included) on average
//             within this share of the way from the middle to the nearer
//             edge, so open ocean zooms out until there is land to go by
//   min, max  the zoom stays between these
// Centred on the main piece (a country drawn as a dot: its label point).
// Hard keeps zooms that don't give the country's size away: `near`, or
// `close` for a pin less than pinClearPx from another place at `near`
// (a capital's pin: a country drawn as a dot at `near`), centred on the
// pin, with the same context limit.
// Region rounds don't zoom by themselves; you may zoom, and the map goes
// back to the whole region when the question changes.
// Only when the question changes, so a zoom of your own stays while you answer.
const TYPING_ZOOM = { fit: 0.25, context: 0.36, sizeableKm: 100, min: 1.5, max: 8,
                      hard: { near: 3, close: 8, pinClearPx: 8 } };
let sizeable = null;  // ids of the places big enough to find your way by
function zoomToQuestion() {
  const t = current(round);
  if (!t || !typingRound() || !map.zoomable || flagRound()) return;
  const key = round.id + '|' + round.index;
  if (zoomedFor === key) return;
  zoomedFor = key;
  if (!scopeOf(set, round.scope).zoom) {  // a region: back to the whole of it
    if (map.k !== 1) map.resetZoom();
    return;
  }
  const z = TYPING_ZOOM;
  const [w, h] = map.size;
  const mid = answerId(t);   // the place on the map (a capital's country)
  const dotAt = (k) => (map.sizeOf(mid) || 0) * k < MAP_SETTINGS.dotBelowPx;
  let k, at;
  if (usesPin()) {
    const [lon, lat, km] = round.pins[t.id];
    at = map.baseXY([lon, lat]);
    let small;
    if (km === null || km === undefined) small = dotAt(z.hard.near);  // a capital's pin
    else {
      const kpp = map.kmPerPx([lon, lat], z.hard.near);
      small = Boolean(kpp && km / kpp < z.hard.pinClearPx);
    }
    k = Math.min(small ? z.hard.close : z.hard.near, contextZoom(mid, at));
  } else {
    const box = map.boxOf(mid);
    const share = box ? Math.max((box[2] - box[0]) / w, (box[3] - box[1]) / h) : 0;
    const anchor = map.baseXY(t.anchor);
    k = Math.min(share ? z.fit / share : z.max, contextZoom(mid, anchor));
    k = Math.max(z.min, Math.min(z.max, k));
    at = box && !dotAt(k) ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : anchor;
  }
  map.zoomAtBase(at, Math.max(z.min, Math.min(z.max, k)));
}

// The closest zoom that keeps the two nearest sizeable places (not `id`)
// near enough the middle (TYPING_ZOOM.context). xy: at zoom 1.
function contextZoom(id, xy) {
  if (!xy) return Infinity;
  if (!sizeable) {
    const d3 = window.d3, R = 6371;
    sizeable = set.shapes.features
      .filter((f) => Math.sqrt(d3.geoArea(f) * R * R) >= TYPING_ZOOM.sizeableKm && d3.geoArea(f) < 2 * Math.PI)
      .map((f) => f.id);
  }
  const d = sizeable.filter((other) => other !== id).map((other) => map.baseDistanceTo(other, xy))
    .sort((a, b) => a - b);
  const avg = (d[0] + d[1]) / 2;
  if (!(avg > 0)) return Infinity;
  const [w, h] = map.size;
  return (TYPING_ZOOM.context * Math.min(w, h) / 2) / avg;
}

function focusBox() {
  const box = $('#answer');
  if (typingRound() && !box.hidden && !box.disabled) box.focus();
}

// under: the place under the pointer (null for the sea). In hard mode a
// click just outside the asked place still counts (map.resolveClick).
// Capitals click rounds: the dot under the mouse (Easy, Normal; the
// countries can't be clicked), or in Hard the capital within bufferPx,
// and a click near none is a wrong answer at that spot.
function onMapClick(under, event, xy) {
  if (!round || round.phase === 'done' || round.pausedAt !== null) return;
  if (placing()) {
    const t = current(round);
    const { id, near } = map.resolvePoint(xy, { bufferPx: placeReachPx(capitalShown(t).at), prefer: answerId(t) });
    return answer(id, near, null, id ? null : map.unproject(xy));
  }
  if (typingRound()) return;
  if (cityRound()) {
    if (round.settings.placeKm) {  // Hard: the spot, by ground distance
      const at = map.unproject(xy);
      if (!at) return;
      const { id, km } = cityAt(at, xy);
      lastKm = km;
      return answer(id, false, null, at);
    }
    if (under?.startsWith('city:')) answer(under, false);  // Easy, Normal: a dot (the land does nothing)
    return;
  }
  const { id, near } = map.resolveClick(under, xy, {
    bufferPx: round.settings.bufferPx, prefer: current(round).id,
  });
  answer(id, near);
}

// A click in an island panel (already turned into a place by the panel;
// null with lonLat: too far from the capital being placed).
function onPanelClick(id, near, lonLat) {
  if (!round || round.phase === 'done' || round.pausedAt !== null || (typingRound() && !placing())) return;
  answer(id, near, 'panel', id ? null : lonLat);
}

// The rule for clicks in panels: Hard's buffer, and the asked place winning
// overlaps; while placing a capital, its distance.
function panelClickRule() {
  if (!round || round.phase === 'done') return {};
  if (placing()) return { bufferPx: round.settings.placePx, placeKm: round.settings.placeKm, prefer: answerId(current(round)), points: 'hidden' };
  return { bufferPx: round.settings.bufferPx, prefer: current(round)?.id };
}

// via: 'panel' when the click was in an island panel (logged as via).
// at: [lon, lat] of a placing click too far from the capital (capitals, Hard),
// or of every click in Cities Click Hard (lastKm: how far it was from the city).
let lastKm = null;
function answer(id, near, via = null, at = null) {
  if (!id && !at) return;
  if (!id && round.phase === 'revealed') return;  // only the shown answer moves on
  const lonLat = at ? [Math.round(at[0] * 1000) / 1000, Math.round(at[1] * 1000) / 1000] : null;
  const res = click(round, id, performance.now(), { near, at: lonLat });
  if (res.kind === 'ignored') return;
  if (res.event && via) res.event.via = via;
  if (res.event) logEvent(res.event);

  if (res.kind === 'correct' || res.kind === 'next') {
    if (res.kind === 'correct' && res.event.step === 'place') {  // placed: a green ring on the capital
      const capital = capitalShown(res.target).at;
      panels.ripple(capital, res.target.id);
      map.ripple(capital);
    }
    if (res.kind === 'correct' && cityRound() && round.settings.placeKm) map.ripple(res.target.at);
    syncMarks();
    // Cities: a right click names the city's country, to learn the link.
    // Capitals Easy, a country with several: which one this is.
    const cap = roundLayer() === 'capital' && !round.question.typed && res.target.capital;
    feedback(res.kind !== 'correct' ? ''
      : cityRound() ? `${cityLabel(res.target)}.` + (round.settings.placeKm ? ` ${Math.round(lastKm)} km off.` : '')
      : cap && severalCapitals(answerId(res.target))
        ? `Right: ${cap.name} is ${res.target.name}'s ${cap.role} capital; all ${CAP_WORDS[capitalsOf(set, answerId(res.target)).length]}: ${capitalsList(answerId(res.target))}.`
      : '');
  } else if (res.kind === 'wrong') {
    const clicked = placeOf(id);
    if (id && flagRound()) board.flash(id, ['wrong', 'named'], SETTINGS.flagNameMs);  // red, with its name for a moment
    else if (id) map.flash(id, 'wrong', SETTINGS.wrongFlashMs);
    else if (!(via === 'panel' && panels.ripple(lonLat, null, 700, 'ripple miss'))) map.ripple(lonLat, 'ripple miss');
    // Cities Hard: how far only with the last miss (before it, it would say where the city is; Tyler).
    const said = !id ? (cityRound() && res.revealed ? `Too far: ${Math.round(lastKm)} km away.` : 'Too far.')
      : cityRound() ? `That's ${cityLabel(clicked)}.`
      : flagRound() ? `That's the flag of ${clicked.name}.`
      : roundLayer() === 'capital'
        ? (severalCapitals(id) ? `That's ${clicked.name}: capitals ${capitalsList(id, false)}.` : `That's ${clicked.name}, capital ${capitalOf(set, id)?.name}.`)
      : `That's ${clicked.name}.`;
    if (res.revealed) { syncMarks(); reveal(res.target, said); }
    else feedback(said, 'wrong');
  }
  afterMove();
}

// A typed answer (Enter in the box). After a miss the answer is shown and
// typing it moves on (not logged). Feedback wording is a placeholder.
function onTyped() {
  if (!round || round.phase === 'done' || round.pausedAt !== null) return;
  const box = $('#answer');
  const text = box.value.trim();
  const target = current(round);
  const reader = roundLayer() === 'capital' ? capitalNames : cityRound() ? cityNames : names;
  // Capitals: the country answers, and only its capitals not named yet count.
  const capitals = roundLayer() === 'capital';
  const tid = answerId(target);
  if (round.phase === 'revealed') {
    const m = reader.match(text, tid, capitals ? { allowed: [round.chosen[target.id] ?? capitalsLeft(target)[0]] } : {});
    if (m.kind === 'empty') return;
    if (m.kind === 'right' && !m.typo) {
      box.value = '';
      click(round, tid, performance.now());
      syncMarks();
      feedback('');
      afterMove();
    } else {
      box.select();
      feedback(`Type ${answerOf(target)} to go on.`, '', true);
    }
    return;
  }
  const m = reader.match(text, tid, { forgive: round.settings.forgiveTypo, ...(capitals ? { allowed: capitalsLeft(target) } : {}) });
  if (m.kind === 'empty') return;
  if (m.kind === 'done') {  // one of this country's capitals, named already
    box.select();
    feedback(`${capitalsOf(set, tid)[m.capital].name} is done: name ${capitalsLeft(target).length === 1 ? 'its other capital' : 'another'}.`);
    return;
  }
  // Cities: half an answer isn't one; say what's missing.
  if (m.kind === 'no-country' || m.kind === 'no-city') {
    box.select();
    feedback(m.kind === 'no-country' ? 'Add its country.' : 'Add the city.');
    return;
  }
  const id = m.kind === 'right' ? tid : m.kind === 'other' ? m.id : null;
  if (capitals && m.kind === 'right') round.chosen[target.id] = m.capital;
  const pin = round.pins[target.id];
  const res = click(round, id, performance.now(), {
    typed: text, typo: m.kind === 'right' && m.typo, pin: pin ? [pin[0], pin[1]] : null,
  });
  if (res.kind === 'ignored') {  // Easy: a country already answered this round
    box.select();
    if (id) feedback(`${answerOf(placeOf(id))} is already answered.`);
    return;
  }
  logEvent(res.event);
  box.value = '';
  if (res.kind === 'correct') {
    // Hard: a green ring from the pin says "right" (Tyler, 2026-11-21), on
    // the map and in a panel that shows the pin. Normal has none (Tyler,
    // 2026-11-22: not needed). One rule (2026-11-26): a ring in Hard
    // wherever the answer is a point, so Cities Type Hard rings at its dot.
    if (usesPin()) {
      const lonLat = [round.pins[target.id][0], round.pins[target.id][1]];
      panels.ripple(lonLat, target.id);
      map.ripple(lonLat);
    } else if (cityRound() && round.mode === 'hard') map.ripple(target.at);
    syncMarks();
    // Cities: a forgiven typo says what was typed too (Tyler, 2026-11-25).
    // Cities and Capitals: a forgiven typo says what was typed too (Tyler,
    // 2026-11-25). A country with several capitals: which one it was.
    const cap = capitals && severalCapitals(tid) ? capitalsOf(set, tid)[m.capital] : null;
    const which = cap ? ` (the ${cap.role} capital)` : '';
    feedback(m.typo ? (cityRound() || capitals ? `Right: you typed ${text}; it's spelled ${answerOf(target)}${which}.` : `Right: it's spelled ${answerOf(target)}.`)
      : cap ? `Right: ${cap.name}, the ${cap.role} capital.` : '');
    if (res.place) { box.blur(); syncPlacing(); }
  } else {
    if (id && !flagRound()) map.flash(id, 'wrong', SETTINGS.wrongFlashMs);
    // Flags: a real country typed shows its flag beside the asked one, named
    // (the asked one is named only once the answer is shown). Text naming no
    // country leaves the last one there.
    if (flagRound() && m.kind === 'other') board.compare(id, set.byId.get(id).name);
    // A capitals round: a country's name instead of its capital's is said so.
    const country = capitals && m.kind === 'unknown' ? names.match(text, null) : null;
    // In a typing round "That's Iran." points at a place that may be off
    // screen; the red flash is enough to find it, so the line says what's
    // still true and the tries left (Tyler, 2026-11-23; all three modes).
    const left = round.settings.maxAttempts - round.attempt + 1;
    const another = left === 1 ? 'One more try.' : `${left} more tries.`;
    const said = cityRound() ? citySaid(m, target, another)
      : m.kind === 'other'
      ? (capitals ? `That's the capital of ${set.byId.get(id).name}.`
        : flagRound() ? `No: ${set.byId.get(id).name}'s flag is beside it.`
        : typingRound() ? `Not ${set.byId.get(id).name}. ${another}`
        : `That's ${set.byId.get(id).name}.`)
      : m.kind === 'ambiguous' ? 'Which one?'
      : m.kind === 'close' ? 'Close: check the spelling.'
      : country?.kind === 'other' ? (country.id === target.id ? `That's the ${set.noun.one}: name its capital.` : `That's a ${set.noun.one}, not a capital.`)
      : capitals ? 'Incorrect.' : `Not a ${set.noun.one} name.`;
    if (res.revealed) {
      if (capitals) round.chosen[target.id] = capitalsLeft(target)[0];  // the one shown
      syncMarks();
      reveal(res.target, `You typed ${text}.`);
    } else feedback(said, 'wrong');
  }
  afterMove();
}

// What a wrong typed city answer says (Tyler, 2026-11-25): the wrong
// country without naming it, which part is misspelled, else "Incorrect."
function citySaid(m, target, another) {
  if (m.kind === 'other') return `Not ${placeOf(m.id).name}. ${another}`;
  if (m.kind === 'wrong-country') return m.ambiguous ? `Which one? ${another}` : `Wrong country. ${another}`;
  if (m.kind === 'close') return `Close: check the ${m.part === 'country' ? "country's" : "city's"} spelling. ${another}`;
  return 'Incorrect.';
}

function onIdk() {
  if (!round) return;
  const pin = round.pins[current(round)?.id];
  const res = skip(round, performance.now(), { pin: pin ? [pin[0], pin[1]] : null });
  if (res.kind === 'ignored') return;
  if (roundLayer() === 'capital' && round.question.typed && round.step === 'answer') round.chosen[res.target.id] = capitalsLeft(res.target)[0];
  logEvent(res.event);
  syncMarks();
  reveal(res.target, '');
  afterMove();
  $('#answer').value = '';
  focusBox();
}

// Undo takes back the last click or "I don't know" (not a pause). The log
// is append-only, so a taken-back answer gets an undo line pointing at it
// (of_seq, within the session); readers drop the answer it points at.
function onUndo() {
  if (!round) return;
  const res = undo(round);
  if (res.kind === 'ignored') return;
  const line = res.event && lineOf.get(res.event);
  if (line) {
    save({ ...lineBase('undo'), target: line.target, of_seq: line.seq, of_ts: line.ts });
  }
  if (flagRound() && round.question.typed) boardFor = null;  // drawn again, without what was typed
  // Capitals: back to naming one, nothing is named for it yet.
  const back = current(round);
  if (back && round.phase === 'asking' && round.step === 'answer') delete round.chosen[back.id];
  syncMarks();
  if (round.phase === 'revealed') reveal(current(round), '');
  else {
    const what = res.undid === 'skipped' ? '"Skip"'
      : line?.typed !== undefined ? `"${line.typed}"`
      : answerOf(placeOf(line?.clicked)) || 'that';
    feedback(`Took back ${what}.`);
  }
  afterMove();
  // A taken-back typed answer comes back into the box, to be fixed.
  if (typingRound()) {
    $('#answer').value = res.undid !== 'next' && line?.typed !== undefined ? line.typed : '';
    focusBox();
    $('#answer').select();
  }
}

// The blue line after a miss names the region, so the answer can be found
// (it matters most on the whole world, for islands).
// In a typing round the country is already on screen, so instead the
// answer becomes the heading, in blue (updateBar), and the line under it
// says what was typed and what to do (Tyler, 2026-11-21).
function reveal(target, said) {
  if (flagRound()) {
    if (typingRound()) { board.nameShown(target.name); feedback(`${said} Type ${target.name} to go on.`.trim(), '', true); }
    else { board.scrollTo(target.id); feedback(`${said} Its flag is outlined: click it to go on.`.trim(), 'reveal', true); }
    return;
  }
  if (target.kind === 'city') map.ensureVisibleAt(target.at);
  else map.ensureVisible(answerId(target));
  if (placing()) {
    syncPlacing();
    feedback(`${said} ${answerOf(target)} is here: click it to go on.`.trim(), 'reveal', true);
  } else if (typingRound()) feedback(`${said} Type ${answerOf(target)} to go on.`.trim(), '', true);
  else if (roundLayer() === 'capital') {
    const cap = capitalShown(target);
    const role = severalCapitals(answerId(target)) ? ` (its ${cap.role} capital)` : '';
    feedback(`${said} ${cap.name} is in ${target.name}${role}.`.trim(), 'reveal', true);
  }
  else if (cityRound()) {
    const label = cityLabel(target);
    feedback(`${said} ${label}${label.includes(',') ? ',' : ''} is in blue: click it to go on.`.trim(), 'reveal', true);
  }
  else feedback(`${said} ${target.name} is in ${whereIs(target)}.`.trim(), 'reveal', true);
}

function whereIs(place) {
  const sub = place.subregion;
  if (sub) return sub === 'Caribbean' ? 'the Caribbean' : sub;
  return set.scopes.find((sc) => sc.regions?.length === 1 && sc.regions[0] === place.region)?.name || 'the blue';
}

// ----- pause: the clock stops, the map is blurred, nothing can be clicked -----

// Paused, Exit takes Undo and Skip's place (Tyler, 2026-11-25): leaving a
// round is only offered while it's paused.
function setPaused(on) {
  document.body.toggleAttribute('data-paused', on);
  $('#paused').hidden = !on;
  $('#quit').hidden = !on;
  $('#undo').hidden = on;
  $('#idk').hidden = on;
  const b = $('#pause');
  setLabel(b, on ? 'Resume' : 'Pause');
  b.classList.toggle('pressed', on);
  b.setAttribute('aria-pressed', String(on));
  if (on) $('#cursor-box').hidden = true;
}

function onPause() {
  if (!round || round.phase === 'done') return;
  const now = performance.now();
  if (round.pausedAt === null) pause(round, now); else resume(round, now);
  setPaused(round.pausedAt !== null);
  updateBar();
  focusBox();
}

function afterMove() {
  if (round.phase === 'done') return endRound();
  zoomToQuestion();
  updateBar();
  focusBox();
}

// Feedback shows in the line under the question.
function feedback(text, kind = '', sticky = false) {
  clearTimeout(feedbackTimer);
  const el = $('#feedback');
  el.textContent = text;
  el.className = kind;
  if (text && !sticky) feedbackTimer = setTimeout(() => feedback(''), 2500);
}

// ----- the dot under the mouse grows quickly and steps its colour (app.css) -----

// Capitals Easy: the hovered country's capital (the country's id is on
// both). Cities, Click Easy and Normal (Tyler, 2026-11-25: a quick grow
// catches the eye on a still map): the city whose click area the mouse is
// in. A city's click area reaches CITY_HIT_PX (cut between neighbours), so
// the city that grows is the one a click would hit. A placeholder.
const CITY_HIT_PX = 30;
let hoveredPoint = null;
function hoverPoint(id) {
  const on = round && !round.question.typed && round.phase !== 'done'
    && (roundLayer() === 'capital' || (cityRound() && !round.settings.hidePoints));
  if (!on) id = null;
  if (id === hoveredPoint) return;
  // Capitals: every capital of the hovered country (several, for a few).
  const ids = (x) => (x && roundLayer() === 'capital' ? [x, ...pointIdsOf(x)] : x ? [x] : []);
  for (const x of ids(hoveredPoint)) map.unmark(x, 'hovered');
  hoveredPoint = id;
  for (const x of ids(id)) map.mark(x, 'hovered');
}

// ----- the box that follows the mouse -----

function moveCursorBox(e) {
  const box = $('#cursor-box');
  box.hidden = !(round && round.phase !== 'done' && round.pausedAt === null && !typingRound());
  if (box.hidden) return;
  const gap = 16;
  const w = box.offsetWidth, h = box.offsetHeight;
  let x = e.clientX + gap, y = e.clientY + gap;
  if (x + w > innerWidth - 4) x = e.clientX - gap - w;   // flip left near the right edge
  if (y + h > innerHeight - 4) y = e.clientY - gap - h;  // flip up near the bottom
  box.style.transform = `translate(${x}px, ${y}px)`;
}

function updateBar() {
  const target = current(round);
  if (target) {
    const name = answerOf(target);
    $('#prompt').innerHTML = placing() && round.phase === 'asking' ? `Where is <b>${name}</b>? Click it.`
      : round.question.typed
        ? (round.phase === 'revealed' ? `<span class="answer">${name}</span>`
          : roundLayer() === 'capital' && severalCapitals(answerId(target)) ? capitalsPrompt(target)
          : round.question.prompt(target, { pin: usesPin(), noun: set.noun.one }))
        : round.question.prompt(target, { answer: name, noun: set.noun.one }).replace(name, `<b>${name}</b>`);
    $('#cursor-target').textContent = name;
  }
  const s = score(round);
  $('#progress').innerHTML = `<span class="n">${Math.min(round.index + 1, s.total)}</span><span class="of">/${s.total}</span>`;
  // The bar (Tyler's B, 2026-11-21): mode, first-try percentage, time on
  // the left (no tries shown: Tyler doesn't need them); the box in the
  // middle in typing rounds; the keys on the right.
  $('#score').textContent = s.answered ? `${Math.round(s.accuracy * 100)}%` : '–';
  $('#score').title = `Right on the first try, this round: ${s.firstTry} of ${s.answered}`;
  const paused = round.pausedAt !== null;
  $('#idk').disabled = round.phase !== 'asking' || paused;
  $('#undo').disabled = !canUndo(round);
  $('#answer').disabled = paused || round.phase === 'done' || placing();
  syncPlacing();
  updateTimer();
}

function fmtTime(ms) {
  const t = Math.floor(ms / 1000);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

function updateTimer() {
  if (round) $('#timer').textContent = fmtTime(elapsed(round, performance.now()));
}
function startTimer() { stopTimer(); timerId = setInterval(updateTimer, 250); }
function stopTimer() { clearInterval(timerId); }

function endRound() {
  stopTimer();
  hoverPoint(null);
  feedback('');
  updateBar();
  syncPlacing();
  if (round.settings.place) setPoints(capitalPoints(round.queue));  // every capital asked, coloured
  if (cityRound()) setPoints(layerPoints(placesInScope(set, round.scope, 'city')));  // every city of the region, coloured
  syncMarks(true);  // the whole round's colours, behind the end screen
  setPin(null);
  renderEnd();
  show('end');
  ($('#replay').hidden ? $('#again') : $('#replay')).focus();
}

function renderEnd() {
  const s = score(round);
  const missed = misses(round);
  $('#end-score').textContent =
    `${s.firstTry} of ${s.total} on the first try (${Math.round(s.accuracy * 100)}%) in ${fmtTime(elapsed(round, 0))}`;
  const list = $('#misses');
  list.innerHTML = '';
  for (const p of missed) {
    const o = endOutcome(round, p.id);
    const swatch = o === 'mixed' ? 2 : typeof o === 'number' ? o : 'miss';
    const note = o === 'mixed'
      ? (round.question.typed ? 'typed for ' : 'clicked for ') + round.wrongFor[p.id].map((id) => answerOf(placeOf(id))).join(', ')
      : o === 'miss' ? 'missed' : `${o} tries`;
    const li = document.createElement('li');
    const what = roundLayer() === 'capital' ? `${answerOf(p)} <span class="muted">(${p.name})</span>`
      : cityRound() ? (cityLabel(p) === p.name ? p.name : `${p.name} <span class="muted">(${countryOf(p)})</span>`)
      : flagRound() ? `<img class="mini-flag" src="${flagOf(set, p.id).url}" alt="">${p.name}` : p.name;
    li.innerHTML = `<span class="tint-swatch tint-${swatch}"></span>${what} <span class="muted">${note}</span>`;
    list.appendChild(li);
  }
  $('#misses-title').hidden = !missed.length;
  $('#replay').hidden = !missed.length;
  setLabel($('#replay'), `Replay misses (${missed.length})`);
  $('#replay').onclick = () => startRound(round.scope, misses(round), round.mode, round.question.id, roundLayer());
  $('#again').onclick = () => startRound(round.scope, null, round.mode, round.question.id, roundLayer());
}

// ----- saving status -----

function showSaving({ saving, pending }) {
  const el = $('#saving');
  el.hidden = saving;
  el.textContent = `Not saving: can't reach the server. ${pending} click${pending === 1 ? '' : 's'} held, retrying…`;
}

// ----- the stats page (stats.html, its own page off the menu) -----

// Waits until every click is saved, so the round just played is in the
// stats. Says so in `note` and gives false if they can't be.
async function whenSaved(note, why) {
  for (let i = 0; i < 30 && store.pending && store.saving; i++) {
    await store.flush();
    await new Promise((r) => setTimeout(r, 100));
  }
  if (store.pending) {
    note.textContent = `${store.pending} click${store.pending === 1 ? '' : 's'} not saved yet (can't reach the server), ${why}. Try again in a moment.`;
    note.hidden = false;
    return false;
  }
  return true;
}

async function openStats() {
  if (await whenSaved($('#stats-note'), 'so the stats would miss them')) location.href = `stats.html?set=${set.id}`;
}

// Another map set (the menu's Map row): the page reloads with it, and it's
// remembered for next time.
async function switchSet(id) {
  if (!(await whenSaved($('#set-note'), 'and would be lost'))) return;
  rememberSet(id);
  location.href = `${location.pathname}?set=${encodeURIComponent(id)}`;
}

// ----- boot -----

async function boot() {
  try {
    set = await loadSet(SET_NAME);
  } catch (err) {
    $('#menu').innerHTML = `<p class="error">${err.message}</p>`;
    $('#menu').hidden = false;
    return;
  }
  map = createMap($('#map'), { places: set.places, shapes: mainShapes(set), lakes: set.lakes });
  names = createNames(set.places);
  capitalNames = createCapitalNames(set);
  cityNames = createCityNames(set);
  map.onClick(onMapClick);
  panels = createPanels({
    main: map, set, container: $('#panels'), areas: $('#panel-areas'),
    onClick: onPanelClick, clickRule: panelClickRule,
    onMove: (e) => moveCursorBox(e),
  });
  map.onZoom(redrawTicks);
  if (set.layers?.flag) {
    board = createFlagBoard($('#flags'), set);
    board.onPick(onFlagPick);
  }
  new ResizeObserver(redrawTicks).observe($('#hud-tl'));  // the question grew or shrank
  setupSettings();
  // Key hints on the page's own buttons (the menu adds its own below).
  for (const b of document.querySelectorAll('button[data-key]')) setLabel(b, b.textContent.trim());
  buildMenu();

  $('#map').addEventListener('mousemove', moveCursorBox);
  $('#map').addEventListener('mouseleave', () => { $('#cursor-box').hidden = true; });
  // Capitals Easy: the hovered country's capital grows; Cities: the hovered city (app.css).
  for (const el of [$('#map'), $('#panels')]) {
    el.addEventListener('mouseover', (e) => hoverPoint(e.target.closest?.('.place.askable, .dot, .point')?.getAttribute('data-id') ?? null));
    el.addEventListener('mouseleave', () => hoverPoint(null));
  }
  $('#idk').onclick = onIdk;
  $('#undo').onclick = onUndo;
  $('#pause').onclick = onPause;
  $('#quit').onclick = showMenu;
  $('#panels-toggle').onclick = () => setPanelsOn(!panelsOn);
  $('#panels').addEventListener('mouseleave', () => { $('#cursor-box').hidden = true; });
  $('#to-menu').onclick = showMenu;
  $('#to-stats').onclick = openStats;
  for (const b of document.querySelectorAll('[data-mode-pick]')) {
    if (MODE_NAMES.includes(b.dataset.modePick)) b.onclick = () => setMode(b.dataset.modePick);
  }
  for (const b of document.querySelectorAll('[data-qtype-pick]')) {
    if (QTYPES.includes(b.dataset.qtypePick)) b.onclick = () => setQtype(b.dataset.qtypePick);
  }
  $('#layer-row').hidden = !set.layers?.capital && !set.layers?.flag && !set.layers?.city;
  $('[data-layer-pick="flag"]').hidden = !set.layers?.flag;
  $('[data-layer-pick="city"]').hidden = !set.layers?.city;
  $('[data-layer-pick="capital"]').hidden = !set.layers?.capital;
  if (layer !== 'location' && !set.layers?.[layer]) layer = 'location';
  for (const b of document.querySelectorAll('[data-layer-pick]')) {
    if (LAYERS.includes(b.dataset.layerPick)) b.onclick = () => setLayer(b.dataset.layerPick);
  }
  $('#answer').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); onTyped(); }
  });
  updateModeButtons();
  document.addEventListener('keydown', onKey);
  window.addEventListener('pagehide', () => store.flushOnExit());
  window.addEventListener('beforeunload', (e) => { if (store.pending) e.preventDefault(); });

  showMenu();

  // Which places were already asked today, so first_today is right. Read
  // through history.js, like every reader of the log (undone answers left out).
  try {
    for (const a of readLog(await store.loadEvents()).asks) {
      if (a.day === dayKey) seenToday.add(askKey(a.set, a.layer, a.qtype, a.target));
    }
  } catch {
    showSaving({ saving: false, pending: store.pending });
  }

  window.geo = { set, map, panels, board, store, names, capitalNames, cityNames, get round() { return round; }, startRound, showMenu };
}

boot();
