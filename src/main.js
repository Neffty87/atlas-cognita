// Boot, and switching between the menu, a round, and the end screen.
// Ties the map (drawing), the game (rules) and the store (saving) together.
//
// The map set comes from the address: index.html?set=us, else the one last
// played (sets.js, chosenSet), else World. The menu (src/menu.js) can pick a
// region of the other set; Play then reloads the page with that set and
// ?play=<scope>, which starts the round (waiting for the clicks to be saved).
//
// In a round, every action other than clicking the map has a key. A
// button's key is in its data-key attribute (several keys separated by
// spaces); the first one is shown on the button. Pressing a key clicks the
// visible, enabled button that has it. Keys are placeholders (Tyler's call).
// The menu and end screen have no keys. The end screen: Tab / Shift+Tab move
// between its buttons (wrapping around inside the panel), Enter or Space
// presses one. The menu has its own scheme (src/menu.js: Tab between
// sections, a tap of Shift for the next option). Each screen puts focus on
// its most likely button when it opens.
//
// The keys are Ctrl + a letter in every round, click and type alike (Tyler,
// 2026-12-23; before, a plain letter in click rounds and Alt + the letter in
// typing rounds); Esc is Pause. On a Mac, Cmd works too.
//
// Typing rounds (question type "name", 2026-11-21) type into the box in the
// bar, and Enter answers. Tab moves between the box and the
// bar's buttons, wrapping around, and Undo, I don't know and Resume put
// the focus back in the box.
//
// Capitals (layer "capital"; Tyler's ladder, 2026-11-22): the modes are
// rungs, so the menu's Question row (Click | Type) is hidden and the mode picks the
// question type (CAPITAL_QTYPE). Easy: a capital is named, click its
// country, with every capital marked as a dot (map.setPoints, not
// clickable). Normal: the country is shown with every capital marked,
// type its capital. Hard: the country is shown, type its capital, then
// click where it is (the place step, game.js). Saved since 2026-11-27
// (Tyler: "go ahead", with the stats page); a placing click is a line of type
// "place", and a line about a country with several capitals names the one
// it ended up about (`capital`, see logEvent).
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
// (names.js, createCityNames). Feedback names the country. Saved since
// 2026-11-27.

import { KEY_PREFIX, readKey, writeKey } from './storage.js';  // (importing it moves the old storage keys first)
import { createMap, MAP_SETTINGS } from './map.js';
import { SETTINGS, MODES, MODE_NAMES, MODE_LABEL, MODE_IN_V1, roundChoice, newRound, click, skip, undo, canUndo, pause, resume,
         current, score, liveAccuracy, elapsed, misses, askKey, outcome, endOutcome, shownResults,
         lockedPlaces, shuffled } from './game.js';
import { questionFor, QTYPE_LABEL, answerId } from './questions.js';
import { QUIZZES, LAYERS, quizOf, severalCapitals } from './quizzes.js';
import { TEXT, textOf } from './quiz-text.js';
import { esc, setRoundLook } from './ui.js';
import { createStore } from './store.js';
import { loadSet, scopeOf, placesInScope, pinSpots, capitalOf, capitalsOf, capitalTargetId, chosenSet,
         rememberSet } from './sets.js';
import { createFlagBoard } from './flags.js';
import { SETTINGS_KEY, loadSettings, applySettings } from './settings.js';
import { drawTicks } from './ticks.js';
import { viewOf, mainShapes, drawnElsewhere } from './layout.js';
import { createPanels } from './panels.js';
import { readLog, localParts } from './history.js';
import { createMenu } from './menu.js';
import { mountSide } from './side.js';
import { partway, fixed } from './example.js';
import { zoomAtSpot, zoomToFit } from './zoom.js';

const $ = (sel) => document.querySelector(sel);
const SET_NAME = chosenSet();
// ?example: this page is the small picture of a round beside the menu and on
// the settings page (src/example.js). It reads and saves no answers, has no
// menu, takes no focus and runs no clock.
const EXAMPLE = new URLSearchParams(location.search).has('example');
const QTYPES = ['locate', 'name'];  // click, type (the menu's Question row)
const TINTS = ['tint-1', 'tint-2', 'tint-3', 'tint-miss'];
// Layers whose answers aren't written to the log (Tyler, 2026-11-21:
// "pause data collection on capitals until I tell you"). The round works
// as usual; only store.save is skipped. Empty this to start saving.
// Capitals and Cities are saved since 2026-11-27 (they're on the stats page).
const PAUSED_LAYERS = new Set(['flag']);
// A round's answers are saved unless its layer is paused or the player has
// paused tracking (Settings, "Pause tracking"; Tyler, 2026-11-26).
const unsaved = (layer) => PAUSED_LAYERS.has(layer) || view.trackingPaused;

