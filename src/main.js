// Boot, and switching between the menu, a round, and the end screen.
// Ties the map (drawing), the game (rules) and the store (saving) together.
//
// The map set comes from the address: index.html?set=world (the default).

import { createMap } from './map.js';
import { SETTINGS, newRound, click, skip, current, score, elapsed, misses, askKey } from './game.js';
import { QUESTIONS } from './questions.js';
import { createStore } from './store.js';
import { loadSet, scopeOf, placesInScope } from './sets.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const SET_NAME = params.get('set') || 'world';
const QTYPE = 'locate';

const session = 's-' + Math.random().toString(36).slice(2, 8);
let roundCount = 0;
let set, map, round, timerId, feedbackTimer;
let lastScope = null;
let seenToday = new Set();
let dayKey = localDay(new Date());

const store = createStore({ onStatus: showSaving });

function localDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

// ----- screens -----

function show(screen) {
  for (const id of ['menu', 'end']) $('#' + id).hidden = id !== screen;
  $('#bar').hidden = screen !== 'game';
  if (screen !== 'game') $('#cursor-box').hidden = true;
  document.body.dataset.screen = screen;
}

function buildMenu() {
  $('#set-name').textContent = set.name;
  const list = $('#scopes');
  list.innerHTML = '';
  for (const scope of set.scopes) {
    const n = placesInScope(set, scope.id).length;
    const b = document.createElement('button');
    b.innerHTML = `${scope.name} <span class="count">${n}</span>`;
    b.onclick = () => startRound(scope.id);
    list.appendChild(b);
  }
}

function showMenu() {
  stopTimer();
  round = null;
  map.clearMarks();
  const world = set.scopes[0];
  map.setView(world);
  map.setZoomable(false);
  show('menu');
}

// ----- a round -----

function startRound(scopeId, targets = null) {
  const scope = scopeOf(set, scopeId);
  const today = localDay(new Date());
  if (today !== dayKey) { dayKey = today; seenToday = new Set(); }
  lastScope = scopeId;
  roundCount += 1;
  round = newRound({
    id: 'r-' + roundCount,
    scope: scopeId,
    set: set.id,
    targets: targets || placesInScope(set, scopeId),
    question: QUESTIONS[QTYPE],
    now: performance.now(),
    seenToday,
  });
  map.clearMarks();
  setLastRight(null);
  map.setView(scope);
  map.setZoomable(Boolean(scope.zoom) || SETTINGS.zoomInRegions);
  show('game');
  $('#hint').hidden = !map.zoomable;
  updateBar();
  startTimer();
}

// The fields every log line shares, for the current round.
function lineBase(type) {
  return {
    v: 1, type, ts: nowIso(), session, round: round.id, set: round.set,
    layer: round.question.layer, qtype: round.question.id, scope: round.scope,
  };
}

function logEvent(ev) {
  const line = {
    ...lineBase('answer'),
    target: ev.target, clicked: ev.clicked, correct: ev.correct,
    attempt: ev.attempt, ms: ev.ms, first_today: ev.first_today,
  };
  store.save(line);
  return line;
}

// ----- "that was a guess" -----
// Marks the last question answered correctly. The answer line is already
// saved, so the mark is a line of its own pointing back at it (of_ts).
// Pressing again un-marks it; the latest mark line wins.

let lastRight = null;  // { line, name, marked } or null

function setLastRight(line, name) {
  lastRight = line ? { line, name, marked: false } : null;
  updateGuessButtons();
}

function toggleGuess() {
  if (!lastRight || !round) return;
  lastRight.marked = !lastRight.marked;
  const { line } = lastRight;
  store.save({
    ...lineBase('mark'), round: line.round, scope: line.scope,
    target: line.target, mark: 'guess', value: lastRight.marked, of_ts: line.ts,
  });
  updateGuessButtons();
}

function updateGuessButtons() {
  for (const b of [$('#guess'), $('#end-guess')]) {
    b.disabled = !lastRight;
    b.classList.toggle('pressed', Boolean(lastRight?.marked));
    b.setAttribute('aria-pressed', String(Boolean(lastRight?.marked)));
    b.textContent = !lastRight ? 'Was a guess (G)'
      : lastRight.marked ? `✓ ${lastRight.name} marked as a guess (G)`
      : `${lastRight.name} was a guess (G)`;
  }
  $('#end-guess').hidden = !lastRight;
}

function onMapClick(id) {
  if (!round || round.phase === 'done') return;
  const res = click(round, id, performance.now());
  if (res.kind === 'ignored') return;
  const line = res.event ? logEvent(res.event) : null;

  if (res.kind === 'correct') {
    map.mark(res.target.id, 'tint-' + round.results[res.target.id]);
    setLastRight(line, res.target.name);
    feedback('');
  } else if (res.kind === 'wrong') {
    const clicked = set.byId.get(id);
    map.flash(id, 'wrong', SETTINGS.wrongFlashMs);
    if (res.revealed) { setLastRight(null); reveal(res.target, `That's ${clicked.name}.`); }
    else feedback(`That's ${clicked.name}.`, 'wrong');
  } else if (res.kind === 'next') {
    map.unmark(res.target.id, 'reveal');
    map.mark(res.target.id, 'tint-miss');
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

// Feedback shows in the top bar and in the box by the mouse.
function feedback(text, kind = '', sticky = false) {
  clearTimeout(feedbackTimer);
  for (const el of [$('#feedback'), $('#cursor-note')]) {
    el.textContent = text;
    el.className = kind;
  }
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
  $('#progress').textContent = `${Math.min(round.index + 1, s.total)} / ${s.total}`;
  $('#attempts').textContent = round.phase === 'asking'
    ? `try ${round.attempt} of ${SETTINGS.maxAttempts}` : '';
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
  const s = score(round);
  const missed = misses(round);
  $('#end-score').textContent =
    `${s.firstTry} of ${s.total} on the first try (${Math.round(s.accuracy * 100)}%) in ${fmtTime(elapsed(round, 0))}`;
  const list = $('#misses');
  list.innerHTML = '';
  for (const p of missed) {
    const tries = round.results[p.id];
    const li = document.createElement('li');
    li.innerHTML = `<span class="tint-swatch tint-${tries || 'miss'}"></span>${p.name} <span class="muted">${tries ? `${tries} tries` : 'missed'}</span>`;
    list.appendChild(li);
  }
  $('#misses-title').hidden = !missed.length;
  $('#replay').hidden = !missed.length;
  $('#replay').textContent = `Replay misses (${missed.length})`;
  $('#replay').onclick = () => startRound(round.scope, missed);
  $('#again').onclick = () => startRound(round.scope);
  show('end');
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
    return;
  }
  map = createMap($('#map'), { places: set.places, shapes: set.shapes });
  map.onClick(onMapClick);
  buildMenu();

  $('#map').addEventListener('mousemove', moveCursorBox);
  $('#map').addEventListener('mouseleave', () => { $('#cursor-box').hidden = true; });
  $('#skip').onclick = onSkip;
  $('#guess').onclick = toggleGuess;
  $('#end-guess').onclick = toggleGuess;
  $('#quit').onclick = showMenu;
  $('#to-menu').onclick = showMenu;
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && round && round.phase !== 'done') showMenu();
    if (e.key.toLowerCase() === 'g') toggleGuess();
  });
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
