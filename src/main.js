// Boot, and switching between the menu, a round, and the end screen.
// Ties the map (drawing), the game (rules) and the store (saving) together.
//
// The map set comes from the address: index.html?set=world (the default).
//
// In a round, every action other than clicking the map has a key. A
// button's key is in its data-key attribute (several keys separated by
// spaces); the first one is shown on the button. Pressing a key clicks the
// visible, enabled button that has it. Keys are placeholders (Tyler's call).
// The menu and end screen have no keys: Tab / Shift+Tab move between their
// buttons (wrapping around inside the panel), and Enter or Space presses one.
// Each screen puts focus on its most likely button when it opens.

import { createMap } from './map.js';
import { SETTINGS, MODES, newRound, click, skip, current, score, elapsed, misses, askKey,
         markGuess, outcome, shownResults, lockedPlaces } from './game.js';
import { QUESTIONS } from './questions.js';
import { createStore } from './store.js';
import { loadSet, scopeOf, placesInScope } from './sets.js';
import { THEMES, TOGGLES, loadSettings, saveSettings, applySettings } from './settings.js';
import { drawTicks, latText, lonText } from './ticks.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const SET_NAME = params.get('set') || 'world';
const QTYPE = 'locate';
const TINTS = ['tint-1', 'tint-2', 'tint-3', 'tint-miss'];

const session = 's-' + Math.random().toString(36).slice(2, 8);
let roundCount = 0;
let set, map, round, timerId, feedbackTimer;
let seenToday = new Set();
let dayKey = localDay(new Date());
let mode = loadMode();
let lastScopeId = null;  // the menu focuses this region's button when it opens
let view = applySettings(loadSettings());  // theme and map elements (menu, "Settings")

// The chosen mode is remembered in this browser (a convenience only).
function loadMode() {
  try { const m = localStorage.getItem('geo-trainer.mode'); return MODES[m] ? m : 'normal'; }
  catch { return 'normal'; }
}
function setMode(m) {
  mode = m;
  try { localStorage.setItem('geo-trainer.mode', m); } catch { /* not remembered */ }
  updateModeButton();
}
function updateModeButton() {
  const b = $('#mode');
  b.classList.toggle('pressed', mode === 'hard');
  b.setAttribute('aria-pressed', String(mode === 'hard'));
  setLabel(b, mode === 'hard' ? 'Mode: Hard' : 'Mode: Normal');
  $('#mode-note').textContent = mode === 'hard'
    ? `${MODES.hard.maxAttempts} tries; answered countries stay clickable and stay coloured only until the next answer.`
    : `${MODES.normal.maxAttempts} tries; answered countries stay coloured and can't be clicked again.`;
}

const store = createStore({ onStatus: showSaving });

function localDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

// ----- buttons and keys -----

const KEY_NAMES = { Escape: 'Esc', ' ': 'Space' };