// A session names every line it writes, and session + seq is a line's
// identity (readers drop repeats by it), so two sessions must never share
// a name: the start time (ms, base 36) makes that so, and the random part
// keeps two pages opened in the same millisecond apart.
const session = 's-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
let roundCount = 0;
let seq = 0;  // numbers every log line of this session, so an undo line can point at one
let set, map, panels, board, menu, round, timerId, feedbackTimer;
const readers = {};      // each quiz's reader of typed answers (names.js), made when first needed
let boardFor = null;     // the question a typing flags round's board was drawn for
let panelsOn = loadPanelsOn();  // island panels shown (I), remembered in this browser
const seenToday = createSeenToday();
let mode = loadMode();
let qtype = loadQtype();
let layer = loadLayer();
let zoomedFor = null;    // the question World's typing zoom was last set for
let view = applySettings(loadSettings());  // theme and map elements (settings.html)

// The chosen mode is remembered in this browser (a convenience only).
// atlas-cognita.mode is the old two-mode key (geo-trainer.mode before the
// rename; src/storage.js moved it), read once with the old meanings.
function loadPanelsOn() {
  return readKey('panels') !== 'off';
}
function setPanelsOn(on) {
  panelsOn = on;
  writeKey('panels', on ? 'on' : 'off');
  showPanels();
}

function loadMode() {
  const m = readKey('difficulty');
  return MODES[m] ? m : MODE_IN_V1[readKey('mode')] || 'normal';
}
function loadQtype() {
  const q = readKey('question');
  return QTYPES.includes(q) ? q : 'locate';
}
function loadLayer() {
  const l = readKey('layer');
  return LAYERS.includes(l) ? l : 'location';
}
// The menu's choice, remembered in this browser (src/menu.js changes it).
function setLayer(l) { layer = l; writeKey('layer', l); }
function setQtype(q) { qtype = q; writeKey('question', q); }
function setMode(m) { mode = m; writeKey('difficulty', m); }
// A typing round is on screen (the map can't be clicked).
const typingRound = () => Boolean(round?.question.typed);
const usesPin = () => typingRound() && round.settings.pin;
// Capitals Hard, after the name: the capital is placed by a click.
const placing = () => Boolean(round && round.step === 'place' && round.phase !== 'done');
const roundLayer = () => round?.question.layer ?? 'location';
// The round's quiz (src/quizzes.js: its facts) and what it says (src/quiz-text.js).
const quiz = () => quizOf(roundLayer());
const words = () => textOf(roundLayer());
const onBoard = () => !quiz().onMap;   // flags: the flag board instead of the map
const dotRound = () => quiz().dots;    // cities: the targets are dots of their own
const readerOf = (layer) => (readers[layer] ??= quizOf(layer).reader(set));
// A place, a city or a capital target, by id (clicks, mix-ups and log lines carry any).
const placeOf = (id) => (id ? set.byId.get(id) ?? set.cityById.get(id) ?? set.capitalById.get(id) : undefined);

// ----- capitals: countries with several (Tyler, 2026-11-25) -----
// Each capital is its own target, answered by its country (answerId). Easy
// asks each by name. Normal and Hard ask the country once per capital, one
// after another (startRound groups them): the player names them in any
// order, so a target's capital is whichever was named for it (round.chosen,
// a number), or else the first not named yet.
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
// The capital a line is about, when it isn't its slot's own: { capital }
// or {} (log lines, logEvent). Whichever was named, else the one shown.
function capitalField(targetId) {
  if (!round || !quiz().several || !round.question.typed) return {};
  const t = round.queue.find((u) => u.id === targetId);
  if (!t?.capital) return {};
  const cid = answerId(t);
  const i = round.chosen?.[t.id] ?? capitalsLeft(t)[0] ?? t.capitalIndex;
  const id = capitalTargetId(cid, capitalsOf(set, cid)[i], i);
  return id === t.id ? {} : { capital: id };
}
// Typed capitals, after the first of several: "Name its other capital".
const capitalsPrompt = (t) => words().several(set.noun, capitalsOf(set, answerId(t)).length, capitalsLeft(t).length);
// Countries with several capitals asked one after another, each country's in their order.
function groupByAnswer(list) {
  const groups = new Map();
  for (const t of list) {
    if (!groups.has(answerId(t))) groups.set(answerId(t), []);
    groups.get(answerId(t)).push(t);
  }
  return [...groups.values()].flatMap((g) => g.sort((a, b) => (a.capitalIndex ?? 0) - (b.capitalIndex ?? 0)));
}
// What is clicked or typed for a place in this round (quizzes.js `name`):
// its name, its capital's (the one shown), a typed city with its country.
function answerOf(place, r = round) {
  if (!place) return '';
  const q = quizOf(r?.question.layer);
  return q.name(set, place, { typed: Boolean(r?.question.typed), capital: q.several ? capitalShown(place, r) : null });
}

const store = createStore({ onStatus: showSaving });

// Today's local day, by the same rule history.js uses for the log.
function today() {
  return localParts(Date.now()).day;
}

// What has been asked today (askKey), for first_today: the log's asks from
// today (read at boot) and this session's. It has the Set methods game.js
// uses, always about the day it is now, so a round that runs past midnight
// starts the new day afresh.
function createSeenToday() {
  let day = null, keys = new Set();
  const now = () => {
    const d = today();
    if (d !== day) { day = d; keys = new Set(); }
    return keys;
  };
  return {
    has: (key) => now().has(key),
    add: (key) => { now().add(key); },
    delete: (key) => now().delete(key),
  };
}

function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

// ----- buttons and keys -----

const KEY_NAMES = { Escape: 'Esc', ' ': 'Space' };

// Set a button's text, after its key: [Ctrl+S] Skip.
function setLabel(button, text) {
  const key = (button.dataset.key || '').split(' ')[0];
  button.dataset.label = text;
  button.innerHTML = '';
  if (key) {
    const kbd = document.createElement('kbd');
    const name = KEY_NAMES[key] || key.toUpperCase();
    kbd.textContent = key.length === 1 ? 'Ctrl+' + name : name;
    button.append(kbd);
  }
  const word = document.createElement('span');
  word.className = 'word';  // dropped in a narrow typing bar (app.css)
  word.textContent = text;
  button.append(word);
}
// Tab on the end screen cycles through its buttons and the strip.
function wrapTab(e) {
  const panel = document.querySelector('.panel:not([hidden])');
  if (!panel) return;
  const items = [...panel.querySelectorAll('button'), ...document.querySelectorAll('#side a')]
    .filter((b) => !b.disabled && b.getClientRects().length);   // (the strip is fixed: no offsetParent)
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  const at = document.activeElement;
  if (!items.includes(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  else { e.preventDefault(); items[(items.indexOf(at) + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus(); }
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
  if (document.body.dataset.screen === 'menu') return;   // the menu's keys are src/menu.js's
  const typing = document.body.dataset.screen === 'game' && typingRound();
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) return typing ? wrapBarTab(e) : wrapTab(e);
  if (e.altKey || e.repeat) return;   // (AltGr is Ctrl + Alt: it types letters, it's no shortcut)
  const ctrl = e.ctrlKey || e.metaKey;
  const box = $('#answer');
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (ctrl ? key.length !== 1 || e.shiftKey : key.length === 1 || (typing && key !== 'Escape')) {
    // A letter typed anywhere else goes into the box.
    if (typing && !ctrl && e.target !== box && key.length === 1 && !box.disabled) box.focus();
    return;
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
  $('#menu-preview').hidden = screen !== 'menu';
  $('#bar').hidden = screen === 'menu';
  $('#keys').hidden = screen !== 'game';
  $('#hud').hidden = screen !== 'game';
  if (screen !== 'game' || typingRound()) $('#cursor-box').hidden = true;  // it names the answer
  setPaused(Boolean(screen === 'game' && round && round.pausedAt !== null));  // a new round is never paused
  // Capitals rounds: the countries' own dots give way to the capitals'
  // (app.css). In Hard the one dot, the capital being placed, stays hidden
  // until it's answered; the end screen shows them all.
  setRoundLook(screen === 'menu' || !round ? {} : {
    layer: roundLayer(), typed: typingRound(),
    plain: screen === 'game' && !round.settings.borders,
    hidePoints: screen === 'game' && Boolean(round.settings.place || round.settings.hidePoints),
  });
  // Touching dots are drawn spread apart (map.js), except while they're
  // hidden: a dot shown then (asked, answered) sits on its own spot.
  map.setPointSpread(screen === 'game' && round && (round.settings.place || round.settings.hidePoints) ? 0 : null);
  $('#answer').hidden = !(screen === 'game' && typingRound());
  $('#flags').hidden = !(screen !== 'menu' && round && onBoard());
  if (screen === 'menu') board?.clear();
  document.body.dataset.screen = screen;
  showPanels();
}

// Island panels, in the regions that have them, during a round and on its
// end screen (so the colours show there too). I hides or shows them.
// Insets (Alaska, Hawaii) are always shown in a round and on its end screen;
// the menu shows its own preview instead.
function showPanels() {
  const screen = document.body.dataset.screen;
  const has = Boolean(round && !onBoard() && panels.has(round.scope, roundLayer()));
  if (screen === 'menu') panels.show(set.scopes[0].id, false, 'location', false);
  else panels.show(round?.scope, Boolean(round) && !onBoard() && (screen === 'game' || screen === 'end'), roundLayer(), panelsOn);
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

// ----- settings (changed on settings.html, or in another window) -----

function readSettings() {
  view = applySettings(loadSettings());
  panelsOn = loadPanelsOn();
  showPanels();
  menu?.refresh();   // its "not saved" note
}
const SETTING_KEYS = [null, SETTINGS_KEY, KEY_PREFIX + 'panels'];   // null: everything was cleared
addEventListener('storage', (e) => { if (set && map && SETTING_KEYS.includes(e.key)) readSettings(); });
addEventListener('pageshow', (e) => { if (e.persisted && map) readSettings(); });   // back to a kept page

// ----- degrees along the edges, and the lat/long under the mouse -----

function redrawTicks() {
  placeBoard();
  if (!view.latLabels && !view.lonLabels) return;   // hidden (app.css): this runs at every step of a zoom
  const hud = $('#hud-tl');
  const top = $('#hud').hidden ? 14 : hud.offsetTop + hud.offsetHeight + 6;
  // No latitude labels where an island panel covers the left edge.
  const m = $('#map').getBoundingClientRect();
  const leftGaps = [...document.querySelectorAll('.island-panel')]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.left - m.left < 40)
    .map((r) => [r.top - m.top, r.bottom - m.top]);
  drawTicks($('#ticks'), map, { top, leftGaps });
}

// The flag board starts below the question and the progress.
function placeBoard() {
  const tl = $('#hud-tl'), tr = $('#hud-tr');
  if ($('#hud').hidden) { $('#flags').style.top = ''; return; }
  $('#flags').style.top = Math.max(tl.offsetTop + tl.offsetHeight, tr.offsetTop + tr.offsetHeight) + 12 + 'px';
}

function showMenu() {
  stopTimer();
  hoverPoint(null);
  round = null;
  setPin(null);
  setPoints(null);
  map.clearMarks();
  show('menu');
  map.setView(viewFor(set.scopes[0]));
  map.setZoomable(false);
  menu.show();   // its preview and focus on Play
}

// ----- a round -----

function startRound(scopeId, targets = null, roundMode = mode, roundQtype = qtype, roundLayerId = layer) {
  const scope = scopeOf(set, scopeId);
  if (!QUIZZES[roundLayerId]?.has(set)) roundLayerId = 'location';  // a set without that quiz
  ({ qtype: roundQtype, mode: roundMode } = roundChoice({ layer: roundLayerId, qtype: roundQtype, mode: roundMode }));
  roundCount += 1;
  const question = questionFor(roundLayerId, roundQtype);
  const q = quizOf(roundLayerId);
  let list = targets || q.targets(set, scopeId);
  // Typed capitals: a country's several capitals one after another.
  const grouped = q.several && question.typed;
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
  round.saved = [];   // its lines sent to the log
  round.chosen = {};  // capitals: target id -> the number of the capital named for it
  // Flags, Click: the grid holds every flag in the region (a replay too, so
  // the misses aren't found by elimination), shuffled apart from the queue
  // so a flag's place says nothing about when it's asked.
  round.gridOrder = q.onMap ? null : shuffled(q.targets(set, scopeId).map((p) => p.id));
  zoomedFor = null;
  boardFor = null;
  map.clearMarks();
  hoveredPoint = null;
  setPin(null);
  feedback('');
  $('#answer').value = '';
  // Capitals Easy and Normal: every capital in the region is a dot (a
  // replay too). Hard draws only the one being placed (syncPlacing).
  // Cities: every city in the region (a replay too, so misses aren't found
  // by elimination); in Click Hard they are there but hidden (app.css) until
  // one is coloured or shown.
  map.setPointHitRadius(q.dots ? CITY_HIT_PX : null);
  setPoints(round.settings.points ? q.points(set, q.targets(set, scopeId)) : null);
  $('#caption').textContent = `Atlas Cognita · ${scope.name}`;
  $('#end-caption').textContent = `Round done · ${scope.name}`;
  show('game');  // first, so the map is fitted to the space left above the bar
  map.setView(viewFor(scope));
  // Typing rounds can zoom in a region too (Tyler, 2026-11-22); zoomToQuestion
  // takes it back to the whole region for each new question.
  map.setZoomable(!onBoard() && (Boolean(scope.zoom) || SETTINGS.zoomInRegions || round.question.typed));
  if (onBoard() && !round.question.typed) board.grid(round.gridOrder);
  $('#hint').hidden = !map.zoomable;
  if (usesPin()) pickPins();
  const tagWords = { label: q.label(set.noun), how: QTYPE_LABEL[round.question.id], level: MODE_LABEL[round.mode] };
  $('#mode-tag').textContent = q.tag.map((w) => tagWords[w]).join(' · ') + (unsaved(roundLayer()) ? ' · not saved' : '');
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

// A place step's line is type "place" (capitals Hard); history.js folds it
// into its question (placed too far: a miss). Capitals typed rounds name
// any of a country's capitals in any order, so a line whose question ended
// up about another capital than its slot's says which (`capital`: that
// capital's target id; the stats count the question under it).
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
    ...capitalField(ev.target),
  };
  save(line);
  lineOf.set(ev, line);
  return line;
}

// Every log line goes through here: a paused layer's lines, and every line
// while tracking is paused, are dropped.
function save(line) {
  if (EXAMPLE || unsaved(line.layer)) return;
  if (round) round.saved.push(line);
  store.save(line);
}

// The end screen's "Remove from history", and "Exit without saving": the log is append-only, so the
// round gets a `remove` line and readers leave it out (history.js); putting
// it back is another. Tracking paused since then doesn't stop either. What
// was first asked today in this round no longer was.
function removeRound(gone) {
  store.save({ ...lineBase('remove'), value: gone });
  round.removed = gone;
  for (const l of round.saved) {
    if (!l.first_today) continue;
    const key = askKey(l.set, l.layer, l.qtype, l.target);
    if (gone) seenToday.delete(key); else seenToday.add(key);
  }
  renderRemove();
}
function renderRemove() {
  const b = $('#end-remove');
  b.hidden = !round.saved.length;
  b.textContent = round.removed ? TEXT.endPutBack : TEXT.endRemove;
  b.onclick = () => removeRound(!round.removed);
}

// Colour answered places by how they came out. In easy mode they're all
// coloured and locked ('off': not clickable); in normal and hard mode only
// the latest is coloured and none are locked. The answer waiting to be
// clicked is blue. `all` colours every one, mix-ups included (for the end
// of a round). Goes over the whole queue, so it also clears what an undo
// took back.
function syncMarks(all = false) {
  if (onBoard()) return syncBoard(all);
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
  map.batch(() => { for (const id of ids) {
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
  } });
}

// Hard on plain land, click and type (Tyler, 2026-11-25 for Countries;
// 2026-11-26 Cities too; Capitals Hard keeps its borders and its colours):
// the latest answer shows in its colour, then fades back into the plain
// land after FADE_MS (app.css .faded; a city's dot fades out), so the map is
// plain again for the next question; sooner in typing rounds (Tyler,
// 2026-11-27). A new
// answer, an undo or a "go on" after a miss starts it again; nothing fades
// while the answer waits to be clicked or typed. Returns the place faded now.
const FADE_MS = { locate: 3000, typed: 1500 };
let fade = { key: null, done: false, timer: null };
function fadeLatest(shown, all) {
  const on = !all && round.settings.fadeLatest && round.phase === 'asking';
  const id = on ? [...shown].at(-1) : undefined;
  const key = id === undefined ? null : `${round.id}|${round.finished.length}|${id}`;
  if (key !== fade.key) {
    clearTimeout(fade.timer);
    if (EXAMPLE) return (fade = { key, done: true, timer: null }) && id;   // the picture: partway through its fade
    fade = { key, done: false, timer: key && setTimeout(() => { fade.done = true; if (round?.phase === 'asking') syncMarks(); }, typingRound() ? FADE_MS.typed : FADE_MS.locate) };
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
  if (!round || round.phase === 'done' || round.pausedAt !== null || !onBoard() || typingRound()) return;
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
  for (const c of quiz().targets(set, round.scope)) {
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

// World typing rounds zoom to each new question by where on Earth it is, not
// by which country it is (src/zoom.js: one zoom per area of the world, so it
// never hints at the answer's size). Centred on the pin in Hard; else on the
// country's main piece, zoomed out if the whole of it wouldn't fit (a
// country drawn as a dot, or a city: its own point).
// Region rounds don't zoom by themselves; you may zoom, and the map goes
// back to the whole region when the question changes.
// Only when the question changes, so a zoom of your own stays while you answer.
function zoomToQuestion() {
  const t = current(round);
  if (!t || !typingRound() || !map.zoomable || onBoard()) return;
  const key = round.id + '|' + round.index;
  if (zoomedFor === key) return;
  zoomedFor = key;
  if (!scopeOf(set, round.scope).zoom) {  // a region: back to the whole of it
    if (map.k !== 1) map.resetZoom();
    return;
  }
  if (usesPin()) {
    const spot = round.pins[t.id].slice(0, 2);
    return map.zoomAt(spot, zoomAtSpot(spot));
  }
  if (dotRound()) return map.zoomAt(t.at, zoomAtSpot(t.at));
  const id = answerId(t);   // the place on the map (a capital's country)
  const box = map.boxOf(id);
  const [w, h] = map.size;
  const share = box ? Math.max((box[2] - box[0]) / w, (box[3] - box[1]) / h) : 0;
  const place = set.byId.get(id);
  const k = zoomToFit(place.anchor, share);
  const dot = (map.sizeOf(id) || 0) * k < MAP_SETTINGS.dotBelowPx;
  map.zoomAtBase(box && !dot ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : map.baseXY(place.anchor), k);
}

function focusBox() {
  const box = $('#answer');
  if (!EXAMPLE && typingRound() && !box.hidden && !box.disabled) box.focus();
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
  if (dotRound()) {
    if (round.settings.placeKm) {  // Hard: the spot, by ground distance
      const at = map.unproject(xy);
      if (!at) return;
      const { id, km } = cityAt(at, xy);
      return answer(id, false, null, at, km);
    }
    if (under && quiz().target(set, under)) answer(under, false);  // Easy, Normal: a dot (the land does nothing)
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
// or of every click in Cities Click Hard (km: how far it was from the city).
function answer(id, near, via = null, at = null, km = null) {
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
    if (res.kind === 'correct' && dotRound() && round.settings.placeKm) map.ripple(res.target.at);
    syncMarks();
    feedback(res.kind === 'correct' ? words().rightClick({ set, target: res.target, typed: round.question.typed, km }) : '');
  } else if (res.kind === 'wrong') {
    const clicked = placeOf(id);
    if (id && onBoard()) board.flash(id, ['wrong', 'named'], SETTINGS.flagNameMs);  // red, with its name for a moment
    else if (id) map.flash(id, 'wrong', SETTINGS.wrongFlashMs);
    else if (!(via === 'panel' && panels.ripple(lonLat, null, 700, 'ripple miss'))) map.ripple(lonLat, 'ripple miss');
    const said = id ? words().wrongClick({ set, id, clicked }) : TEXT.tooFar(km, res.revealed);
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
  const reader = readerOf(roundLayer());
  // Capitals: the country answers, and only its capitals not named yet count.
  const capitals = quiz().several;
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
      feedback(TEXT.goOnTyped(answerOf(target)), '', true);
    }
    return;
  }
  const m = reader.match(text, tid, { forgive: round.settings.forgiveTypo, ...(capitals ? { allowed: capitalsLeft(target) } : {}) });
  if (m.kind === 'empty') return;
  if (m.kind === 'done') {  // one of this country's capitals, named already
    box.select();
    feedback(words().done(capitalsOf(set, tid)[m.capital].name, capitalsLeft(target).length));
    return;
  }
  // Cities: half an answer isn't one; say what's missing.
  if (m.kind === 'no-country' || m.kind === 'no-city') {
    box.select();
    feedback(words().missing(m.kind));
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
    if (id) feedback(TEXT.already(answerOf(placeOf(id))));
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
    } else if (dotRound() && round.mode === 'hard') map.ripple(target.at);
    syncMarks();
    feedback(words().rightTyped({ set, target, m, text, answer: answerOf(target) }));
    if (res.place) { box.blur(); syncPlacing(); }
  } else {
    if (id && !onBoard()) map.flash(id, 'wrong', SETTINGS.wrongFlashMs);
    // Flags: a real country typed shows its flag beside the asked one, named
    // (the asked one is named only once the answer is shown). Text naming no
    // country leaves the last one there.
    if (onBoard() && m.kind === 'other') board.compare(id, set.byId.get(id).name);
    const another = TEXT.triesLeft(round.settings.maxAttempts - round.attempt + 1);
    const countryNamed = () => readerOf('location').match(text, null);
    const said = words().wrongTyped({ set, target, m, id, another, countryNamed });
    if (res.revealed) {
      if (capitals) round.chosen[target.id] = capitalsLeft(target)[0];  // the one shown
      syncMarks();
      reveal(res.target, TEXT.youTyped(text));
    } else feedback(said, 'wrong');
  }
  afterMove();
}

function onIdk() {
  if (!round) return;
  const pin = round.pins[current(round)?.id];
  const res = skip(round, performance.now(), { pin: pin ? [pin[0], pin[1]] : null });
  if (res.kind === 'ignored') return;
  if (quiz().several && round.question.typed && round.step === 'answer') round.chosen[res.target.id] = capitalsLeft(res.target)[0];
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
  if (onBoard() && round.question.typed) boardFor = null;  // drawn again, without what was typed
  // Capitals: back to naming one, nothing is named for it yet.
  const back = current(round);
  if (back && round.phase === 'asking' && round.step === 'answer') delete round.chosen[back.id];
  syncMarks();
  if (round.phase === 'revealed') reveal(current(round), '');
  else {
    const what = res.undid === 'skipped' ? '"Skip"'
      : line?.typed !== undefined ? `"${line.typed}"`
      : answerOf(placeOf(line?.clicked)) || 'that';
    feedback(TEXT.tookBack(what));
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
  const shown = () => {
    const [text, kind] = words().shown({ set, target, said, capital: quiz().several ? capitalShown(target) : null });
    feedback(text, kind, true);
  };
  if (onBoard()) {
    if (typingRound()) { board.nameShown(target.name); feedback(TEXT.goOn(said, target.name), '', true); }
    else { board.scrollTo(target.id); shown(); }
    return;
  }
  if (dotRound()) map.ensureVisibleAt(target.at);
  else map.ensureVisible(answerId(target));
  if (placing()) {
    syncPlacing();
    feedback(TEXT.here(said, answerOf(target)), 'reveal', true);
  } else if (typingRound()) feedback(TEXT.goOn(said, answerOf(target)), '', true);
  else shown();
}

// ----- pause: the clock stops, the map is blurred, nothing can be clicked -----

// Paused, Exit takes Undo and Skip's place (Tyler, 2026-11-25): leaving a
// round is only offered while it's paused.
function setPaused(on) {
  document.body.toggleAttribute('data-paused', on);
  $('#paused').hidden = !on;
  $('#quit').hidden = !on;
  $('#quit-unsaved').hidden = !on;   // always offered, even with nothing saved yet, when it does what Exit does (Tyler, 2026-12-23)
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
  const on = round && !round.question.typed && round.phase !== 'done' && round.settings.points && !round.settings.hidePoints;
  if (!on) id = null;
  if (id === hoveredPoint) return;
  // Capitals: every capital of the hovered country (several, for a few).
  const ids = (x) => (x && quiz().several ? [x, ...pointIdsOf(x)] : x ? [x] : []);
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

// The other names that count for a target, after its answer (typing rounds).
function alsoHtml(t) {
  const also = TEXT.also(quiz().also(set, t, { capital: quiz().several ? capitalShown(t) : null }));
  return also ? ` <span class="also">${esc(also)}</span>` : '';
}

function updateBar() {
  const target = current(round);
  if (target) {
    const name = answerOf(target), bold = `<b>${esc(name)}</b>`;
    $('#prompt').innerHTML = placing() && round.phase === 'asking' ? `Where is ${bold}? Click it.`
      : round.question.typed
        ? (round.phase === 'revealed' ? `<span class="answer">${esc(name)}</span>${alsoHtml(target)}`
          : esc(quiz().several && severalCapitals(set, answerId(target)) ? capitalsPrompt(target)
            : round.question.prompt(target, { pin: usesPin(), noun: set.noun.one })))
        : esc(round.question.prompt(target, { answer: name, noun: set.noun.one })).replace(esc(name), bold);
    $('#cursor-target').textContent = name;
  }
  const s = score(round), live = liveAccuracy(round);
  $('#progress').innerHTML = `<span class="n">${Math.min(round.index + 1, s.total)}</span><span class="of">/${s.total}</span>`;
  // The bar (Tyler's B, 2026-11-21): mode, first-try percentage, time on
  // the left (no tries shown: Tyler doesn't need them); the box in the
  // middle in typing rounds; the keys on the right.
  $('#score').textContent = live.counted ? `${Math.round(live.accuracy * 100)}%` : '–';
  $('#score').title = `Right on the first try, this round: ${live.firstTry} of ${live.counted}`;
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
function startTimer() { stopTimer(); if (!EXAMPLE) timerId = setInterval(updateTimer, 250); }
function stopTimer() { clearInterval(timerId); }

function endRound() {
  stopTimer();
  hoverPoint(null);
  feedback('');
  updateBar();
  syncPlacing();
  if (round.settings.place) setPoints(quiz().points(set, round.queue));  // every capital asked, coloured
  if (dotRound()) setPoints(quiz().points(set, quiz().targets(set, round.scope)));  // every city of the region, coloured
  syncMarks(true);  // the whole round's colours, behind the end screen
  setPin(null);
  renderEnd();
  show('end');
  ($('#replay').hidden ? $('#again') : $('#replay')).focus();
}

function renderEnd() {
  const s = score(round);
  const missed = misses(round);
  $('#end-pct').innerHTML = `${Math.round(s.accuracy * 100)}<small>%</small>`;
  $('#end-score').textContent = `${s.firstTry} of ${s.total} on the first try, in ${fmtTime(elapsed(round, 0))}`;
  // The misses, worst first, under a heading each (Tyler, 2026-12-23: option
  // A of sketch/screens.html).
  const verb = round.question.typed ? 'typed' : 'clicked';
  const names = (ids) => ids.map((id) => answerOf(placeOf(id))).join(', ');
  const groups = [['miss', TEXT.endMissed], [3, TEXT.endTry(3)], [2, TEXT.endTry(2)], ['mixed', TEXT.endMixed]];
  $('#misses').replaceChildren(...groups.flatMap(([kind, title]) => {
    const here = missed.filter((p) => endOutcome(round, p.id) === kind);
    if (!here.length) return [];
    const head = document.createElement('h3');
    head.innerHTML = `${esc(title)} <span class="muted">${here.length}</span>`;
    const list = document.createElement('ul');
    for (const p of here) {
      // What was answered instead; for a mix-up, what it was answered for.
      const instead = Object.keys(round.wrongFor).filter((id) => id !== p.id && round.wrongFor[id].includes(p.id));
      const note = kind === 'mixed' ? `${verb} for ${names(round.wrongFor[p.id])}` : instead.length ? `${verb} ${names(instead)}` : '';
      const e = quiz().entry(set, p, { capital: quiz().several ? capitalShown(p) : null });
      const img = quiz().image(set, p);
      const li = document.createElement('li');
      li.innerHTML = `<span class="tint-swatch tint-${kind === 'mixed' ? 2 : kind}"></span><span class="what">`
        + (img ? `<img class="mini-flag" src="${esc(img)}" alt="">` : '') + esc(e.name)
        + (round.question.typed ? alsoHtml(p) : '')
        + (e.aside ? ` <span class="muted">(${esc(e.aside)})</span>` : '')
        + `</span> <span class="note muted">${esc(note)}</span>`;
      list.append(li);
    }
    return [head, list];
  }));
  $('#replay').hidden = !missed.length;
  setLabel($('#replay'), `Replay misses (${missed.length})`);
  $('#replay').onclick = () => startRound(round.scope, misses(round), round.mode, round.question.id, roundLayer());
  // Its stats: this quiz, region, question type and mode (Tyler, 2026-12-23).
  // Quizzes whose answers aren't saved (Flags) have none.
  $('#end-stats').hidden = PAUSED_LAYERS.has(roundLayer());
  $('#end-stats').onclick = () => openStats(
    { set: round.set, layer: roundLayer(), qtype: round.question.id, scope: round.scope, mode: round.mode });
  $('#end-note').hidden = true;
  renderRemove();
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

// Another section (the strip, the title), once this page's clicks are saved.
const noteHere = () => (document.body.dataset.screen === 'end' ? $('#end-note') : $('#menu-note'));
async function leaveFor(href) {
  if (await whenSaved(noteHere(), 'so they could be lost')) location.href = href;
}
function onSection({ id, href }) {
  if (id !== 'play') return leaveFor(href);
  if (document.body.dataset.screen === 'end') showMenu();
  else $('#menu-play').focus();
}

// The end screen's Stats: the stats page on that round's quiz, region,
// question type and mode instead of what it last showed (stats-page.js reads
// these).
const openStats = (round) => leaveFor('stats.html?' + new URLSearchParams(round));

// Play on another map set (a region the menu's Where offers from it): the
// page reloads with that set, remembered for next time, and starts the round.
async function playElsewhere(setId, scopeId) {
  if (!(await whenSaved($('#menu-note'), 'and would be lost'))) return;
  rememberSet(setId);
  location.href = `${location.pathname}?set=${encodeURIComponent(setId)}&play=${encodeURIComponent(scopeId)}`;
}

// ----- the picture of a round (?example; src/example.js) -----

// Draws the round of this choice partway through: in a click round, the
// pointer on the place asked; in a typing round, the empty box with its cursor
// (app.css draws both, as the page has no focus).
function showExample({ scope, layer: l, qtype: q, mode: m }) {
  startRound(scope, null, m, q, l);
  const ask = partway(round, performance.now());
  if (round.gridOrder) { round.gridOrder.sort((a, b) => fixed(a) - fixed(b)); if (!typingRound()) board.grid(round.gridOrder); }
  zoomedFor = null;
  syncMarks();
  zoomToQuestion();
  updateBar();
  const pointer = $('#ex-pointer') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ex-pointer' }));
  pointer.hidden = true;
  if (typingRound() && !placing()) return;
  const id = answerId(ask);
  let x, y;
  if (onBoard()) {
    const cell = document.querySelector(`.flag-cell[data-id="${ask.id}"]`);
    cell.scrollIntoView({ block: 'center' });
    const r = cell.getBoundingClientRect();
    [x, y] = [r.left + r.width * 0.6, r.top + r.height * 0.55];
  } else {
    const r = $('#map').getBoundingClientRect();
    const spot = map.project(dotRound() ? ask.at : ask.anchor ?? set.byId.get(id).anchor);
    const beside = dotRound() && !round.settings.hidePoints ? 5 : 0;   // the dot stays in view
    [x, y] = [r.left + spot[0] + beside, r.top + spot[1] + beside];
    if (!dotRound()) map.mark(id, 'ex-hover');
    hoverPoint(id);
  }
  pointer.style.transform = `translate(${x}px, ${y}px)`;
  pointer.hidden = false;
  moveCursorBox({ clientX: x, clientY: y });
}

// ----- boot -----

// Which places were already asked today, so first_today is right. Read
// through history.js, like every reader of the log (undone answers left
// out). A round waits for it (seenReady in boot): it decides its first
// question's first_today as it starts.
async function loadSeenToday() {
  try {
    const day = today();
    for (const a of readLog(await store.loadEvents()).asks) {
      if (a.day === day) seenToday.add(askKey(a.set, a.layer, a.qtype, a.target));
    }
  } catch {
    showSaving({ saving: false, pending: store.pending });
  }
}

async function boot() {
  try {
    set = await loadSet(SET_NAME);
  } catch (err) {
    $('#menu').replaceChildren(Object.assign(document.createElement('p'), { className: 'error', textContent: err.message }));
    $('#menu').hidden = false;
    return;
  }
  map = createMap($('#map'), { places: set.places, shapes: mainShapes(set), lakes: set.lakes });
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
  // Key hints on the page's own buttons (the menu adds its own below).
  for (const b of document.querySelectorAll('button[data-key]')) setLabel(b, b.textContent.trim());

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
  $('#quit-unsaved').onclick = () => { if (round.saved.length) removeRound(true); showMenu(); };
  $('#panels-toggle').onclick = () => setPanelsOn(!panelsOn);
  $('#panels').addEventListener('mouseleave', () => { $('#cursor-box').hidden = true; });
  $('#to-menu').onclick = showMenu;
  if (EXAMPLE) {
    document.documentElement.dataset.example = '';
    map.setView(viewFor(set.scopes[0]));   // the island panels need one before the first round
    window.geo = { set, map, get round() { return round; }, example: showExample };
    return;
  }
  mountSide('play', { go: onSection });
  if (!quizOf(layer).has(set)) layer = 'location';
  const seenReady = loadSeenToday();
  menu = createMenu({
    set, loadSet, pausedLayers: PAUSED_LAYERS, trackingPaused: () => view.trackingPaused,
    choice: {
      get: () => ({ layer, qtype, mode }),
      set: (c) => {
        if (c.layer && LAYERS.includes(c.layer)) setLayer(c.layer);
        if (c.qtype && QTYPES.includes(c.qtype)) setQtype(c.qtype);
        if (c.mode && MODE_NAMES.includes(c.mode)) setMode(c.mode);
      },
    },
    onPlay: (where) => (where.set === set.id ? seenReady.then(() => startRound(where.scope)) : playElsewhere(where.set, where.scope)),
    onHome: () => leaveFor('home.html'),
  });
  $('#answer').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); onTyped(); }
  });
  document.addEventListener('keydown', onKey);
  window.addEventListener('pagehide', () => store.flushOnExit());
  window.addEventListener('beforeunload', (e) => { if (store.pending) e.preventDefault(); });

  showMenu();
  // ?play=<scope>: Play on the menu picked a region of this set from another
  // page (playElsewhere). Start it, and take it out of the address.
  await seenReady;
  const playScope = new URLSearchParams(location.search).get('play');
  if (playScope) {
    history.replaceState(null, '', `${location.pathname}?set=${encodeURIComponent(set.id)}`);
    if (scopeOf(set, playScope)) startRound(playScope);
  }

  window.geo = { set, map, panels, board, menu, store, get round() { return round; }, startRound, showMenu };
}

boot();