// Set a button's text, after its key: [G] Was a guess.
function setLabel(button, text) {
  const key = (button.dataset.key || '').split(' ')[0];
  button.innerHTML = '';
  if (key) {
    const kbd = document.createElement('kbd');
    kbd.textContent = KEY_NAMES[key] || key.toUpperCase();
    button.append(kbd);
  }
  button.append(text);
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

function onKey(e) {
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) return wrapTab(e);
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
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

function show(screen) {
  for (const id of ['menu', 'end']) $('#' + id).hidden = id !== screen;
  $('#bar').hidden = screen !== 'game';
  $('#hud').hidden = screen !== 'game';
  if (screen !== 'game') $('#cursor-box').hidden = true;
  document.body.dataset.screen = screen;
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
  drawTicks($('#ticks'), map, { top });
}

function showCoords(e) {
  const r = $('#map').getBoundingClientRect();
  const lonLat = map.unproject([e.clientX - r.left, e.clientY - r.top]);
  $('#coords').textContent = lonLat ? `${latText(lonLat[1], 1)}  ${lonText(lonLat[0], 1)}` : '';
}

function buildMenu() {
  $('#set-name').textContent = set.name;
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
  round = null;
  map.clearMarks();
  show('menu');
  map.setView(set.scopes[0]);
  map.setZoomable(false);
  ($(`#scopes [data-scope="${lastScopeId}"]`) || $('#scopes button')).focus();
}

// ----- a round -----

function startRound(scopeId, targets = null, roundMode = mode) {
  const scope = scopeOf(set, scopeId);
  const today = localDay(new Date());
  if (today !== dayKey) { dayKey = today; seenToday = new Set(); }
  roundCount += 1;
  lastScopeId = scopeId;
  round = newRound({
    id: 'r-' + roundCount,
    scope: scopeId,
    set: set.id,
    targets: targets || placesInScope(set, scopeId),
    question: QUESTIONS[QTYPE],
    now: performance.now(),
    mode: roundMode,
    seenToday,
  });
  map.clearMarks();
  setLastRight(null);
  feedback('');
  $('#caption').textContent = $('#end-caption').textContent = `Geography trainer · ${scope.name}`;
  show('game');  // first, so the map is fitted to the space left above the bar
  map.setView(scope);
  map.setZoomable(Boolean(scope.zoom) || SETTINGS.zoomInRegions);
  $('#hint').hidden = !map.zoomable;
  $('#mode-tag').hidden = round.mode !== 'hard';
  updateBar();
  startTimer();
}

// The fields every log line shares, for the current round.
function lineBase(type) {
  return {
    v: 1, type, ts: nowIso(), session, round: round.id, set: round.set,
    layer: round.question.layer, qtype: round.question.id, scope: round.scope, mode: round.mode,
  };
}

function logEvent(ev) {
  const line = {
    ...lineBase('answer'),
    target: ev.target, clicked: ev.clicked, correct: ev.correct,
    attempt: ev.attempt, ms: ev.ms, first_today: ev.first_today, left: ev.left,
  };
  store.save(line);
  return line;
}

// Colour answered places by how they came out (a guess shows as a miss).
// In normal mode they're all coloured and locked ('off': not clickable); in
// hard mode only the latest is coloured and none are locked. `all` colours
// every one (for the end of a round).
function syncMarks(all = false) {
  const shown = new Set(all ? round.finished : shownResults(round));
  const locked = new Set(lockedPlaces(round));
  for (const id of round.finished) {
    for (const t of TINTS) map.unmark(id, t);
    const o = outcome(round, id);
    if (shown.has(id)) map.mark(id, o === 'guess' || o === 'miss' ? 'tint-miss' : 'tint-' + o);
    if (locked.has(id)) map.mark(id, 'off');
    else map.unmark(id, 'off');
  }
}

// ----- "that was a guess" -----
// Marks the last question answered correctly. It then counts as a miss:
// red, out of the score, and in the misses. The answer line is already
// saved, so the mark is a line of its own pointing back at it (of_ts).
// Pressing again un-marks it; the latest mark line wins.

let lastRight = null;  // { line, name, marked } or null

function setLastRight(line, name) {
  lastRight = line ? { line, name, marked: false } : null;
  updateGuessButtons();
}

function toggleGuess() {
  if (!lastRight || !round || round.phase === 'done') return;
  lastRight.marked = !lastRight.marked;
  const { line } = lastRight;
  markGuess(round, line.target, lastRight.marked);
  store.save({
    ...lineBase('mark'), round: line.round, scope: line.scope,
    target: line.target, mark: 'guess', value: lastRight.marked, of_ts: line.ts,
  });
  syncMarks();
  updateGuessButtons();
  updateBar();
}

function updateGuessButtons() {
  const b = $('#guess');
  b.disabled = !lastRight;
  b.classList.toggle('pressed', Boolean(lastRight?.marked));
  b.setAttribute('aria-pressed', String(Boolean(lastRight?.marked)));
  setLabel(b, !lastRight ? 'Was a guess'
    : lastRight.marked ? `✓ ${lastRight.name} marked as a guess`
    : `${lastRight.name} was a guess`);
}

function onMapClick(id) {
  if (!round || round.phase === 'done') return;
  const res = click(round, id, performance.now());
  if (res.kind === 'ignored') return;
  const line = res.event ? logEvent(res.event) : null;

  if (res.kind === 'correct') {
    syncMarks();
    setLastRight(line, res.target.name);
    feedback('');
  } else if (res.kind === 'wrong') {
    const clicked = set.byId.get(id);
    map.flash(id, 'wrong', SETTINGS.wrongFlashMs);
    if (res.revealed) { setLastRight(null); syncMarks(); reveal(res.target, `That's ${clicked.name}.`); }
    else feedback(`That's ${clicked.name}.`, 'wrong');
  } else if (res.kind === 'next') {
    map.unmark(res.target.id, 'reveal');
    syncMarks();
    feedback('');
  }
  afterMove();
}

function onSkip() {
  if (!round) return;
  const res = skip(round, performance.now());
  if (res.kind === 'ignored') return;
  logEvent(res.event);
  setLastRight(null);
  syncMarks();
  reveal(res.target, '');
  afterMove();
}

function reveal(target, said) {
  map.mark(target.id, 'reveal');
  map.ensureVisible(target.id);
  feedback(`${said} Here it is: click it to go on.`.trim(), 'reveal', true);
}

function afterMove() {
  if (round.phase === 'done') return endRound();
  updateBar();
}

// Feedback shows in the line under the question.
function feedback(text, kind = '', sticky = false) {
  clearTimeout(feedbackTimer);
  const el = $('#feedback');
  el.textContent = text;
  el.className = kind;
  if (text && !sticky) feedbackTimer = setTimeout(() => feedback(''), 2500);
}

// ----- the box that follows the mouse -----

function moveCursorBox(e) {
  const box = $('#cursor-box');
  box.hidden = !(round && round.phase !== 'done');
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
    $('#prompt').innerHTML = round.question.prompt(target).replace(target.name, `<b>${target.name}</b>`);
    $('#cursor-target').textContent = target.name;
  }
  const s = score(round);
  $('#progress').innerHTML = `<span class="n">${Math.min(round.index + 1, s.total)}</span><span class="of">/${s.total}</span>`;
  $('#attempts').textContent = round.phase === 'asking'
    ? `try ${round.attempt} of ${round.settings.maxAttempts}` : '';
  $('#score').textContent = s.answered
    ? `${s.firstTry}/${s.answered} first try (${Math.round(s.accuracy * 100)}%)` : 'first try: –';
  $('#skip').disabled = round.phase !== 'asking';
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
  feedback('');
  syncMarks(true);  // the whole round's colours, behind the end screen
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
    const o = outcome(round, p.id);
    const swatch = typeof o === 'number' ? o : 'miss';
    const note = o === 'guess' ? 'guess' : o === 'miss' ? 'missed' : `${o} tries`;
    const li = document.createElement('li');
    li.innerHTML = `<span class="tint-swatch tint-${swatch}"></span>${p.name} <span class="muted">${note}</span>`;
    list.appendChild(li);
  }
  $('#misses-title').hidden = !missed.length;
  $('#replay').hidden = !missed.length;
  setLabel($('#replay'), `Replay misses (${missed.length})`);
  $('#replay').onclick = () => startRound(round.scope, misses(round), round.mode);
  $('#again').onclick = () => startRound(round.scope, null, round.mode);
}

// ----- saving status -----

function showSaving({ saving, pending }) {
  const el = $('#saving');
  el.hidden = saving;
  el.textContent = `Not saving: can't reach the server. ${pending} click${pending === 1 ? '' : 's'} held, retrying…`;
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
  map = createMap($('#map'), { places: set.places, shapes: set.shapes });
  map.onClick(onMapClick);
  map.onZoom(redrawTicks);
  new ResizeObserver(redrawTicks).observe($('#hud-tl'));  // the question grew or shrank
  setupSettings();
  // Key hints on the page's own buttons (the menu adds its own below).
  for (const b of document.querySelectorAll('button[data-key]')) setLabel(b, b.textContent.trim());
  buildMenu();

  $('#map').addEventListener('mousemove', moveCursorBox);
  $('#map').addEventListener('mousemove', showCoords);
  $('#map').addEventListener('mouseleave', () => { $('#cursor-box').hidden = true; $('#coords').textContent = ''; });
  $('#skip').onclick = onSkip;
  $('#guess').onclick = toggleGuess;
  $('#quit').onclick = showMenu;
  $('#to-menu').onclick = showMenu;
  $('#mode').onclick = () => setMode(mode === 'hard' ? 'normal' : 'hard');
  updateModeButton();
  document.addEventListener('keydown', onKey);
  window.addEventListener('pagehide', () => store.flushOnExit());
  window.addEventListener('beforeunload', (e) => { if (store.pending) e.preventDefault(); });

  showMenu();

  // Which places were already asked today, so first_today is right.
  try {
    const today = localDay(new Date());
    for (const ev of await store.loadEvents()) {
      // A line without a type is an answer (older lines); other types are skipped.
      if ((ev.type ?? 'answer') === 'answer' && ev.ts && localDay(new Date(ev.ts)) === today) {
        seenToday.add(askKey(ev.set, ev.layer, ev.qtype, ev.target));
      }
    }
  } catch {
    showSaving({ saving: false, pending: store.pending });
  }

  window.geo = { set, map, store, get round() { return round; }, startRound, showMenu };
}

boot();
