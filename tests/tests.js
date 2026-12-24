// Checks for the game's logic, run in the browser (there's no Node here):
// open /tests/ while the preview server is running. Every line should say ok.
// The result is also in window.testResults, for automated checks.
//
// To add a check: test('what should be true', () => { eq(actual, expected); })
// inside a group. A test can be async.

import { SETTINGS, MODES, MODE_NAMES, modeRules, roundChoice, shownResults, lockedPlaces, newRound, click, skip, current, score, misses,
         elapsed, shuffled, askKey, outcome, endOutcome, undo, canUndo, pause, resume } from '../src/game.js';
import { QUESTIONS, CAPITAL_QUESTIONS, FLAG_QUESTIONS, questionFor } from '../src/questions.js';
import { createStore, parseLog, STORE_SETTINGS } from '../src/store.js';
import { loadSet, placesInScope, pinSpots, flagOf, capitalsOf, SETS, chosenSet, rememberSet } from '../src/sets.js';
import { drawnElsewhere, mainShapes, panelsOf } from '../src/layout.js';
import { createNames, createCapitalNames, createCityNames, nameKey, editDistance, ALIASES } from '../src/names.js';
import { createMap, MAP_SETTINGS, clipConvex, hitCells, distanceToRings, spreadPoints, leaderPath } from '../src/map.js';
import { DEFAULT_SETTINGS, SETTINGS_KEY, TOGGLES, cleanSettings, loadSettings, saveSettings, applySettings } from '../src/settings.js';
import { edgeTicks } from '../src/ticks.js';
import { moveOldKeys, readKey, writeKey } from '../src/storage.js';
import { esc, setRoundLook } from '../src/ui.js';
import { createFlagBoard } from '../src/flags.js';
import { QUIZZES, LAYERS, quizOf } from '../src/quizzes.js';
import { QUIZ_TEXT, TEXT, textOf } from '../src/quiz-text.js';
import { readLog, localParts, dayNumber, clickMs } from '../src/history.js';
import { fakeLog } from '../src/fake-log.js';
import { toCsv, toJsonLines, saveFile } from '../src/export.js';
import { partway } from '../src/example.js';
import { zoomAtSpot, zoomToFit, ZOOM_AREAS } from '../src/zoom.js';
import { applyFilter, summary as statsSummary, byDay, byWeek, byPlace, troubleOrder, mixUps, byMode,
         correctMs, denseRank, stretch, rolling, rollingWindow, rollingMedian, byRegion } from '../src/stats.js';

// ----- a very small test runner -----

const groups = [];
let current_ = null;
function group(name, fn) {
  current_ = { name, tests: [] };
  groups.push(current_);
  fn();
}
function test(name, fn) {
  current_.tests.push({ name, fn });
}
const show = (v) => JSON.stringify(v);
function eq(actual, expected) {
  if (show(actual) !== show(expected)) throw new Error(`expected ${show(expected)}\n      but got  ${show(actual)}`);
}
function ok(value, message = 'expected this to be true') {
  if (!value) throw new Error(message);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// The game pages tested below share this origin's localStorage: a round
// starts with the remembered quiz (Countries or Capitals), so start from
// Countries, as the older tests expect.
try { localStorage.removeItem('atlas-cognita.layer'); } catch { /* none */ }
// The same for the map set: pages without ?set= open the one picked last.
try { localStorage.removeItem('atlas-cognita.set'); } catch { /* none */ }

// A repeatable random number generator, so shuffles are the same every run.
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const PLACES = ['AAA', 'BBB', 'CCC', 'DDD'].map((id) => ({ id, name: 'Place ' + id }));
function makeRound(extra = {}) {
  return newRound({ id: 'r-1', scope: 'test', targets: PLACES, question: QUESTIONS.locate,
                    now: 0, rng: seeded(7), mode: 'easy', ...extra });
}

// ----- game -----

group('game: queue and attempts', () => {
  test('the queue holds every target exactly once, shuffled', () => {
    const r = makeRound();
    eq(r.queue.map((p) => p.id).sort(), ['AAA', 'BBB', 'CCC', 'DDD']);
    const many = shuffled([...Array(30).keys()], seeded(1));
    ok(many.some((v, i) => v !== i), 'a 30-item shuffle left everything in place');
  });
  test('with shuffle off, the queue keeps the given order', () => {
    const r = makeRound({ settings: { ...SETTINGS, shuffle: false } });
    eq(r.queue.map((p) => p.id), ['AAA', 'BBB', 'CCC', 'DDD']);
  });
  test('a right first click scores 1, logs attempt 1, and moves on', () => {
    const r = makeRound();
    const first = current(r);
    const res = click(r, first.id, 1500);
    eq(res.kind, 'correct');
    eq(res.event, { target: first.id, clicked: first.id, correct: true, attempt: 1, ms: 1500, first_today: true, left: 4 });
    eq(r.results[first.id], 1);
    ok(current(r) !== first, 'still asking the same place');
  });
  test('a wrong click logs what was clicked and allows another try', () => {
    const r = makeRound();
    const t = current(r);
    const res = click(r, 'ZZZ', 1000);
    eq(res.kind, 'wrong');
    eq(res.revealed, false);
    eq([res.event.clicked, res.event.correct, res.event.attempt], ['ZZZ', false, 1]);
    eq(r.attempt, 2);
    eq(current(r), t);
    // ms counts from the previous click, not from the prompt
    eq(click(r, t.id, 1800).event, { target: t.id, clicked: t.id, correct: true, attempt: 2, ms: 800, first_today: true, left: 4 });
    eq(r.results[t.id], 2);
  });
  test('after three misses the answer is shown; only clicking it moves on, and that is not logged', () => {
    const r = makeRound();
    const t = current(r);
    click(r, 'X1', 1);
    click(r, 'X2', 2);
    const third = click(r, 'X3', 3);
    eq([third.kind, third.revealed, third.event.attempt], ['wrong', true, 3]);
    eq(r.phase, 'revealed');
    eq(r.results[t.id], 0);
    eq(click(r, 'X4', 4).kind, 'ignored');
    const next = click(r, t.id, 5);
    eq(next.kind, 'next');
    eq(next.event, undefined);
    eq(r.phase, 'asking');
    eq(r.attempt, 1);
  });
  test('the number of attempts comes from the settings', () => {
    const r = makeRound({ settings: { ...SETTINGS, maxAttempts: 1 } });
    eq(click(r, 'X', 1).revealed, true);
  });
  test('skip logs clicked: null and shows the answer', () => {
    const r = makeRound();
    const t = current(r);
    click(r, 'X1', 100);
    const res = skip(r, 300);
    eq(res.event, { target: t.id, clicked: null, correct: false, attempt: 2, ms: 200, first_today: true, left: 4 });
    eq(r.phase, 'revealed');
    eq(skip(r, 400).kind, 'ignored');
    eq(click(r, t.id, 500).kind, 'next');
  });
  test('a round ends after the last place; score and misses add up', () => {
    const r = makeRound();
    const order = r.queue.map((p) => p.id);
    click(r, order[0], 10);                                  // first try
    click(r, 'X', 20); click(r, order[1], 30);               // second try
    skip(r, 40); click(r, order[2], 50);                     // skipped
    click(r, order[3], 60);                                  // first try
    eq(r.phase, 'done');
    eq(current(r), null);
    eq(score(r), { firstTry: 2, answered: 4, total: 4, accuracy: 0.5 });
    eq(misses(r).map((p) => p.id), [order[1], order[2]]);
    eq(elapsed(r, 9999), 60);
    eq(click(r, order[0], 70).kind, 'ignored');
  });
  test('an empty round is done at once', () => {
    const r = newRound({ id: 'r', scope: 's', targets: [], question: QUESTIONS.locate, now: 5 });
    eq([r.phase, current(r)], ['done', null]);
  });
});

group('game: modes', () => {
  const inOrder = { ...SETTINGS, shuffle: false };
  test('three modes: easy, normal, hard', () => {
    eq(MODE_NAMES, ['easy', 'normal', 'hard']);
    eq(MODE_NAMES.map((m) => MODES[m].maxAttempts), [3, 2, 2]);
    eq(MODE_NAMES.map((m) => MODES[m].borders), [true, true, false]);
    ok(MODES.hard.bufferPx > 0 && !MODES.easy.bufferPx && !MODES.normal.bufferPx, 'only hard has a click buffer');
  });
  test("easy mode: a place answered this round can't be clicked again", () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'AAA', 1);
    eq(click(r, 'AAA', 2).kind, 'ignored');
    eq(r.attempt, 1);
    eq(click(r, 'CCC', 3).kind, 'wrong');
  });
  test('easy mode: the revealed answer can still be clicked to go on', () => {
    const r = makeRound({ settings: { ...inOrder, maxAttempts: 1 } });
    click(r, 'X', 1);
    eq(click(r, 'AAA', 2).kind, 'next');
  });
  test('easy mode: answered places are locked, but not a revealed one waiting to be clicked', () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'AAA', 1);
    eq(lockedPlaces(r), ['AAA']);
    skip(r, 2);                       // BBB is revealed
    eq(lockedPlaces(r), ['AAA']);
    click(r, 'BBB', 3);               // go on
    eq(lockedPlaces(r), ['AAA', 'BBB']);
  });
  for (const mode of ['normal', 'hard']) {
    test(`${mode} mode locks nothing`, () => {
      const r = makeRound({ mode, settings: inOrder });
      click(r, 'AAA', 1); skip(r, 2);
      eq(lockedPlaces(r), []);
    });
    test(`${mode} mode: two tries, and answered places can be clicked (as a wrong answer)`, () => {
      const r = makeRound({ mode, settings: inOrder });
      eq(r.settings.maxAttempts, 2);
      click(r, 'AAA', 1);
      const res = click(r, 'AAA', 2);
      eq([res.kind, res.event.clicked, res.revealed], ['wrong', 'AAA', false]);
      eq(click(r, 'DDD', 3).revealed, true);
    });
  }
  test('normal and hard colour only the latest answered place; easy colours all', () => {
    const rounds = MODE_NAMES.map((mode) => makeRound({ mode, settings: inOrder }));
    for (const r of rounds) { click(r, 'AAA', 1); click(r, 'BBB', 2); }
    eq(rounds.map(shownResults), [['AAA', 'BBB'], ['BBB'], ['BBB']]);
  });
  test('a click inside the buffer is logged as near', () => {
    const r = makeRound({ mode: 'hard', settings: inOrder });
    eq(click(r, 'AAA', 1, { near: true }).event.near, true);
    eq('near' in click(r, 'BBB', 2).event, false);
  });
  test('answers record how many places were left, this one included', () => {
    const r = makeRound({ settings: inOrder });
    eq(click(r, 'AAA', 1).event.left, 4);
    eq(click(r, 'X', 2).event.left, 3);
    eq(click(r, 'BBB', 3).event.left, 3);
    click(r, 'CCC', 4);
    eq(click(r, 'DDD', 5).event.left, 1);
  });
  test('an unknown mode is an error', () => {
    let msg = '';
    try { makeRound({ mode: 'nope' }); } catch (err) { msg = err.message; }
    ok(msg.includes('nope'), `got "${msg}"`);
  });
});

group('game: mix-ups', () => {
  const inOrder = { ...SETTINGS, shuffle: false };
  test('a place clicked by mistake for another, then got first try, is reviewed (mixed)', () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'BBB', 1); click(r, 'AAA', 2);   // asked AAA, clicked BBB first
    click(r, 'BBB', 3);                       // BBB right on its first try
    eq([outcome(r, 'BBB'), endOutcome(r, 'BBB')], [1, 'mixed']);
    eq(r.wrongFor, { BBB: ['AAA'] });
    eq(score(r).firstTry, 0);                 // not a first try in the score either
    eq(misses(r).map((p) => p.id), ['AAA', 'BBB']);
  });
  test('the same if it was clicked by mistake after being answered (normal mode)', () => {
    const r = makeRound({ mode: 'normal', settings: inOrder });
    click(r, 'AAA', 1);
    click(r, 'AAA', 2); click(r, 'BBB', 3);  // asked BBB, clicked AAA first
    eq(endOutcome(r, 'AAA'), 'mixed');
  });
  test('a mix-up with a place outside the round is not tracked; a worse outcome stays', () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'ZZZ', 1); click(r, 'AAA', 2);
    eq(r.wrongFor, {});
    click(r, 'CCC', 3); click(r, 'BBB', 4);  // CCC clicked for BBB
    skip(r, 5); click(r, 'CCC', 6);          // CCC itself then missed
    eq(endOutcome(r, 'CCC'), 'miss');
  });
});

group('game: undo', () => {
  const inOrder = { ...SETTINGS, shuffle: false };
  test('undo takes back a wrong click: same place, same try, mix-up gone', () => {
    const r = makeRound({ settings: inOrder });
    const res = click(r, 'BBB', 100);
    const u = undo(r);
    eq([u.kind, u.undid, u.event], ['undone', 'wrong', res.event]);
    eq([current(r).id, r.attempt, r.wrongFor], ['AAA', 1, {}]);
    eq(click(r, 'AAA', 300).event.attempt, 1);
  });
  test('undo takes back a right answer and goes back to that place', () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'AAA', 1);
    eq(undo(r).undid, 'correct');
    eq([current(r).id, r.results, r.finished], ['AAA', {}, []]);
  });
  test('undo steps back one at a time: go on, the last miss, then "I don\'t know"', () => {
    const r = makeRound({ mode: 'normal', settings: inOrder });
    click(r, 'X', 1); click(r, 'Y', 2);      // missed, revealed
    click(r, 'AAA', 3);                      // go on
    eq(undo(r).undid, 'next');
    eq([r.phase, current(r).id], ['revealed', 'AAA']);
    eq(undo(r).undid, 'wrong');
    eq([r.phase, r.attempt, 'AAA' in r.results], ['asking', 2, false]);
    undo(r);
    skip(r, 4);
    eq(undo(r).undid, 'skipped');
    eq([r.phase, r.attempt], ['asking', 1]);
    eq([canUndo(r), undo(r).kind], [false, 'ignored']);
  });
  test('first_today comes back too', () => {
    const seen = new Set();
    const r = makeRound({ seenToday: seen, settings: inOrder });
    click(r, 'X', 1);
    undo(r);
    eq(seen.size, 0);
    eq(click(r, 'AAA', 2).event.first_today, true);
  });
  test('ms counts from the prompt after an undo', () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'X', 1000);
    undo(r);
    eq(click(r, 'AAA', 1500).event.ms, 1500);
  });
  test('nothing to undo once the round is done', () => {
    const r = makeRound({ targets: [PLACES[0]] });
    click(r, 'AAA', 1);
    eq(canUndo(r), false);
  });
});

group('game: pause', () => {
  const inOrder = { ...SETTINGS, shuffle: false };
  test("while paused nothing can be answered or undone, and the clock doesn't run", () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'X', 100);
    ok(pause(r, 200), 'did not pause');
    eq([click(r, 'AAA', 300).kind, skip(r, 300).kind, undo(r).kind, canUndo(r)], ['ignored', 'ignored', 'ignored', false]);
    eq(elapsed(r, 5000), 200);
    ok(resume(r, 1200), 'did not resume');
    eq(elapsed(r, 1300), 300);
    eq(click(r, 'AAA', 1300).event.ms, 200);   // 100 before the pause, 100 after
  });
  test('an undo after a pause still leaves the paused time out', () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'X', 100);
    pause(r, 200); resume(r, 1200);
    undo(r);
    eq(click(r, 'AAA', 1300).event.ms, 300);
  });
});

group('game: first_today', () => {
  test('a place already asked today is not first_today; a new one is, and is then remembered', () => {
    const seen = new Set([askKey('world', 'location', 'locate', 'AAA')]);
    const r = makeRound({ seenToday: seen, settings: { ...SETTINGS, shuffle: false } });
    eq(click(r, 'AAA', 1).event.first_today, false);
    eq(click(r, 'BBB', 2).event.first_today, true);
    ok(seen.has(askKey('world', 'location', 'locate', 'BBB')));
    ok(!seen.has(askKey('world', 'location', 'locate', 'CCC')), 'CCC was marked before it was answered');
  });
  test('replaying a place later the same day is not first_today, on every attempt', () => {
    const seen = new Set();
    const r1 = makeRound({ seenToday: seen, targets: [PLACES[0]] });
    click(r1, 'X', 1); click(r1, 'AAA', 2);
    const r2 = makeRound({ seenToday: seen, targets: [PLACES[0]] });
    eq(click(r2, 'X', 3).event.first_today, false);
    eq(click(r2, 'AAA', 4).event.first_today, false);
  });
});

group('game: replay rounds', () => {
  test('a round is not a replay unless it says so (main.js logs replay: true from this)', () => {
    eq(makeRound().replay, false);
    eq(makeRound({ replay: true }).replay, true);
  });
});

// ----- store -----

// A fake server: can be switched off, and records every event it accepts.
function fakeServer() {
  const s = { up: true, received: [] };
  s.fetch = async (url, opts = {}) => {
    if (!s.up) throw new TypeError('Failed to fetch');
    if (opts.method === 'POST') {
      const events = JSON.parse(opts.body);
      s.received.push(...events);
      return { ok: true, json: async () => ({ written: events.length }) };
    }
    return { ok: true, text: async () => s.received.map((e) => JSON.stringify(e)).join('\n') + '\n' };
  };
  return s;
}

group('store', () => {
  test('events are sent to the server as they happen', async () => {
    const server = fakeServer();
    const store = createStore({ fetchFn: server.fetch });
    await store.save({ n: 1 });
    await store.save({ n: 2 });
    eq(server.received, [{ n: 1 }, { n: 2 }]);
    eq(store.pending, 0);
  });
  test('with the server down, events are held, the warning shows, and retries deliver each one once', async () => {
    const server = fakeServer();
    const statuses = [];
    const store = createStore({ fetchFn: server.fetch, retryMs: 20, onStatus: (s) => statuses.push(s) });
    await store.save({ n: 1 });
    server.up = false;
    await store.save({ n: 2 });
    await store.save({ n: 3 });
    eq(store.saving, false);
    eq(store.pending, 2);
    ok(statuses.some((s) => !s.saving), 'no "not saving" status was reported');
    await wait(60);
    eq(store.pending, 2);
    server.up = true;
    await wait(60);
    eq(store.saving, true);
    eq(store.pending, 0);
    eq(server.received.map((e) => e.n), [1, 2, 3]);
  });
  test('loadEvents reads the log back', async () => {
    const server = fakeServer();
    const store = createStore({ fetchFn: server.fetch });
    await store.save({ target: 'TGO' });
    eq(await store.loadEvents(), [{ target: 'TGO' }]);
  });
  test('a long queue goes in batches, so one POST never outgrows what the server takes', async () => {
    const server = fakeServer();
    const sizes = [];
    const fetchFn = (url, opts) => { sizes.push(JSON.parse(opts.body).length); return server.fetch(url, opts); };
    const store = createStore({ fetchFn, retryMs: 10000, settings: { ...STORE_SETTINGS, batchSize: 3 } });
    server.up = false;
    for (let n = 1; n <= 7; n++) await store.save({ n });
    server.up = true;
    await store.flush();
    eq([store.pending, server.received.map((e) => e.n)], [0, [1, 2, 3, 4, 5, 6, 7]]);
    ok(sizes.every((n) => n <= 3), 'a batch was bigger than batchSize: ' + sizes);
  });
  test('an event saved after a page-close beacon, while a POST is on its way, is kept and sent', async () => {
    const server = fakeServer();
    let release;
    const slow = (url, opts) => new Promise((r) => { release = () => r(server.fetch(url, opts)); });
    const store = createStore({ fetchFn: slow, sendBeacon: () => true });
    store.save({ n: 1 });   // its POST hangs
    store.flushOnExit();    // the page is hidden: the beacon takes n: 1 too
    store.save({ n: 2 });   // the page came back (back/forward cache)
    release();              // the first POST lands: only n: 1 may leave the queue
    await wait(10);
    eq(store.pending, 1);
    release();              // the POST for n: 2
    await wait(10);
    eq([store.pending, server.received.map((e) => e.n)], [0, [1, 2]]);
  });
  test('on page close, held events go in beacons under the size limit; a refused beacon keeps its events', () => {
    const sent = [];
    let accept = 2;
    const sendBeacon = (url, blob) => { if (!accept) return false; accept -= 1; sent.push(blob.size); return true; };
    const store = createStore({ fetchFn: async () => { throw new TypeError('down'); }, retryMs: 10000, sendBeacon,
                                settings: { ...STORE_SETTINGS, beaconBytes: 60 } });
    for (let n = 1; n <= 9; n++) store.save({ n, pad: 'xxxxxxxxxx' });  // about 25 bytes each: two to a beacon
    store.flushOnExit();
    eq(sent.length, 2);
    ok(sent.every((b) => b <= 60), 'a beacon was over the limit: ' + sent);
    eq(store.pending, 5);  // two beacons of two went; the third was refused
  });
  test('in the desktop app, events go to the app (log_append) and the log comes back from it (log_read)', async () => {
    const lines = [];
    const calls = [];
    const invoke = async (cmd, args) => {
      calls.push(cmd);
      if (cmd === 'log_append') { lines.push(...args.events); return args.events.length; }
      if (cmd === 'log_read') return lines.map((e) => JSON.stringify(e)).join('\n') + '\n';
      throw new Error('unknown command ' + cmd);
    };
    const store = createStore({ invoke });
    await store.save({ n: 1 });
    await store.save({ n: 2 });
    eq([store.pending, await store.loadEvents()], [0, [{ n: 1 }, { n: 2 }]]);
    eq(calls, ['log_append', 'log_append', 'log_read']);
  });
  test('in the desktop app, a failed save is held and retried like a server that is down', async () => {
    let up = false;
    const got = [];
    const invoke = async (cmd, args) => { if (!up) throw new Error('down'); got.push(...args.events); };
    const store = createStore({ invoke, retryMs: 20 });
    await store.save({ n: 1 });
    eq([store.saving, store.pending], [false, 1]);
    up = true;
    await wait(60);
    eq([store.saving, store.pending, got], [true, 0, [{ n: 1 }]]);
  });
  test('the log parser skips blank and damaged lines', () => {
    eq(parseLog('{"a":1}\n\n{broken\r\n{"b":2}\n'), [{ a: 1 }, { b: 2 }]);
  });
});

// ----- map sets -----

const FIXTURES = new URL('./fixtures/sets/', import.meta.url);
const world = await loadSet('world');

group('map sets', () => {
  test('a set is loaded by its name, from its own folder', async () => {
    const mini = await loadSet('mini', FIXTURES);
    eq(mini.id, 'mini');
    eq(mini.places.length, 3);
    eq(mini.shapes.features.length, 3);
    eq(placesInScope(mini, 'all').map((p) => p.id), ['test:a', 'test:b']);
    eq(placesInScope(mini, 'west').map((p) => p.id), ['test:a']);
  });
  test('a missing set fails with its name in the message', async () => {
    let msg = '';
    try { await loadSet('no-such-set'); } catch (err) { msg = err.message; }
    ok(msg.includes('no-such-set'), `got "${msg}"`);
  });
  test('the game page loads the set named in its address', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;width:800px;height:500px';
    frame.src = '../index.html?set=no-such-set';
    document.body.appendChild(frame);
    let text = '';
    for (let i = 0; i < 40 && !text.includes('no-such-set'); i++) {
      await wait(50);
      text = frame.contentDocument?.body?.textContent || '';
    }
    frame.remove();
    ok(text.includes('no-such-set'), 'the page did not try to load the named set');
  });
  test('world: 197 askable places, ids unique', () => {
    eq(world.places.filter((p) => p.askable).length, 197);
    eq(new Set(world.places.map((p) => p.id)).size, world.places.length);
  });
  test('world: every place has a shape and every shape has a place', () => {
    const shapeIds = new Set(world.shapes.features.map((f) => f.id));
    eq(world.places.filter((p) => !shapeIds.has(p.id)).map((p) => p.id), []);
    eq([...shapeIds].filter((id) => !world.byId.has(id)), []);
  });
  test("world: overseas pieces drawn as part of a country are territories of their own", () => {
    for (const id of ['territory:martinique', 'territory:guadeloupe', 'territory:french-guiana',
                      'territory:reunion', 'territory:bonaire', 'territory:tokelau']) {
      eq([id, world.byId.get(id)?.askable], [id, false]);
    }
    const [[w, s], [e, n]] = d3.geoBounds(world.shapes.features.find((f) => f.id === 'FRA'));
    ok(w > -10 && e < 12 && s > 40 && n < 52, `France still reaches ${[w, s, e, n].map(Math.round)}`);
  });
  test('world: every askable place is in exactly one region scope', () => {
    const regionScopes = world.scopes.filter((s) => s.regions);
    const counts = new Map();
    for (const s of regionScopes) for (const p of placesInScope(world, s.id)) counts.set(p.id, (counts.get(p.id) || 0) + 1);
    eq(world.places.filter((p) => p.askable && counts.get(p.id) !== 1).map((p) => p.id), []);
    eq(placesInScope(world, 'world').length, 197);
  });
});

// ----- map -----

const stage = document.getElementById('stage');
const worldMap = createMap(stage, { places: world.places, shapes: world.shapes });
await wait(0);

group('map: every askable place can be clicked', () => {
  for (const scope of world.scopes) {
    test(`${scope.name}: each place is on screen with a target of at least ${MAP_SETTINGS.minTargetPx}px` +
         (scope.zoom ? ' (zooming in where needed)' : ''), () => {
      worldMap.setView(scope);
      const ids = new Set(placesInScope(world, scope.id).map((p) => p.id));
      const targets = worldMap.clickTargets().filter((t) => ids.has(t.id));
      eq(targets.length, ids.size);
      const bad = [];
      for (const t of targets) {
        let { size, onScreen } = t;
        if (scope.zoom && size < MAP_SETTINGS.minTargetPx) {
          worldMap.zoomAround(t.id, 4);
          ({ size, onScreen } = worldMap.clickTargets().find((x) => x.id === t.id));
          worldMap.resetZoom();
        }
        if (!onScreen || size < MAP_SETTINGS.minTargetPx) bad.push(`${t.id} ${t.via} ${size.toFixed(1)}px${onScreen ? '' : ' off screen'}`);
      }
      eq(bad, []);
    });
  }
  test('clicking a dot reports its place', () => {
    worldMap.setView(world.scopes.find((s) => s.id === 'europe'));
    const dot = stage.querySelector('.dot[data-id="VAT"] .hit');
    ok(dot, 'Vatican City has no dot in the Europe view');
    const got = [];
    worldMap.onClick((id) => got.push(id));
    dot.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    eq(got, ['VAT']);
  });
  test('marks show on both the shape and the dot', () => {
    worldMap.mark('VAT', 'tint-2');
    ok(stage.querySelector('path.place[data-id="VAT"]').classList.contains('tint-2'));
    ok(stage.querySelector('.dot[data-id="VAT"]').classList.contains('tint-2'));
    worldMap.clearMarks();
    ok(!stage.querySelector('.dot[data-id="VAT"]').classList.contains('tint-2'));
  });
  test('flashing a place again restarts its time; clearing marks ends every flash', async () => {
    const has = () => stage.querySelector('path.place[data-id="FRA"]').classList.contains('wrong');
    worldMap.flash('FRA', 'wrong', 60);
    await wait(40);
    worldMap.flash('FRA', 'wrong', 60);  // the first one's end mustn't cut this one short
    await wait(40);
    ok(has(), 'the second flash ended with the first');
    await wait(50);
    ok(!has(), 'the flash never ended');
    worldMap.flash('FRA', 'wrong', 30);
    worldMap.clearMarks();
    worldMap.mark('FRA', 'wrong');
    await wait(50);
    ok(has(), 'a flash from before clearMarks took away a later mark');
    worldMap.clearMarks();
  });
  test('onChange tells which place changed; marksOf and styleOf give a copy of it', () => {
    const got = [];
    worldMap.onChange((id) => got.push(id));
    worldMap.mark('DEU', 'tint-1');
    worldMap.setStyle('DEU', '--a', 0.5);
    worldMap.setMarks('ITA', ['v', 'half-lo']);
    eq([got.slice(-3), worldMap.marksOf('DEU'), worldMap.styleOf('DEU'), worldMap.marksOf('ITA')],
       [['DEU', 'DEU', 'ITA'], ['tint-1'], { '--a': '0.5' }, ['v', 'half-lo']]);
    worldMap.marksOf('DEU').push('nope');
    eq(worldMap.marksOf('DEU'), ['tint-1']);
    worldMap.clearMarks();
    worldMap.clearStyles();
    eq([worldMap.marksOf('DEU'), worldMap.styleOf('DEU')], [[], {}]);
  });
  test('a place with an outline mark, or under the mouse, is drawn over its neighbours', () => {
    const path = (id) => stage.querySelector(`path.place[data-id="${id}"]`);
    const last = () => path('BRA').parentNode.lastElementChild.getAttribute('data-id');
    worldMap.mark('BRA', 'selected');
    worldMap.mark('PER', 'v');  // a colour-only mark doesn't move it
    eq(last(), 'BRA');
    path('PER').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    eq(last(), 'PER');
    path('PER').dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    eq(last(), 'BRA');
    worldMap.clearMarks();
  });
});

group('map: clicks with a buffer', () => {
  const square = [[[0, 0], [10, 0], [10, 10], [0, 10]]];
  test('distance to a shape: 0 inside, to the nearest edge outside, holes are outside', () => {
    eq(distanceToRings(square, [5, 5]), 0);
    eq(distanceToRings(square, [13, 5]), 3);
    eq(distanceToRings(square, [13, 14]), 5);
    const donut = [...square, [[4, 4], [6, 4], [6, 6], [4, 6]]];
    eq(distanceToRings(donut, [5, 5]), 1);
  });
  const europe = world.scopes.find((s) => s.id === 'europe');
  test('the asked place wins where buffers overlap; else what is under the pointer; else the nearest', () => {
    worldMap.setView(europe);
    const xy = worldMap.project(world.byId.get('DEU').anchor);
    eq(worldMap.distanceTo('DEU', xy), 0);
    ok(worldMap.distanceTo('FRA', xy) > 20, 'the middle of Germany is near France');
    eq(worldMap.resolveClick('DEU', xy, { bufferPx: 8, prefer: 'FRA' }), { id: 'DEU', near: false });
    eq(worldMap.resolveClick('DEU', xy, { bufferPx: 0, prefer: 'DEU' }), { id: 'DEU', near: false });
    eq(worldMap.resolveClick(null, xy, { bufferPx: 0 }), { id: null, near: false });
    // walk from Germany's middle towards France until just outside Germany
    const fr = worldMap.project(world.byId.get('FRA').anchor);
    let p = xy;
    for (let t = 0; t <= 1 && worldMap.distanceTo('DEU', p) < 2; t += 0.001) {
      p = [xy[0] + (fr[0] - xy[0]) * t, xy[1] + (fr[1] - xy[1]) * t];
    }
    const d = worldMap.distanceTo('DEU', p);
    ok(d >= 2 && d < 4, `stopped ${d}px from Germany`);
    eq(worldMap.resolveClick('FRA', p, { bufferPx: 8, prefer: 'DEU' }), { id: 'DEU', near: true });
    eq(worldMap.resolveClick('FRA', p, { bufferPx: 8, prefer: 'ESP' }), { id: 'FRA', near: false });
    eq(worldMap.resolveClick(null, p, { bufferPx: 8, prefer: 'ESP' }).id, 'FRA');  // on French land: nearest is France
  });
});

group('map: points that touch are spread apart (2026-11-27)', () => {
  const far = (pts, gap) => pts.every((p, i) => pts.every((q, j) => i >= j || Math.hypot(p.x - q.x, p.y - q.y) >= gap - 0.1));
  test('points with room stay where they are, with no hairline', () => {
    const out = spreadPoints([{ id: 'a', x: 10, y: 10 }, { id: 'b', x: 30, y: 10 }], 8);
    eq(out.map((p) => [p.x, p.y, p.x0, p.y0]), [[10, 10, 10, 10], [30, 10, 30, 10]]);
    eq(leaderPath(10, 10, 10, 10), '');
  });
  test('two on one spot part, the same way every time; a tight cluster opens out', () => {
    const two = spreadPoints([{ id: 'ITA', x: 50, y: 50 }, { id: 'VAT', x: 50, y: 50 }], 8);
    ok(far(two, 8), 'still touching');
    eq(spreadPoints([{ id: 'ITA', x: 50, y: 50 }, { id: 'VAT', x: 50, y: 50 }], 8), two);
    const cluster = spreadPoints(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, x: 100 + i * 1.5, y: 100 + (i % 2) })), 8);
    ok(far(cluster, 8), 'a cluster still touches');
    ok(cluster.every((p) => Math.hypot(p.x - p.x0, p.y - p.y0) < 20), 'a point went too far');
    eq([leaderPath(0, 0, 2, 0), leaderPath(0, 0, 10, 0).startsWith('M')], ['', true]);   // a hairline only for a real move
  });
});

group('map: dot click areas', () => {
  test('clipping a square to a triangle keeps the overlap', () => {
    const square = [[0, 0], [2, 0], [2, 2], [0, 2]];
    const tri = [[0, 0], [2, 0], [0, 2]];
    const out = clipConvex(square, tri);
    let area = 0;
    for (let i = 0; i < out.length; i++) {
      const [x1, y1] = out[i], [x2, y2] = out[(i + 1) % out.length];
      area += x1 * y2 - x2 * y1;
    }
    eq(Math.abs(area / 2), 2);
  });
  test('two dots close together split the space between them', () => {
    const cells = hitCells([{ x: 100, y: 100 }, { x: 106, y: 100 }], 10, [0, 0, 300, 300]);
    ok(Math.max(...cells[0].map((p) => p[0])) <= 103.001, 'the left cell reaches past the midpoint');
    ok(Math.min(...cells[1].map((p) => p[0])) >= 102.999, 'the right cell reaches past the midpoint');
  });
});

group('map: degrees along the edges', () => {
  const europe = world.scopes.find((s) => s.id === 'europe');
  const size = () => [stage.clientWidth, stage.clientHeight];
  test('a region view has latitudes down the left and longitudes along the bottom, in order', () => {
    worldMap.setView(europe);
    const { lat, lon } = edgeTicks(worldMap, ...size());
    ok(lat.some((t) => t.text === '50°N'), `latitudes: ${lat.map((t) => t.text)}`);
    ok(lon.some((t) => t.text === '0°'), `longitudes: ${lon.map((t) => t.text)}`);
    ok(lat.every((t, i) => i === 0 || t.y < lat[i - 1].y), 'latitudes are not top to bottom by degree');
    ok(lon.every((t, i) => i === 0 || t.x > lon[i - 1].x), 'longitudes are not left to right');
  });
  test('each latitude label sits at the height where the map draws that parallel', () => {
    const { lat } = edgeTicks(worldMap, ...size());
    for (const t of lat) ok(Math.abs(worldMap.project([10, t.value])[1] - t.y) < 0.2, `${t.text} is off its line`);
  });
  test('labels follow a zoom, and onZoom reports it', () => {
    const before = edgeTicks(worldMap, ...size());
    let calls = 0;
    worldMap.onZoom(() => { calls++; });
    worldMap.zoomAround('DEU', 4);
    const after = edgeTicks(worldMap, ...size());
    const fifty = after.lat.find((t) => t.value === 50);
    const onLine = fifty && Math.abs(worldMap.project([10, 50])[1] - fifty.y) < 0.2;
    worldMap.resetZoom();
    ok(calls >= 1, 'onZoom was not called');
    ok(show(before) !== show(after), 'the labels did not change when zoomed');
    ok(onLine, '50°N is not on its line after zooming');
  });
  test('the whole world, zoomed out, keeps labels apart (every 20° or more if needed)', () => {
    worldMap.setView(world.scopes.find((s) => s.id === 'world'));
    const { lat, lon } = edgeTicks(worldMap, ...size());
    ok(lat.length >= 3 && lon.length >= 3, `too few: ${lat.length} / ${lon.length}`);
    lon.forEach((t, i) => ok(i === 0 || t.x - lon[i - 1].x >= 44, `${t.text} crowds the one before`));
  });
});

// ----- settings -----

function fakeStorage(start = {}) {
  const data = { ...start };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
}

group('settings', () => {
  test('defaults: follow Windows; no outlines or lat/long labels; what was saved wins', () => {
    eq(loadSettings(fakeStorage()), { theme: 'system', outlines: false, graticule: true, latLabels: false, lonLabels: false, muted: false, trackingPaused: false });
    eq(loadSettings(fakeStorage({ [SETTINGS_KEY]: '{"outlines":true}' })).outlines, true);
  });
  test('settings are saved and read back', () => {
    const st = fakeStorage();
    const mine = { ...DEFAULT_SETTINGS, theme: 'dark', outlines: true, lonLabels: true };
    ok(saveSettings(mine, st));
    eq(loadSettings(st), mine);
  });
  test('Warm is a theme of its own, kept like the others', () => {
    const st = fakeStorage();
    ok(saveSettings({ ...DEFAULT_SETTINGS, theme: 'warm' }, st));
    eq(loadSettings(st).theme, 'warm');
  });
  test('damaged, unknown or blocked storage falls back to the defaults', () => {
    eq(loadSettings(fakeStorage({ [SETTINGS_KEY]: '{not json' })), DEFAULT_SETTINGS);
    eq(cleanSettings({ theme: 'purple', outlines: 'no', graticule: false }), { ...DEFAULT_SETTINGS, graticule: false });
    const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    eq(loadSettings(blocked), DEFAULT_SETTINGS);
    eq(saveSettings(DEFAULT_SETTINGS, blocked), false);
  });
  test('applied as attributes: data-theme, and data-…="off" for each hidden element', () => {
    const el = document.createElement('div');
    const allOn = { ...DEFAULT_SETTINGS, outlines: true, latLabels: true, lonLabels: true };
    applySettings({ ...allOn, theme: 'light', graticule: false, latLabels: false }, el);
    eq(el.getAttribute('data-theme'), 'light');
    eq([el.getAttribute('data-graticule'), el.getAttribute('data-lat-labels')], ['off', 'off']);
    eq([el.hasAttribute('data-outlines'), el.hasAttribute('data-lon-labels')], [false, false]);
    applySettings(allOn, el);
    eq(TOGGLES.filter((t) => el.hasAttribute(t.attr)), []);
    applySettings({ ...DEFAULT_SETTINGS, muted: true }, el);
    eq(el.getAttribute('data-colours'), 'muted');   // a toggle that's off by default sets its value when on
    applySettings({ ...DEFAULT_SETTINGS, trackingPaused: true }, el);
    eq(el.getAttribute('data-tracking'), 'paused');
  });
});

// The game page in a frame: the menu's settings change the page, and come back after a reload.
group('settings: the page, and the game following it', () => {
  const saved = localStorage.getItem(SETTINGS_KEY), savedPanels = localStorage.getItem('atlas-cognita.panels');
  let game, page;   // the game and the settings page, each in its own frame
  const G = (sel) => game.contentDocument.querySelector(sel);
  const P = (sel) => page.contentDocument.querySelector(sel);
  const root = () => game.contentDocument.documentElement;
  const css = (sel, prop) => game.contentWindow.getComputedStyle(G(sel)).getPropertyValue(prop);
  const switches = () => [...page.contentDocument.querySelectorAll('[data-toggle]')]
    .map((row) => [row.dataset.toggle, row.querySelector('.tick').getAttribute('aria-checked')]);
  async function open(src, ready) {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1024px;height:700px';
    frame.src = src;
    document.body.appendChild(frame);
    for (let i = 0; i < 200 && !ready(frame); i++) await wait(50);
    ok(ready(frame), `${src} did not start`);
    return frame;
  }
  const openGame = async () => { game?.remove(); game = await open('../index.html?set=world', (f) => f.contentWindow?.geo && f.contentDocument.querySelector('#ticks .lat text')); };
  const openPage = async () => { page?.remove(); page = await open('../settings.html', (f) => f.contentDocument?.querySelector('.tick[aria-checked]')); };
  // The game hears of a change from the browser, a moment later.
  async function until(fn, what) { for (let i = 0; i < 60 && !fn(); i++) await wait(25); ok(fn(), what); }
  function restore() {
    game?.remove(); page?.remove();
    for (const [k, v] of [[SETTINGS_KEY, saved], ['atlas-cognita.panels', savedPanels]]) {
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    }
  }

  test('each switch is applied and saved, and an open game follows', async () => {
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem('atlas-cognita.panels');
    await openPage();
    const start = switches();
    for (const id of ['outlines', 'latLabels', 'lonLabels']) P(`[data-toggle="${id}"]`).click();   // on, to see them go
    await openGame();
    eq(start, [['muted', 'false'], ['outlines', 'false'], ['graticule', 'true'], ['latLabels', 'false'], ['lonLabels', 'false'], ['panels', 'true'], ['trackingPaused', 'false']]);
    eq(root().getAttribute('data-theme'), 'system');
    const sea = css('.sphere', 'fill');
    ok(css('.place.askable', 'stroke') !== sea, 'outlines should differ from the sea');
    ok(css('.graticule', 'stroke') !== 'rgba(0, 0, 0, 0)', 'lat/long lines should show');

    P('[data-toggle="outlines"]').click();   // the row takes the click...
    await until(() => css('.place.askable', 'stroke') === sea, 'the outlines did not go');   // gaps in the sea's colour, not borders
    P('[data-toggle="graticule"] .tick').click();   // ...and so does its [x], once
    await until(() => css('.graticule', 'stroke') === 'rgba(0, 0, 0, 0)', 'the lat/long lines did not go');
    P('[data-toggle="latLabels"]').click();
    await until(() => css('#ticks .lat', 'display') === 'none', 'the latitudes did not go');
    eq(css('#ticks .lon', 'display'), 'inline');
    P('[data-toggle="lonLabels"]').click();
    await until(() => css('#ticks .lon', 'display') === 'none', 'the longitudes did not go');
    const green = () => game.contentWindow.getComputedStyle(root()).getPropertyValue('--answer-1');
    const vivid = green();
    P('[data-toggle="muted"]').click();
    await until(() => root().getAttribute('data-colours') === 'muted' && green() !== vivid, 'the green did not change');
    P('[data-toggle="panels"]').click();
    eq([localStorage.getItem('atlas-cognita.panels'), switches().find(([id]) => id === 'panels')[1]], ['off', 'false']);

    for (const [theme, paper] of [['dark', 'rgb(51, 51, 51)'], ['warm', 'rgb(249, 239, 219)'], ['light', 'rgb(246, 246, 246)']]) {
      P(`[data-theme-pick="${theme}"]`).click();
      eq([page.contentDocument.documentElement.getAttribute('data-theme'), P(`[data-theme-pick="${theme}"]`).getAttribute('aria-pressed')], [theme, 'true']);
      await until(() => css('body', 'background-color') === paper, `${theme}: the paper is ${css('body', 'background-color')}`);
      if (theme === 'warm') eq(css('#map .place.askable', 'fill'), 'rgb(242, 221, 185)');   // ochre land
    }
  });
  test('Pause tracking: the menu and the round say "not saved", and nothing is written until it is off', async () => {
    const lines = [];
    const geo = game.contentWindow.geo;
    const real = geo.store.save.bind(geo.store);
    geo.store.save = (line) => { lines.push(line); return real(line); };
    eq(G('#menu-unsaved').hidden, true);
    P('[data-toggle="trackingPaused"]').click();
    await until(() => !G('#menu-unsaved').hidden, 'the menu does not say it');
    ok(G('#menu-unsaved').textContent.includes('paused'), G('#menu-unsaved').textContent);
    eq(JSON.parse(localStorage.getItem(SETTINGS_KEY)).trackingPaused, true);
    geo.startRound('europe', null, 'easy', 'locate', 'location');
    await wait(60);
    ok(G('#mode-tag').textContent.endsWith(' · not saved'), G('#mode-tag').textContent);
    G('#idk').click();
    eq(lines.length, 0);
    geo.showMenu();
    P('[data-toggle="trackingPaused"]').click();
    await until(() => G('#menu-unsaved').hidden, 'the menu still says it');
    geo.startRound('europe', null, 'easy', 'locate', 'location');
    await wait(60);
    ok(!G('#mode-tag').textContent.includes('not saved'), G('#mode-tag').textContent);
    G('#idk').click();
    eq(lines.map((l) => [l.type, l.clicked]), [['answer', null]]);
    geo.showMenu();
  });
  test('the end screen: Remove from history writes one line, Put back another; nothing to remove when nothing was saved', async () => {
    const geo = game.contentWindow.geo;
    const lines = [];
    geo.store.save = (line) => { lines.push(line); };
    const play = () => {
      geo.startRound('europe', geo.set.places.filter((p) => p.id === 'FRA'), 'normal', 'name', 'location');
      G('#answer').value = 'France';
      G('#answer').dispatchEvent(new (game.contentWindow.KeyboardEvent)('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      eq(game.contentDocument.body.dataset.screen, 'end');
    };
    play();
    const b = G('#end-remove'), first = b.textContent;
    b.click();
    ok(b.textContent !== first, 'the button does not say it can be put back');
    b.click();
    eq(b.textContent, first);
    eq(lines.map((l) => [l.type, l.value, l.round === lines[0].round]), [['answer', undefined, true], ['remove', true, true], ['remove', false, true]]);
    // Exit without saving: always there while paused; with nothing saved it writes nothing.
    lines.length = 0;
    geo.startRound('europe', null, 'easy', 'locate', 'location');
    const out = G('#quit-unsaved');
    G('#pause').click();
    eq([G('#quit').hidden, out.hidden], [false, false]);
    out.click();
    eq([game.contentDocument.body.dataset.screen, lines.length], ['menu', 0]);
    geo.startRound('europe', null, 'easy', 'locate', 'location');
    G('#idk').click();
    eq(out.hidden, true);
    G('#pause').click();
    eq(out.hidden, false);
    out.click();
    eq([game.contentDocument.body.dataset.screen, lines.map((l) => [l.type, l.value])], ['menu', [['answer', undefined], ['remove', true]]]);
    geo.showMenu();
    P('[data-toggle="trackingPaused"]').click();
    await until(() => !G('#menu-unsaved').hidden, 'the game did not hear of it');
    play();
    eq(b.hidden, true);
    lines.length = 0;
    geo.startRound('europe', null, 'easy', 'locate', 'location');   // not saved at all: offered too
    G('#idk').click();
    G('#pause').click();
    eq(out.hidden, false);
    out.click();
    eq([game.contentDocument.body.dataset.screen, lines.length], ['menu', 0]);
    geo.showMenu();
    P('[data-toggle="trackingPaused"]').click();
    await until(() => G('#menu-unsaved').hidden, 'the game did not hear of it');
  });
  test('the settings are remembered after a reload; Reset puts the defaults back', async () => {
    try {
      await openPage();
      eq(switches().map(([, on]) => on), ['true', 'false', 'false', 'false', 'false', 'false', 'false']);
      ok(P('[data-theme-pick="light"]').classList.contains('pressed'), 'the Light button is not shown as picked');
      P('#reset').click();
      eq([cleanSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY))), localStorage.getItem('atlas-cognita.panels')], [DEFAULT_SETTINGS, 'on']);
      eq(switches().map(([, on]) => on), ['false', 'false', 'true', 'false', 'false', 'true', 'false']);
    } finally {
      restore();
    }
  });
});

// The small picture of a round (src/example.js).
group('the example', () => {
  let world, us;
  const wanted = { europe: 'FRA', africa: 'EGY', world: 'BRA' };
  test('partway: about halfway in, on the place wanted, with every kind of answer behind it; the same each time', async () => {
    world = await loadSet('world'); us = await loadSet('us');
    const play = (set, scope, layer, qtype, mode) => {
      const choice = { layer, qtype, mode };
      const c = roundChoice(choice);
      const r = newRound({ id: 'r', scope, targets: quizOf(layer).targets(set, scope), question: questionFor(c.layer, c.qtype), now: 5000, mode: c.mode });
      const ask = partway(r, 5000);
      return { r, ask };
    };
    for (const [scope, id] of Object.entries(wanted)) {
      const { r, ask } = play(world, scope, 'location', 'locate', 'easy');
      eq([ask.id, current(r).id, r.phase, r.attempt], [id, id, 'asking', 1]);
      ok(r.index / r.queue.length > 0.4 && r.index / r.queue.length < 0.5, `${r.index} of ${r.queue.length}`);
      const kinds = new Set(r.finished.map((t) => outcome(r, t)));
      ok(['miss', 1, 2, 3].every((k) => [...kinds].some((x) => String(x) === String(k))), `${scope}: ${[...kinds]}`);
      eq(outcome(r, r.finished.at(-1)), 1);
      eq(play(world, scope, 'location', 'locate', 'easy').r.queue.map((t) => t.id), r.queue.map((t) => t.id));
    }
    // World typing zooms in: the answer still shown is a neighbour.
    const typed = play(world, 'world', 'location', 'name', 'normal').r;
    eq([String(typed.finished.at(-1)), current(typed).id], ['ARG', 'BRA']);
    // Every quiz, region and mode gets to a question being asked.
    for (const set of [world, us]) for (const layer of LAYERS.filter((l) => quizOf(l).has(set))) for (const sc of set.scopes) {
      for (const qtype of ['locate', 'name']) for (const mode of MODE_NAMES) {
        const { r, ask } = play(set, sc.id, layer, qtype, mode);
        ok(current(r) === ask && r.phase === 'asking' && r.step === 'answer', `${set.id} ${layer} ${sc.id} ${qtype} ${mode}: ${r.phase}`);
      }
    }
  });
  test('?example: draws a round without a menu, focus, clock or a word to the log', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1120px;height:640px';
    frame.src = '../index.html?example&set=world';
    document.body.appendChild(frame);
    try {
      for (let i = 0; i < 200 && !frame.contentWindow?.geo?.example; i++) await wait(50);
      const W = frame.contentWindow, $f = (s) => frame.contentDocument.querySelector(s);
      ok(W.geo?.example, 'the picture did not start');
      const calls = [];
      const real = W.fetch.bind(W);
      W.fetch = (url, o) => { calls.push(String(url)); return real(url, o); };
      W.geo.example({ scope: 'europe', layer: 'location', qtype: 'name', mode: 'normal' });
      eq([$f('#side'), $f('#answer').value, $f('#ex-pointer').hidden, frame.contentDocument.activeElement === $f('#answer')], [null, '', true, false]);
      ok($f('#map .place[data-id="FRA"]').classList.contains('asked'), 'France is not the one asked');
      const clock = $f('#timer').textContent;
      W.geo.example({ scope: 'europe', layer: 'location', qtype: 'locate', mode: 'normal' });
      eq([$f('#cursor-target').textContent, $f('#ex-pointer').hidden, $f('#cursor-box').hidden], ['France', false, false]);
      await wait(1100);
      eq([$f('#timer').textContent, calls.filter((u) => u.includes('/api/'))], [clock, []]);
    } finally { frame.remove(); }
  });
});

// The menu (src/menu.js) on the game page, in a frame.
group('the menu', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const W = () => frame.contentWindow;
  async function openGame() {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = '../index.html?set=world';
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !W()?.geo; i++) await wait(50);
    ok(W().geo, 'the game did not start');
    W().localStorage.removeItem('atlas-cognita.where');
  }
  const key = (type, o) => doc().dispatchEvent(new (W().KeyboardEvent)(type, { bubbles: true, cancelable: true, ...o }));
  const tapShift = () => { key('keydown', { key: 'Shift' }); key('keyup', { key: 'Shift' }); };

  test('opens on Play, with What, Where and How, and a preview beside it', async () => {
    await openGame();
    eq([doc().body.dataset.screen, $f('#menu').hidden, $f('#menu-preview').hidden, doc().activeElement.id],
       ['menu', false, false, 'menu-play']);
    ok($f('#menu-what .dd-trigger'), 'no What dropdown');
    eq([...doc().querySelectorAll('#menu-where > .node button')].map((b) => b.dataset.where).slice(0, 3),
       ['world:world', 'world:africa', 'world:asia']);
    ok($f('#ex-key li') && $f('#ex-facts dd').textContent, 'nothing under the example');
    for (let i = 0; i < 200 && !$f('#ex-shot iframe.on'); i++) await wait(50);
    ok($f('#ex-shot iframe.on'), 'no example');
    eq(doc().activeElement.id, 'menu-play');   // it took no focus
    eq(W().getComputedStyle($f('#map')).visibility, 'hidden');   // the round's map waits behind
  });
  test('North America opens to the United States; picking it is only a choice', async () => {
    $f('[data-where="world:north-america"]').click();
    ok($f('[data-where="us:all"]'), 'the United States is not under North America');
    for (let i = 0; i < 60 && $f('[data-where="us:all"]').disabled; i++) await wait(50);   // US loads behind
    $f('[data-where="us:all"]').click();
    eq([W().geo.menu.where, W().geo.set.id, W().location.search], [{ set: 'us', scope: 'all' }, 'world', '?set=world']);
    eq($f('#menu-what .dd-name').textContent, 'States');
    $f('[data-where="world:europe"]').click();
  });
  test('keyboard: Tab between sections, a tap of Shift steps, Tab picks it', async () => {
    $f('[data-where="world:europe"]').focus();
    tapShift();
    eq(doc().activeElement.dataset.where, 'world:north-america');
    eq(W().geo.menu.where.scope, 'europe');   // not picked yet
    key('keydown', { key: 'Tab' });
    eq(W().geo.menu.where.scope, 'north-america');
    ok($f('#menu-qtype').contains(doc().activeElement), 'Tab did not move on to the next section');
    key('keydown', { key: 'Tab', shiftKey: true });
    eq(doc().activeElement.dataset.where, 'world:north-america');
    $f('[data-where="world:europe"]').click();
  });
  test('Play starts the round in the picked region with the picked rules', async () => {
    $f('[data-what="location"]').click();
    $f('#menu-qtype [data-qtype="locate"]').click();
    $f('#menu-mode [data-mode="normal"]').click();
    $f('#menu-play').click();
    await wait(60);
    const r = W().geo.round;
    eq([doc().body.dataset.screen, r.scope, r.mode, r.question.id, $f('#menu').hidden], ['game', 'europe', 'normal', 'locate', true]);
    eq(W().getComputedStyle($f('#map')).visibility, 'visible');
    frame.remove();
  });
});

// A round on the real game page, in a frame. Clicks go through real hit
// testing: find what is at a point, and click that.
group('a round on the game page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const geo = () => frame.contentWindow.geo;
  const css = (sel, prop) => frame.contentWindow.getComputedStyle($f(sel)).getPropertyValue(prop);
  async function openGame() {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = '../index.html';
    localStorage.removeItem('atlas-cognita.question');  // click rounds, whatever was picked last
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !frame.contentWindow?.geo; i++) await wait(50);
    ok(geo(), 'the game did not start');
  }
  // Click the map at a point given in the map's own pixels.
  function clickAt([x, y]) {
    const r = $f('#map').getBoundingClientRect();
    const cx = r.left + x, cy = r.top + y;
    const el = doc().elementFromPoint(cx, cy);
    el.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: cx, clientY: cy }));
  }
  const at = (id) => geo().map.project(world.byId.get(id).anchor);
  const order = () => geo().round.queue.map((p) => p.id);

  test('hard mode: no borders during the round; a click just outside the asked place counts', async () => {
    await openGame();
    const targets = ['DEU', 'FRA', 'ESP'].map((id) => world.byId.get(id));
    geo().startRound('europe', targets, 'hard');
    await wait(50);
    eq(doc().documentElement.dataset.map, 'plain');
    eq(css('.place.askable', 'stroke'), css('.place.askable', 'fill'));
    const [first, second] = order();
    // a point just outside the first place, towards the second
    const a = at(first), b = at(second);
    let p = a;
    for (let t = 0; t <= 1 && geo().map.distanceTo(first, p) < 3; t += 0.001) {  // past its 1px edge
      p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    clickAt(p);
    eq(geo().round.results[first], 1);
    eq(geo().round.history[0].event.near, true);
    eq(geo().map.zoomable, true);   // every mode and region can zoom (Tyler, 2026-11-26)
  });
  test('undo and pause from their buttons', async () => {
    const [, second, third] = order();
    clickAt(at(third));                      // wrong, for the second
    eq(geo().round.attempt, 2);
    $f('#undo').click();
    eq([geo().round.attempt, geo().round.wrongFor], [1, {}]);
    $f('#pause').click();
    ok(doc().body.hasAttribute('data-paused'), 'not paused');
    ok(css('#map', 'filter').includes('blur'), 'the map is not blurred');
    eq([$f('#paused').hidden, $f('#undo').disabled, $f('#idk').disabled], [false, true, true]);
    // Paused, Exit takes Undo and Skip's place; not paused, there is no Exit.
    eq([$f('#quit').hidden, $f('#undo').hidden, $f('#idk').hidden, $f('#quit .word').textContent], [false, true, true, 'Exit']);
    clickAt(at(second));                     // ignored while paused
    eq(geo().round.results[second], undefined);
    $f('#pause').click();
    eq([$f('#quit').hidden, $f('#undo').hidden, $f('#idk').hidden], [true, false, false]);
    clickAt(at(second));
    eq(geo().round.results[second], 1);
  });
  test('"I don\'t know" shows the answer and names its region', async () => {
    const [, , third] = order();
    $f('#idk').click();
    eq(geo().round.phase, 'revealed');
    ok($f('#feedback').textContent.includes(world.byId.get(third).subregion), $f('#feedback').textContent);
    clickAt(at(third));                      // go on: the round is done
  });
  test('end screen: a column on the left, the bar still showing, borders back', async () => {
    await wait(50);
    eq([$f('#end').hidden, $f('#bar').hidden, $f('#keys').hidden], [false, false, true]);
    ok($f('#end').getBoundingClientRect().right <= $f('#mapwrap').getBoundingClientRect().left + 1, 'the end column is not on the left');
    eq(doc().documentElement.dataset.map, undefined);
  });
  test("a click on a territory is a wrong click, as that territory (French Guiana isn't France)", async () => {
    geo().startRound('south-america', ['BRA', 'SUR'].map((id) => world.byId.get(id)), 'easy');
    await wait(50);
    clickAt(at('territory:french-guiana'));
    eq([geo().round.attempt, geo().round.history[0].event.clicked], [2, 'territory:french-guiana']);
  });
  test('island panels: North America has one, Oceania three, other regions none', async () => {
    const count = async (scope) => { geo().startRound(scope, null, 'easy'); await wait(80); return doc().querySelectorAll('.island-panel').length; };
    eq([await count('north-america'), await count('oceania'), await count('europe')], [1, 3, 0]);
    eq($f('#panels-toggle').hidden, true);   // no panels, no button
  });
  test('a click on an island in a panel answers it (logged via panel), and its colour shows in both maps', async () => {
    geo().startRound('oceania', ['TON', 'WSM'].map((id) => world.byId.get(id)), 'easy');
    await wait(80);
    const [first] = order();
    const p = geo().panels.panels.find((q) => q.map.project(world.byId.get(first).anchor)?.[0] < q.map.size[0]);
    const r = p.el.querySelector('.panel-map').getBoundingClientRect();
    const [x, y] = p.map.project(world.byId.get(first).anchor);
    const el = doc().elementFromPoint(r.left + x, r.top + y);
    el.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: r.left + x, clientY: r.top + y }));
    eq([geo().round.results[first], geo().round.history[0].event.via], [1, 'panel']);
    ok($f(`#map path.place[data-id="${first}"]`).classList.contains('tint-1'), 'not coloured on the main map');
    ok(p.el.querySelector(`.panel-map path.place[data-id="${first}"]`).classList.contains('tint-1'), 'not coloured in the panel');
  });
  test('I hides and shows the panels', async () => {
    const press = () => doc().dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'i', ctrlKey: true }));
    press();
    eq(doc().querySelectorAll('.island-panel').length, 0);
    press();
    eq(doc().querySelectorAll('.island-panel').length, 3);
  });
  test('a place clicked by mistake for another is tinted like a second try at the end, and reviewed', async () => {
    const targets = ['DEU', 'FRA'].map((id) => world.byId.get(id));
    geo().startRound('europe', targets, 'easy');
    await wait(50);
    const [first, second] = order();
    clickAt(at(second));                     // mixed up
    clickAt(at(first));
    clickAt(at(second));                     // then right first try
    await wait(50);
    ok($f(`path.place[data-id="${second}"]`).classList.contains('tint-2'), 'not tinted as a second try');
    ok($f('#misses').textContent.includes(world.byId.get(second).name), 'not in the review list');
    frame.remove();
  });
  test('big lakes are water: drawn over the land, and a click on one is no answer', async () => {
    await openGame();
    geo().startRound('africa', ['UGA', 'KEN'].map((id) => world.byId.get(id)), 'easy');
    await wait(50);
    eq(doc().querySelectorAll('#map path.lake').length, 21);
    const r = $f('#map').getBoundingClientRect();
    const [x, y] = geo().map.project([33, -1]);   // the middle of Lake Victoria
    const el = doc().elementFromPoint(r.left + x, r.top + y);
    ok(el.classList.contains('lake'), `${el.getAttribute('class')} under Lake Victoria`);
    eq(frame.contentWindow.getComputedStyle(el).fill, css('.sphere', 'fill'));
    const attempt = geo().round.attempt;
    clickAt([x, y]);
    eq([geo().round.index, geo().round.attempt, Object.keys(geo().round.results).length], [0, attempt, 0]);
    frame.remove();
  });
});

group('look', () => {
  for (const file of ['app.css', 'stats.css', 'menu.css', 'home.css', 'settings-page.css']) {
    test(`${file} uses named values only: no raw colours`, async () => {
      const text = (await (await fetch('../src/' + file)).text()).replace(/\/\*[\s\S]*?\*\//g, '');
      const raw = text.match(/#[0-9a-f]{3,8}\b(?=[^{}]*;)|\b(rgba?|hsla?|oklch|oklab|lab|lch|color)\(/gi) || [];
      eq(raw, []);
    });
  }
  test('the stats page script sets no colours of its own', async () => {
    const text = await (await fetch('../src/stats-page.js')).text();
    eq(text.match(/#[0-9a-f]{6}\b|\b(rgba?|hsla?|oklch|oklab)\(/gi) || [], []);
  });
});

// ----- reading the click log (src/history.js) -----

let lineSeq = 0;
// One log line with every shared field filled in. `day` sets the date of ts
// (tz is 0 here, so it is also the local day); anything else in `o` wins.
function logLine(o = {}) {
  const { day, ...rest } = o;
  lineSeq += 1;
  const mm = String(Math.floor(lineSeq / 60) % 60).padStart(2, '0');
  const ss = String(lineSeq % 60).padStart(2, '0');
  return {
    v: 2, type: 'answer', seq: lineSeq, ts: `${day ?? '2026-11-18'}T15:${mm}:${ss}Z`, tz: 0,
    session: 's-a', round: 'r-1', set: 'world', layer: 'location', qtype: 'locate', scope: 'europe',
    mode: 'easy', target: 'FRA', clicked: 'FRA', correct: true, attempt: 1, ms: 1000,
    first_today: true, left: 1, ...rest,
  };
}
const v1Line = (o = {}) => logLine({ v: 1, seq: undefined, tz: undefined, mode: 'normal', ...o });
const wrongLine = (o = {}) => logLine({ clicked: 'ZZZ', correct: false, ...o });
const asksOf = (lines, opts) => readLog(lines, opts).asks;
const askFor = (asks, target) => asks.find((a) => a.target === target);

group('history: reading the log', () => {
  test('a repeated v2 line (same session and seq) counts once, and so does an identical v1 line', () => {
    const a = logLine({ seq: 1 });
    const r2 = readLog([a, { ...a }]);
    eq(r2.asks.length, 1);
    eq(r2.asks[0].clicks.length, 1);
    eq(r2.counts.repeats, 1);
    const b = v1Line();
    const r1 = readLog([b, { ...b }]);
    eq(r1.asks[0].clicks.length, 1);
    eq(r1.counts.repeats, 1);
  });
  test('a line with no type is an answer; unknown types and lines with no ts are skipped and counted', () => {
    const r = readLog([logLine({ type: undefined, target: 'AAA' }), logLine({ type: 'fancy', target: 'BBB' }),
                       logLine({ ts: undefined, target: 'CCC' })]);
    eq(r.asks.map((a) => a.target), ['AAA']);
    eq(r.counts.skipped, 2);
  });
  test('v1 modes: normal or missing is easy, hard is normal; v2 hard stays hard', () => {
    const asks = asksOf([v1Line({ target: 'AAA', mode: 'normal' }), v1Line({ target: 'BBB', mode: undefined }),
                         v1Line({ target: 'CCC', mode: 'hard' }), logLine({ target: 'DDD', mode: 'hard' })]);
    eq(['AAA', 'BBB', 'CCC', 'DDD'].map((t) => askFor(asks, t).mode), ['easy', 'easy', 'normal', 'hard']);
  });
  test('an undo drops the answer with that seq in the same session, not in another session', () => {
    const wrong = wrongLine({ target: 'FRA' });
    const other = logLine({ session: 's-b', seq: wrong.seq, target: 'DEU' });
    const undo = logLine({ type: 'undo', of_seq: wrong.seq });
    const r = readLog([wrong, other, undo]);
    eq(r.asks.map((a) => a.target), ['DEU']);
    eq(r.counts.undone, 1);
  });
  test('after an undo, the redone answer decides the result', () => {
    const wrong = wrongLine({ target: 'FRA' });
    const undo = logLine({ type: 'undo', of_seq: wrong.seq });
    const redo = logLine({ target: 'FRA' });
    const a = askFor(asksOf([wrong, undo, redo]), 'FRA');
    eq(a.clicks.length, 1);
    eq(a.result, 1);
    ok(a.firstTry);
  });
  test('a removed round is left out whole, its undos too; put back, it counts again; other rounds and sessions stay', () => {
    const lines = [wrongLine({ target: 'FRA', round: 'r-1' }), logLine({ target: 'DEU', round: 'r-1' }), logLine({ target: 'ITA', round: 'r-2' }),
                   logLine({ target: 'ESP', round: 'r-1', session: 's-b' }), logLine({ type: 'remove', value: true, round: 'r-1', target: undefined })];
    const r = readLog(lines);
    eq([r.asks.map((a) => a.target).sort(), r.rounds.length, r.counts.removed, r.counts.skipped], [['ESP', 'ITA'], 2, 2, 0]);
    const back = readLog([...lines, logLine({ type: 'remove', value: false, round: 'r-1', target: undefined })]);
    eq([back.asks.length, back.rounds.length], [4, 3]);
  });
  test('v1 guess marks: the latest wins, and a right answer marked a guess is a failure', () => {
    const ans = v1Line({ target: 'FRA' });
    const mark = (value, ts) => v1Line({ type: 'mark', mark: 'guess', value, target: 'FRA', ts });
    const guessed = askFor(asksOf([ans, mark(true, '2026-11-18T16:00:00Z')]), 'FRA');
    eq(guessed.result, 'guess');
    eq(guessed.firstTry, false);
    eq(guessed.outcome, 'failed');
    const cleared = askFor(asksOf([ans, mark(true, '2026-11-18T16:00:00Z'), mark(false, '2026-11-18T16:01:00Z')]), 'FRA');
    eq(cleared.result, 1);
    ok(cleared.firstTry);
  });
  test('results: right on try 1, 2, 3; I do not know; miss; and left mid-question', () => {
    const lines = [
      wrongLine({ target: 'T3', attempt: 1 }), wrongLine({ target: 'T3', attempt: 2 }), logLine({ target: 'T3', attempt: 3 }),
      logLine({ target: 'T1' }),
      wrongLine({ target: 'T2', attempt: 1 }), logLine({ target: 'T2', attempt: 2 }),
      logLine({ target: 'TI', clicked: null, correct: false }),
      wrongLine({ target: 'TM', attempt: 1 }), wrongLine({ target: 'TM', attempt: 2 }), wrongLine({ target: 'TM', attempt: 3 }),
      wrongLine({ target: 'TL', attempt: 2 }),
    ];
    const asks = asksOf(lines);
    eq(['T1', 'T2', 'T3', 'TI', 'TM', 'TL'].map((t) => askFor(asks, t).result), [1, 2, 3, 'idk', 'miss', 'left']);
  });
  test('normal and hard have two tries: a wrong second click is a miss, a wrong first click is left', () => {
    const asks = asksOf([wrongLine({ target: 'N2', mode: 'normal', attempt: 2 }), wrongLine({ target: 'N1', mode: 'hard', attempt: 1 })]);
    eq(['N2', 'N1'].map((t) => askFor(asks, t).result), ['miss', 'left']);
  });
  test('a first-try place wrongly clicked for another place in the round is a mix-up, not a first try', () => {
    const asks = asksOf([wrongLine({ target: 'AAA', clicked: 'BBB', attempt: 1 }), logLine({ target: 'AAA', attempt: 2 }),
                         logLine({ target: 'BBB' })]);
    const b = askFor(asks, 'BBB');
    eq(b.mixedWith, ['AAA']);
    eq(b.firstTry, false);
    eq(b.outcome, 'later');
    eq(askFor(asks, 'AAA').mixedWith, []);
  });
  test('a wrong click on a place not asked in that round changes nothing', () => {
    const asks = asksOf([wrongLine({ target: 'AAA', clicked: 'BBB', attempt: 1 }), logLine({ target: 'AAA', attempt: 2 }),
                         logLine({ target: 'CCC' })]);
    eq(askFor(asks, 'CCC').mixedWith, []);
    ok(askFor(asks, 'CCC').firstTry);
  });
  test('the local day and hour come from ts and tz', () => {
    const t = Date.parse('2026-11-19T03:00:00Z');
    eq(localParts(t, -300), { day: '2026-11-18', hour: 22 });
    eq(localParts(t, 60), { day: '2026-11-19', hour: 4 });
    eq(localParts(Date.parse('2026-11-19T03:30:00Z'), 0, 4), { day: '2026-11-18', hour: 3 });
    eq(dayNumber('1970-01-02'), 1);
  });
  test('the ask takes its day and hour from the line, and dayStartHour moves the day', () => {
    const a = asksOf([logLine({ ts: '2026-11-19T03:00:00Z', tz: -300 })])[0];
    eq([a.day, a.hour], ['2026-11-18', 22]);
    const b = asksOf([logLine({ ts: '2026-11-19T03:30:00Z', tz: 0 })], { dayStartHour: 4 })[0];
    eq(b.day, '2026-11-18');
  });
  test('first of the day: the same place asked twice in a day only counts the first; the next day counts again', () => {
    const asks = asksOf([logLine({ round: 'r-1', day: '2026-11-18' }), logLine({ round: 'r-2', day: '2026-11-18' }),
                         logLine({ round: 'r-3', day: '2026-11-19' })]);
    eq(asks.map((a) => a.firstOfDay), [true, false, true]);
  });
  test('replay: a round with tz and replay:true is a replay; with tz and no replay it is not', () => {
    const rounds = readLog([logLine({ round: 'r-1', replay: true }), logLine({ round: 'r-2' })]).rounds;
    eq(rounds.map((r) => [r.id, r.replay]), [['r-1', true], ['r-2', false]]);
  });
  test('replay, old rounds: smaller than the whole scope is a replay, equal is not', () => {
    const lines = [v1Line({ round: 'r-1', left: 5 }), v1Line({ round: 'r-2', left: 10 })];
    const rounds = readLog(lines, { scopeSizes: { europe: 10 } }).rounds;
    eq(rounds.map((r) => [r.id, r.replay]), [['r-1', true], ['r-2', false]]);
    ok(readLog(lines).rounds.every((r) => r.replay === false), 'without scopeSizes nothing is guessed');
  });
  test('a round: size is the largest left; finished once an ask with left 1 is resolved', () => {
    const done = readLog([logLine({ target: 'A', left: 3 }), logLine({ target: 'B', left: 2 }), logLine({ target: 'C', left: 1 })]).rounds[0];
    eq(done.size, 3);
    ok(done.finished);
    const early = readLog([logLine({ target: 'A', left: 3 }), logLine({ target: 'B', left: 2 })]).rounds[0];
    eq(early.finished, false);
    const stuck = readLog([logLine({ target: 'A', left: 2 }), wrongLine({ target: 'B', left: 1, attempt: 1 })]).rounds[0];
    eq(stuck.finished, false);
  });
  test('playing time is the largest round_ms on any line, undo lines too', () => {
    const a = logLine({ target: 'A', round_ms: 5000 });
    const b = logLine({ target: 'B', round_ms: 9000 });
    const undo = logLine({ type: 'undo', of_seq: b.seq, round_ms: 12000 });
    eq(readLog([a, b, undo]).rounds[0].playMs, 12000);
  });
  test('without round_ms, playing time adds the clicks, each capped at 60 seconds', () => {
    const r = readLog([logLine({ target: 'A', ms: 1000 }), logLine({ target: 'B', ms: 70000 })]).rounds[0];
    eq(r.playMs, 61000);
  });
});

// ----- the numbers (src/stats.js) -----

const FAKE_SET = {
  id: 'world',
  scopes: [{ id: 'world', name: 'World', regions: null }, { id: 'europe', name: 'Europe', regions: ['europe'] }],
  places: [
    { id: 'FRA', name: 'France', region: 'europe', askable: true },
    { id: 'DEU', name: 'Germany', region: 'europe', askable: true },
    { id: 'EGY', name: 'Egypt', region: 'africa', askable: true },
    { id: 'territory:x', name: 'Somewhere', region: 'europe', askable: false },
  ],
};

group('stats: summary and over time', () => {
  const dayLines = (days) => days.map((day, i) => logLine({ day, round: 'r-' + day, target: 'T' + i }));
  test('streaks: a streak still counts when today is not played yet', () => {
    const h = readLog(dayLines(['2026-11-10', '2026-11-11', '2026-11-12', '2026-11-15']));
    const s = statsSummary(h.asks, h.rounds, '2026-11-16');
    eq(s.streak, { current: 1, longest: 3 });
    eq(s.daysPlayed, 4);
    eq(s.firstDay, '2026-11-10');
    eq(s.today.asks, 0);
  });
  test('summary: today counts only today; the total counts everything', () => {
    const lines = [...dayLines(['2026-11-14']), logLine({ day: '2026-11-15', round: 'r-a', target: 'A' }),
                   wrongLine({ day: '2026-11-15', round: 'r-a', target: 'B', attempt: 1 })];
    const h = readLog(lines);
    const s = statsSummary(h.asks, h.rounds, '2026-11-15');
    eq([s.today.asks, s.today.first, s.today.rounds], [2, 1, 1]);
    eq([s.total.asks, s.total.first, s.total.rounds], [3, 2, 2]);
    eq(s.streak, { current: 2, longest: 2 });
  });
  test('byDay fills empty days with zeros and splits asks into first, later and failed', () => {
    const lines = [logLine({ day: '2026-11-10', target: 'A' }),
                   wrongLine({ day: '2026-11-10', target: 'B', attempt: 1 }), logLine({ day: '2026-11-10', target: 'B', attempt: 2 }),
                   logLine({ day: '2026-11-10', target: 'C', clicked: null, correct: false }),
                   logLine({ day: '2026-11-13', round: 'r-2', target: 'A' })];
    const h = readLog(lines);
    const days = byDay(h.asks, h.rounds, '2026-11-10', '2026-11-13');
    eq(days.map((d) => d.day), ['2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13']);
    eq([days[0].asks, days[0].first, days[0].later, days[0].failed], [3, 1, 1, 1]);
    eq(days[0].rate, 1 / 3);
    eq([days[1].asks, days[1].rate], [0, null]);
    eq([days[3].asks, days[3].first, days[3].rate], [1, 1, 1]);
  });
  test('byWeek groups Monday to Sunday', () => {
    const days = ['2026-11-15', '2026-11-16', '2026-11-22', '2026-11-23'];
    const h = readLog(days.map((day, i) => logLine({ day, round: 'r-' + i })));
    const weeks = byWeek(h.asks);
    eq(weeks.map((w) => [w.week, w.asks]), [['2026-11-09', 1], ['2026-11-16', 2], ['2026-11-23', 1]]);
  });
});

group('stats: filter, places, mix-ups, modes', () => {
  test('applyFilter by scope keeps asks for the places in the scope, whatever round they came from', () => {
    const h = readLog([
      logLine({ round: 'r-w', scope: 'world', day: '2026-11-10', target: 'FRA' }),
      logLine({ round: 'r-w', scope: 'world', day: '2026-11-10', target: 'EGY' }),
      logLine({ round: 'r-w', scope: 'world', day: '2026-11-10', target: 'territory:x' }),
      logLine({ round: 'r-e', scope: 'europe', mode: 'hard', day: '2026-11-12', target: 'DEU' }),
    ]);
    const f = applyFilter(h, FAKE_SET, { scope: 'europe' });
    eq(f.asks.map((a) => a.target), ['FRA', 'DEU']);
    // A region means its countries (Tyler): the World round counts too, but
    // only its European asks, as part of a round.
    eq(f.rounds.map((r) => [r.id, r.asks.length, r.part, r.size]), [['r-w', 1, true, null], ['r-e', 1, false, 1]]);
    eq(f.rounds[0].playMs, 1000);
    eq(applyFilter(h, FAKE_SET, { scope: 'world' }).rounds.length, 2);
  });
  test('applyFilter by modes keeps only those modes', () => {
    const h = readLog([logLine({ round: 'r-w', target: 'FRA' }), logLine({ round: 'r-e', mode: 'hard', target: 'DEU' })]);
    eq(applyFilter(h, FAKE_SET, { modes: ['hard'] }).asks.map((a) => a.target), ['DEU']);
    eq(applyFilter(h, FAKE_SET, { modes: ['hard'] }).rounds.map((r) => r.id), ['r-e']);
  });
  test('applyFilter with firstOfDay keeps only the first ask of each place each day', () => {
    const h = readLog([logLine({ round: 'r-1', target: 'FRA' }), logLine({ round: 'r-2', target: 'FRA' }),
                       logLine({ round: 'r-2', target: 'DEU' })]);
    const f = applyFilter(h, FAKE_SET, { firstOfDay: true });
    eq(f.asks.map((a) => [a.round, a.target]), [['r-1', 'FRA'], ['r-2', 'DEU']]);
  });
  test('applyFilter since and until bound by day, inclusive', () => {
    const h = readLog(['2026-11-10', '2026-11-12', '2026-11-14'].map((day, i) => logLine({ day, round: 'r-' + i })));
    eq(applyFilter(h, FAKE_SET, { since: '2026-11-11' }).asks.map((a) => a.day), ['2026-11-12', '2026-11-14']);
    eq(applyFilter(h, FAKE_SET, { until: '2026-11-12' }).asks.map((a) => a.day), ['2026-11-10', '2026-11-12']);
    eq(applyFilter(h, FAKE_SET, { since: '2026-11-12', until: '2026-11-12' }).asks.length, 1);
  });
  test('byPlace lists unasked places with asked 0 and rate null, and counts clicked-instead and clicked-for', () => {
    const h = readLog([
      logLine({ round: 'r-1', target: 'FRA' }),
      wrongLine({ round: 'r-2', mode: 'normal', target: 'FRA', clicked: 'DEU', attempt: 1 }),
      wrongLine({ round: 'r-2', mode: 'normal', target: 'FRA', clicked: 'DEU', attempt: 2 }),
      logLine({ round: 'r-3', target: 'DEU' }),
    ]);
    const stats = byPlace(h.asks, FAKE_SET.places.filter((p) => p.askable));
    const egy = stats.get('EGY');
    eq([egy.asked, egy.rate], [0, null]);
    const fra = stats.get('FRA');
    eq([fra.asked, fra.first, fra.failed, fra.rate], [2, 1, 1, 0.5]);
    eq(fra.clickedInstead, [{ id: 'DEU', n: 1 }]);   // twice in one question counts once
    eq(stats.get('DEU').clickedFor, [{ id: 'FRA', n: 1 }]);
    eq(fra.last5, ['first', 'failed']);
  });
  test('troubleOrder puts the place with the most failures first', () => {
    const h = readLog([
      logLine({ round: 'r-1', target: 'FRA' }),
      wrongLine({ round: 'r-2', mode: 'normal', target: 'FRA', attempt: 1 }),
      wrongLine({ round: 'r-2', mode: 'normal', target: 'FRA', attempt: 2 }),
      logLine({ round: 'r-3', target: 'DEU' }),
    ]);
    const stats = [...byPlace(h.asks, FAKE_SET.places.filter((p) => p.askable)).values()];
    eq(stats.sort(troubleOrder).map((p) => p.id), ['FRA', 'DEU', 'EGY']);
  });
  test('mixUps: one way counts asked to clicked; both ways folds a pair together; I do not know is no mix-up', () => {
    const h = readLog([
      wrongLine({ round: 'r-1', target: 'FRA', clicked: 'DEU', attempt: 1 }), logLine({ round: 'r-1', target: 'FRA', attempt: 2 }),
      wrongLine({ round: 'r-2', target: 'DEU', clicked: 'FRA', attempt: 1 }), logLine({ round: 'r-2', target: 'DEU', attempt: 2 }),
      wrongLine({ round: 'r-3', mode: 'normal', target: 'FRA', clicked: 'DEU', attempt: 1 }),
      wrongLine({ round: 'r-3', mode: 'normal', target: 'FRA', clicked: 'DEU', attempt: 2 }),
      logLine({ round: 'r-4', target: 'ESP', clicked: null, correct: false }),
    ]);
    const m = mixUps(h.asks);
    // r-3 clicked DEU twice in one question: counted once (Tyler, 2026-11-19)
    eq(m.oneWay.map((x) => [x.asked, x.clicked, x.n]), [['FRA', 'DEU', 2], ['DEU', 'FRA', 1]]);
    eq(m.bothWays.length, 1);
    eq([m.bothWays[0].a, m.bothWays[0].b, m.bothWays[0].n, m.bothWays[0].ab, m.bothWays[0].ba], ['DEU', 'FRA', 3, 1, 2]);
    // min: only pairs seen that often, and only their directions
    eq(mixUps(h.asks, { min: 3 }).bothWays.length, 1);
    eq(mixUps(h.asks, { min: 4 }).bothWays.length, 0);
    eq(mixUps(h.asks, { min: 4 }).oneWay.length, 0);
  });
  test('byMode tallies results per mode, and a mixed-up first try counts as mixed, not 1', () => {
    const h = readLog([
      wrongLine({ round: 'r-1', target: 'AAA', clicked: 'BBB', attempt: 1 }), logLine({ round: 'r-1', target: 'AAA', attempt: 2 }),
      logLine({ round: 'r-1', target: 'BBB' }),
      logLine({ round: 'r-2', mode: 'hard', target: 'CCC' }),
    ]);
    const [easy, normal, hard] = byMode(h.asks);
    eq([easy.asks, easy.first, easy.results[1], easy.results[2], easy.results.mixed], [2, 0, 0, 1, 1]);
    eq([normal.asks, normal.rate], [0, null]);
    eq([hard.asks, hard.first, hard.results[1], hard.rate], [1, 1, 1, 1]);
  });
});

group('stats: speed, ranks and improvement (2026-11-19 changes)', () => {
  test('time until the right click includes the wrong clicks before it; a miss has none', () => {
    const h = readLog([wrongLine({ target: 'FRA', ms: 2000 }), logLine({ target: 'FRA', attempt: 2, ms: 1500 }),
                       wrongLine({ target: 'DEU', round: 'r-2', mode: 'normal', ms: 900 }),
                       wrongLine({ target: 'DEU', round: 'r-2', mode: 'normal', attempt: 2, ms: 800 })]);
    eq(correctMs(askFor(h.asks, 'FRA')), 3500);
    eq(correctMs(askFor(h.asks, 'DEU')), null);
  });
  test("byPlace's median time is until the right click", () => {
    const h = readLog([wrongLine({ target: 'FRA', ms: 2000 }), logLine({ target: 'FRA', attempt: 2, ms: 1000 }),
                       logLine({ target: 'FRA', round: 'r-2', ms: 1000 })]);
    eq(byPlace(h.asks, FAKE_SET.places).get('FRA').medianMs, 2000);
  });
  test('dense rank: equal values share a place, ends are 0 and 1, evenly spaced', () => {
    const r = denseRank([7, 7, 9, 16, null]);
    eq([r.get(7), r.get(9), r.get(16)], [0, 0.5, 1]);
    eq(denseRank([4, 4]).get(4), 0.5);
  });
  test('stretch: from the smallest to the largest value', () => {
    const s = stretch([2, 6, 10, null]);
    eq([s.lo, s.hi, s.at(6), s.at(10)], [2, 10, 0.5, 1]);
  });
  test('regions: asks per country', () => {
    const h = readLog([logLine({ target: 'FRA' }), logLine({ target: 'FRA', round: 'r-2' }), logLine({ target: 'DEU', round: 'r-3' })]);
    const eu = byRegion(h.asks, FAKE_SET.places.filter((p) => p.askable)).find((r) => r.region === 'europe');
    eq(eu.perPlace, 1.5);
  });
  test('rolling recall: the share of first tries over the last w asks, from the w-th ask on', () => {
    const list = [true, false, true, true, false].map((firstTry) => ({ firstTry }));
    eq(rolling(list, 2).map((p) => [p.k, p.v]), [[1, 0.5], [2, 0.5], [3, 1], [4, 0.5]]);
    eq(rolling(list, 10).map((p) => [p.k, p.v]), [[4, 0.6]]);  // fewer asks than w: one point, all of them
  });
  test('rolling lines start at the 5th ask over all so far, grow by one, then roll (2026-11-27)', () => {
    const list = [true, false, true, true, false, true, true].map((firstTry) => ({ firstTry }));
    eq(rolling(list, 6).map((p) => [p.k, p.v, p.c]), [[4, 0.6, 5], [5, 4 / 6, 6], [6, 4 / 6, 6]]);
    const timed = [1000, null, 3000, 2000, 5000, 4000].map((ms) => ({ ms: ms ?? 9000, clicks: [{ correct: ms !== null }] }));
    eq(rollingMedian(timed, 4).map((p) => [p.k, p.v, p.c]), [[4, 2500, 4], [5, 3500, 4]]);  // right answers only
  });
  test('rolling window: half the asks, from 5 up to the cap', () => {
    eq([rollingWindow(4), rollingWindow(30), rollingWindow(399), rollingWindow(5000), rollingWindow(100, 40)], [5, 15, 199, 200, 40]);
  });
});

// ----- typing mode (question type "name", 2026-11-21) -----

group('typing: reading what was typed (src/names.js)', () => {
  const names = createNames(world.places);
  const m = (text, target, forgive = false) => names.match(text, target, { forgive });
  test('capitals, accents, punctuation, spaces, "&", "St" and a leading "The" don\'t matter', () => {
    eq(nameKey("  Côte d'Ivoire "), 'cotedivoire');
    eq([m('cote divoire', 'CIV').kind, m('ST. LUCIA', 'LCA').kind, m('Gambia', 'GMB').kind,
        m('Trinidad & Tobago', 'TTO').kind, m('guinea bissau', 'GNB').kind, m('Sao Tome and Principe', 'STP').kind],
       ['right', 'right', 'right', 'right', 'right', 'right']);
  });
  test('other full names count; short forms do not', () => {
    eq([m('Ivory Coast', 'CIV').kind, m('USA', 'USA').kind, m('Czech Republic', 'CZE').kind, m('DRC', 'COD').kind,
        m('Holy See', 'VAT').kind, m('Turkiye', 'TUR').kind],
       ['right', 'right', 'right', 'right', 'right', 'right']);
    eq([m('Bosnia', 'BIH').kind, m('Trinidad', 'TTO').kind, m('Holland', 'NLD').kind], ['unknown', 'unknown', 'unknown']);
  });
  test("another place's name is that place, territories too", () => {
    eq(m('Iran', 'IRQ'), { kind: 'other', id: 'IRN' });
    eq(m('Niger', 'NGA'), { kind: 'other', id: 'NER' });
    eq(m('Greenland', 'CAN'), { kind: 'other', id: 'GRL' });
  });
  test('Congo and Korea are ambiguous', () => {
    eq(m('Congo', 'COG').kind, 'ambiguous');
    eq(m('korea', 'KOR').ids, ['KOR', 'PRK']);
  });
  test('one letter off: forgiven only when asked to (Easy), and never as close to another country', () => {
    eq([editDistance('niger', 'nigr'), editDistance('chile', 'chiel'), editDistance('iran', 'iraq')], [1, 1, 1]);
    eq(m('Nigr', 'NER', true), { kind: 'right', id: 'NER', typo: true });
    eq(m('Chiel', 'CHL', true), { kind: 'right', id: 'CHL', typo: true });
    eq(m('Nigr', 'NER').kind, 'close');
    eq(m('Nige', 'NER', true).typo, true);          // the territory Niue is as close, but is never asked
    eq(m('Ira', 'IRN', true).kind, 'close');         // as close to Iraq
    eq(m('Iraq', 'IRN', true), { kind: 'other', id: 'IRQ' });
    eq(m('Nigeriaa', 'NER', true).kind, 'unknown');
  });
  test('nothing typed is nothing', () => {
    eq(m('  ', 'FRA').kind, 'empty');
  });
});

group('typing: rounds (game.js)', () => {
  const typed = (extra = {}) => newRound({ id: 'r-1', scope: 'test', targets: PLACES, question: QUESTIONS.name,
                                           now: 0, rng: seeded(7), mode: 'normal', settings: { shuffle: false }, ...extra });
  test('the name question asks without the name, the same in Hard', () => {
    eq([QUESTIONS.name.prompt(PLACES[0]), QUESTIONS.name.prompt(PLACES[0], { pin: true })],
       ['Name this country', 'Name this country']);
    ok(!QUESTIONS.name.prompt(PLACES[0]).includes(PLACES[0].name), 'the prompt gives the answer away');
  });
  test('typing modes: Easy is click Easy with a letter forgiven, Normal plain land, Hard a pin', () => {
    const r = (m) => modeRules('name', m);
    eq(MODE_NAMES.map((m) => [r(m).maxAttempts, r(m).borders, r(m).pin, r(m).forgiveTypo, r(m).tintFor, r(m).lockAnswered]),
       [[3, true, false, true, Infinity, true], [2, false, false, false, 1, false], [2, false, true, false, 1, false]]);
    eq(modeRules('locate', 'easy').maxAttempts, 3);   // click modes as they were
    eq(typed({ mode: 'easy' }).settings.maxAttempts, 3);
  });
  test('a typed answer logs what was typed; a forgiven typo and the pin too', () => {
    const r = typed();
    const res = click(r, 'AAA', 10, { typed: 'Place AA', typo: true, pin: [1, 2] });
    eq([res.kind, res.event.typed, res.event.typo, res.event.pin], ['correct', 'Place AA', true, [1, 2]]);
  });
  test('words that name no place use a try, are logged with clicked null, and are no mix-up', () => {
    const r = typed();
    const res = click(r, null, 10, { typed: 'Zzz' });
    eq([res.kind, res.event.clicked, res.event.typed, r.attempt, r.wrongFor], ['wrong', null, 'Zzz', 2, {}]);
    eq(click(r, null, 20, { typed: 'Congo' }).revealed, true);
  });
  test('another place named in the round is a mix-up, like a wrong click', () => {
    const r = typed();
    click(r, 'BBB', 10, { typed: 'Place BBB' });
    eq(r.wrongFor, { BBB: ['AAA'] });
  });
  test('"I don\'t know" in Hard logs the pin', () => {
    eq(skip(typed({ mode: 'hard' }), 5, { pin: [3, 4] }).event.pin, [3, 4]);
  });
});

group('typing: the log (history.js)', () => {
  test('a round\'s own number of tries (logged as tries) decides a miss', () => {
    const h = readLog([logLine({ qtype: 'name', mode: 'easy', target: 'FRA', clicked: 'DEU', correct: false, attempt: 2, tries: 2, typed: 'Germany' })]);
    eq(askFor(h.asks, 'FRA').result, 'miss');
    const old = readLog([logLine({ qtype: 'name', mode: 'easy', target: 'FRA', clicked: 'DEU', correct: false, attempt: 2, typed: 'Germany' })]);
    eq(askFor(old.asks, 'FRA').result, 'left');   // before `tries`, easy had 3
  });
  test('a typed word naming no place is a wrong answer, not "I don\'t know"', () => {
    const h = readLog([
      logLine({ qtype: 'name', mode: 'normal', target: 'FRA', clicked: null, correct: false, typed: 'Frnace' }),
      logLine({ qtype: 'name', mode: 'normal', target: 'FRA', clicked: null, correct: false, attempt: 2, typed: 'xx' }),
      logLine({ qtype: 'name', mode: 'normal', target: 'DEU', clicked: null, correct: false }),
    ]);
    eq([askFor(h.asks, 'FRA').result, askFor(h.asks, 'DEU').result], ['miss', 'idk']);
    eq(askFor(h.asks, 'FRA').clicks.map((c) => c.typed), ['Frnace', 'xx']);
  });
  test('the stats keep click answers and typing answers apart', () => {
    const h = readLog([logLine({ target: 'FRA' }), logLine({ qtype: 'name', target: 'DEU', round: 'r-2', typed: 'Germany', clicked: 'DEU' })]);
    eq(applyFilter(h, FAKE_SET).asks.map((a) => a.target), ['FRA']);
    eq(applyFilter(h, FAKE_SET, { qtype: 'name' }).asks.map((a) => a.target), ['DEU']);
    eq(applyFilter(h, FAKE_SET, { qtype: ['locate', 'name'] }).asks.map((a) => a.target), ['FRA', 'DEU']);
  });
});

group('typing: pins (data/sets/world/pins.json)', () => {
  const km = ([lon1, lat1], [lon2, lat2]) => d3.geoDistance([lon1, lat1], [lon2, lat2]) * 6371;
  test('every askable place has pins; a fixed one has exactly one', () => {
    const missing = world.places.filter((p) => p.askable && !world.pins[p.id]?.points.length).map((p) => p.id);
    eq(missing, []);
    eq(Object.values(world.pins).filter((p) => p.fixed && p.points.length !== 1).length, 0);
  });
  test('random pins are at least 75 km from every other place; places without such a spot are fixed', () => {
    const near = Object.entries(world.pins).filter(([, p]) => !p.fixed && p.points.some((q) => q[2] < 75)).map(([id]) => id);
    eq(near, []);
    for (const id of ['VAT', 'MCO', 'SMR', 'LIE', 'AND', 'SGP', 'LUX']) ok(world.pins[id].fixed, id + ' is not fixed');
    for (const id of ['FRA', 'BRA', 'NGA']) ok(!world.pins[id].fixed, id + ' is fixed');
  });
  test("a big country's pins keep away from the small states inside it", () => {
    const far = (big, small) => Math.min(...world.pins[big].points.map((q) => km(q, world.pins[small].points[0])));
    ok(far('ITA', 'VAT') >= 75 && far('ITA', 'SMR') >= 75 && far('ZAF', 'LSO') >= 75, 'a pin sits by a small state');
  });
  test('each pin is on its own country', () => {
    const f = new Map(world.shapes.features.map((x) => [x.id, x]));
    const off = Object.entries(world.pins).filter(([id, p]) => !p.points.every((q) => d3.geoContains(f.get(id), [q[0], q[1]])));
    eq(off.map(([id]) => id), []);
  });
  test('small island countries put the pin on the island with the capital', () => {
    ok(world.pins.KIR.points.every((q) => km(q, [173.02, 1.34]) < 60), 'Kiribati is not on Tarawa');
    ok(world.pins.FSM.points.every((q) => km(q, [158.15, 6.92]) < 40), 'Micronesia is not on Pohnpei');
  });
  test('a set without pins puts the pin on the anchor', () => {
    eq(pinSpots({ pins: null, byId: new Map([['X', { anchor: [5, 6] }]]) }, 'X'), [[5, 6, null]]);
  });
});

group('typing: a round on the game page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const geo = () => frame.contentWindow.geo;
  const key = (o) => doc().activeElement.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...o }));
  function type(text) {
    $f('#answer').value = text;
    $f('#answer').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }
  const target = () => geo().round.queue[geo().round.index];
  async function openGame() {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = '../index.html';
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !frame.contentWindow?.geo; i++) await wait(50);
    ok(geo(), 'the game did not start');
  }
  const start = async (scope, ids, mode) => {
    geo().startRound(scope, ids && ids.map((id) => world.byId.get(id)), mode, 'name');
    await wait(60);
  };

  test('the menu has Click | Type, remembered', async () => {
    await openGame();
    $f('#menu-qtype [data-qtype="name"]').click();
    eq(frame.contentWindow.localStorage.getItem('atlas-cognita.question'), 'name');
    ok($f('#menu-qtype [data-qtype="name"]').classList.contains('pressed'), 'Type is not shown as picked');
    eq([...doc().querySelectorAll('#ex-key li')].map((l) => l.textContent)[0], 'Asked');   // the example follows
    $f('#menu-qtype [data-qtype="locate"]').click();
  });
  test('Normal: the country is blue, the box has the focus, keys say Ctrl, no mouse box', async () => {
    await start('europe', ['DEU', 'FRA', 'ESP'], 'normal');
    eq([$f('#answer').hidden, doc().activeElement, doc().body.dataset.q], [false, $f('#answer'), 'name']);
    ok($f(`#map path.place[data-id="${target().id}"]`).classList.contains('asked'), 'the asked country is not marked');
    eq([$f('#idk kbd').textContent, $f('#idk .word').textContent], ['Ctrl+S', 'Skip']);
    eq([$f('#mode-tag').textContent, $f('#tries'), $f('#score').textContent], ['Type · Normal', null, '–']);
    eq($f('#prompt').textContent, 'Name this country');
    ok(!$f('#hud').textContent.includes(target().name), 'the answer shows on screen');
  });
  test('the right name moves on and is logged; a map click does nothing', async () => {
    const first = target();
    const r = $f('#map').getBoundingClientRect();
    const [x, y] = geo().map.project(first.anchor);
    doc().elementFromPoint(r.left + x, r.top + y).dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: r.left + x, clientY: r.top + y }));
    eq(geo().round.history.length, 0);
    type(first.name.toUpperCase());
    eq(geo().round.results[first.id], 1);
    eq(geo().round.history[0].event.typed, first.name.toUpperCase());
    eq($f('#answer').value, '');
  });
  test('a near miss uses a try in Normal; Undo puts the text back; Ctrl+S is "I don\'t know"', async () => {
    const t = target();
    type(t.name.slice(0, -1));
    eq([geo().round.attempt, $f('#feedback').textContent], [2, 'Close: check the spelling.']);
    eq($f('#score').textContent, '50%');   // a wrong answer counts at once (Tyler, 2026-12-23)
    $f('#undo').click();
    eq($f('#score').textContent, '100%');
    eq([geo().round.attempt, $f('#answer').value, doc().activeElement], [1, t.name.slice(0, -1), $f('#answer')]);
    key({ key: 's', code: 'KeyS', ctrlKey: true });
    eq([geo().round.phase, doc().activeElement], ['revealed', $f('#answer')]);
    eq([$f('#prompt .answer').textContent, $f('#feedback').textContent], [t.name, `Type ${t.name} to go on.`]);
    type('Nope');
    eq(geo().round.phase, 'revealed');
    type(t.name);
    eq(geo().round.phase, 'asking');
  });
  test('a plain letter elsewhere goes to the box; Tab goes round the box and the buttons', async () => {
    $f('#pause').focus();
    key({ key: 'g', code: 'KeyG' });
    eq(geo().round.pausedAt, null);
    eq(doc().activeElement, $f('#answer'));
    const seen = [];
    for (let i = 0; i < 6; i++) { key({ key: 'Tab' }); seen.push(doc().activeElement.id); }
    eq(seen, ['undo', 'idk', 'pause', 'answer', 'undo', 'idk']);   // Exit shows only while paused
  });
  test('Easy: borders, 3 tries, one letter off still counts and the spelling is shown', async () => {
    await start('europe', ['DEU', 'FRA'], 'easy');
    eq([doc().documentElement.dataset.map, geo().round.settings.maxAttempts], [undefined, 3]);
    const t = target();
    type(t.name.slice(0, -1));
    eq([geo().round.results[t.id], geo().round.history[0].event.typo], [1, true]);
    ok($f('#feedback').textContent.includes(t.name), $f('#feedback').textContent);
  });
  test('Easy: answers stay coloured, and naming one again costs no try', async () => {
    await start('europe', ['DEU', 'FRA'], 'easy');
    const first = target();
    type(first.name);
    ok($f(`#map path.place[data-id="${first.id}"]`).classList.contains('tint-1'), 'the first answer is not coloured');
    const second = target();
    type(first.name);   // already answered: ignored
    eq([geo().round.attempt, geo().round.history.length], [1, 1]);
    ok($f('#feedback').textContent.includes('already answered'), $f('#feedback').textContent);
    type(second.name);
    for (const t of [first, second]) {
      ok($f(`#map path.place[data-id="${t.id}"]`).classList.contains('tint-1'), `${t.id} is not coloured`);
    }
  });
  test('Normal: plain land, only the asked country outlined, the latest answer coloured (no fade), no ring', async () => {
    await start('europe', ['DEU', 'FRA'], 'normal');
    eq(doc().documentElement.dataset.map, 'plain');
    const t = target();
    ok($f(`#map path.place[data-id="${t.id}"]`).classList.contains('asked'), 'the asked country is not marked');
    eq(doc().querySelectorAll('#map circle.pin').length, 0);
    // Counted as new rings: a hidden test tab slows timers, so an earlier
    // test's ring may not have been taken away yet.
    const rings = () => doc().querySelectorAll('#map circle.ripple').length;
    const before = rings();
    type(t.name);
    eq([...doc().querySelectorAll('#map .place[class*="tint-"]')].map((e) => e.dataset.id), [t.id]);
    eq(rings(), before);
    await wait(3200);
    ok(!$f(`#map .place[data-id="${t.id}"]`).classList.contains('faded'), 'Normal faded the answer');
  });
  test('a wrong country says "Not X" and the tries left, in every typing mode', async () => {
    const other = (t) => (t.id === 'DEU' ? 'France' : 'Germany');
    for (const mode of ['easy', 'normal', 'hard']) {
      await start('europe', ['DEU', 'FRA'], mode);
      type(other(target()));
      eq($f('#feedback').textContent, `Not ${other(target())}. ${mode === 'easy' ? '2 more tries' : 'One more try'}.`);
    }
  });
  test('Easy keeps its colours and has no ring', async () => {
    await start('europe', ['DEU', 'FRA'], 'easy');
    const rings = () => doc().querySelectorAll('#map circle.ripple').length;
    const before = rings();
    type(target().name);
    eq([rings() - before, doc().querySelectorAll('#map .place.tint-1').length], [0, 1]);
  });
  test('Hard: no borders, a pin instead of the country, logged with the answer', async () => {
    await start('africa', ['NGA', 'KEN'], 'hard');
    eq(doc().documentElement.dataset.map, 'plain');
    const pin = $f('#map .pins circle.pin');
    ok(pin, 'no pin');
    ok(!$f('#map .place.asked'), 'the country is marked as well');
    eq($f('#prompt').textContent, 'Name this country');
    const t = target();
    const spot = geo().round.pins[t.id];
    ok(world.pins[t.id].points.some((q) => q[0] === spot[0] && q[1] === spot[1]), 'the pin is not one of its spots');
    type(t.name);
    eq(geo().round.history[0].event.pin, [spot[0], spot[1]]);
    // Answered: filled in its colour, as in Click Hard (it fades later).
    const done = $f(`#map path.place[data-id="${t.id}"]`);
    ok(done.classList.contains('tint-1'), 'the answer is not marked');
    const other = $f(`#map path.place[data-id="${target().id}"]`);
    ok(frame.contentWindow.getComputedStyle(done).fill !== frame.contentWindow.getComputedStyle(other).fill, 'not filled');
  });
  test("Hard on the Europe map: Russia's pin is in the frame", async () => {
    for (let i = 0; i < 5; i++) {
      await start('europe', ['RUS'], 'hard');
      const [x, y] = geo().map.project(geo().round.pins.RUS);
      const [w, h] = geo().map.size;
      ok(x > 0 && x < w && y > 0 && y < h, `off the map at ${Math.round(x)}, ${Math.round(y)}`);
    }
  });
  test('the mouse does not touch places in a typing round', async () => {
    const r = $f('#map').getBoundingClientRect();
    const [x, y] = geo().map.project(world.byId.get('UKR').anchor);
    ok(!doc().elementFromPoint(r.left + x, r.top + y).closest('.place'), 'a place is under the mouse');
  });
  test('a World typing round zooms by where the question is, not by which country it is', async () => {
    const depth = async (id, mode) => { await start('world', [id], mode); return geo().map.k; };
    const near = (a, b) => ok(Math.abs(a / b - 1) < 0.1, `${a.toFixed(2)}x beside ${b.toFixed(2)}x`);
    for (const mode of ['normal', 'hard']) {   // a speck and its big neighbour
      near(await depth('VAT', mode), await depth('ITA', mode));
      near(await depth('LUX', mode), await depth('BEL', mode));
      near(await depth('SGP', mode), await depth('MYS', mode));
    }
    await depth('RUS', 'normal');              // shown whole, however big
    const [x0, y0, x1, y1] = geo().map.boxOf('RUS'), t = geo().map.transform, [w, h] = geo().map.size;
    ok(x0 * t.k + t.x >= 0 && x1 * t.k + t.x <= w && y0 * t.k + t.y >= 0 && y1 * t.k + t.y <= h, "Russia's main piece is not all on screen");
  });
  test('after a miss the other names that count are shown, and are taken', async () => {
    await start('africa', ['CIV', 'TCD'], 'normal');
    while (target().id !== 'CIV') type(target().name);
    key({ key: 's', ctrlKey: true });
    eq($f('#prompt').textContent, "Côte d'Ivoire or Ivory Coast");
    type('Ivory Coast');
    ok(target()?.id !== 'CIV', 'Ivory Coast was not taken');
    while (geo().round.phase !== 'done') type(target().name);
    ok($f('#misses').textContent.includes('or Ivory Coast'), $f('#misses').textContent);
  });
  test('the end screen: the score big, then the misses worst first, each with what was typed instead', async () => {
    await start('africa', ['CIV', 'TCD', 'MLI', 'NER'], 'normal');
    while (geo().round.phase !== 'done') {
      const t = target();
      if (t.id === 'TCD') type('Mali');                                 // 2nd try
      if (t.id === 'CIV') key({ key: 's', ctrlKey: true });             // missed
      type(t.name);
    }
    eq([$f('#end-pct').textContent, $f('#end-caption').textContent], ['25%', 'Round done · Africa']);
    eq([...$f('#misses').querySelectorAll('h3')].map((h) => h.textContent), ['Missed 1', '2nd try 1', 'Right, but mixed up 1']);
    eq([...$f('#misses').querySelectorAll('.note')].map((n) => n.textContent), ['', 'typed Mali', 'typed for Chad']);
  });
  test('a region typing round can zoom, and goes back to the whole region for the next question', async () => {
    await start('europe', ['DEU', 'FRA'], 'normal');
    eq(geo().map.zoomable, true);
    geo().map.zoomAt(target().anchor, 4);
    type(target().name.slice(0, -1));   // a wrong answer: the zoom stays
    eq(geo().map.k, 4);
    type(target().name);
    eq(geo().map.k, 1);
  });
  test('in Oceania Hard, a pin on an island in a panel shows there and on the main map; Ctrl+I hides the panels', async () => {
    await start('oceania', ['TON'], 'hard');
    ok(doc().querySelector('.island-panel .enlarged circle.pin'), 'no pin in the panel');
    eq(doc().querySelectorAll('#map circle.pin').length, 1);
    key({ key: 'i', code: 'KeyI', ctrlKey: true });
    eq([doc().querySelectorAll('.island-panel').length, doc().querySelectorAll('#map circle.pin').length], [0, 1]);
    key({ key: 'i', code: 'KeyI', ctrlKey: true });
  });
  test('in Oceania Normal, a speck of an island asked gets a dot in its panel too', async () => {
    await start('oceania', ['TUV', 'FJI'], 'normal');
    const dots = () => doc().querySelectorAll('.island-panel .dot.asked').length;
    if (target().id === 'FJI') { eq(dots(), 0); type('Fiji'); }   // Fiji is big enough to see
    eq([target().id, dots()], ['TUV', 1]);
    type('Tuvalu');
    eq(dots(), 0);
  });
  test('Hard: a right answer fills its country, then fades back into the land', async () => {
    await start('europe', ['DEU', 'FRA'], 'hard');
    const W = frame.contentWindow;
    const first = target();
    type(first.name);
    const el = $f(`#map .place[data-id="${first.id}"]`);
    ok(el.classList.contains('tint-1') && !el.classList.contains('faded'), el.getAttribute('class'));
    const plain = W.getComputedStyle($f(`#map .place[data-id="${target().id}"]`)).fill;
    ok(W.getComputedStyle(el).fill !== plain, 'the answer is not filled');
    await wait(1100);
    ok(!el.classList.contains('faded'), 'faded too soon');
    await wait(600);   // typing rounds fade after 1.5 s (click rounds 3 s)
    ok(el.classList.contains('faded'), 'not faded after 1.5 s');
  });
  test('Esc pauses and resumes; Ctrl+X exits, only while paused', async () => {
    await start('europe', ['DEU', 'FRA'], 'normal');
    key({ key: 'Escape', code: 'Escape' });
    ok(geo().round.pausedAt !== null, 'not paused');
    key({ key: 'Escape', code: 'Escape' });
    eq(geo().round.pausedAt, null);
    eq($f('#quit kbd').textContent, 'Ctrl+X');
    key({ key: 'x', code: 'KeyX', ctrlKey: true });
    eq(doc().body.dataset.screen, 'game');   // not paused: no Exit
    key({ key: 'Escape', code: 'Escape' });
    key({ key: 'x', code: 'KeyX', ctrlKey: true });
    eq(doc().body.dataset.screen, 'menu');
  });
  test('end screen: a mix-up reads "typed for"; the pin and the box are gone', async () => {
    await start('europe', ['DEU', 'FRA'], 'normal');
    const [first, second] = geo().round.queue;
    type(second.name);                        // mixed up
    type(first.name);
    type(second.name);
    await wait(50);
    ok($f('#misses').textContent.includes('typed for ' + first.name), $f('#misses').textContent);
    eq([$f('#answer').hidden, doc().querySelectorAll('circle.pin').length, doc().body.dataset.q], [true, 0, 'name']);
    frame.remove();
  });
});

// ----- capitals (layer "capital", 2026-11-21; the ladder, 2026-11-22) -----

group('capitals: data and rules', () => {
  const caps = world.layers.capital?.places || {};
  test('every askable country has a capital with a name and a spot', () => {
    const askable = world.places.filter((p) => p.askable);
    eq(askable.filter((p) => !(caps[p.id]?.name && caps[p.id]?.at?.length === 2)).map((p) => p.id), []);
    // One target per capital: 197 countries, 7 more for the six with several (2026-11-25).
    const targets = placesInScope(world, 'world', 'capital');
    eq([targets.length, new Set(targets.map((t) => t.answer)).size], [204, 197]);
  });
  test('capital names: "City" is needed, other capitals and spellings count, another capital is a mix-up', () => {
    const n = createCapitalNames(world);
    eq(n.match('Nairobi', 'KEN').kind, 'right');
    eq(n.match('Kuwait', 'KWT').kind, 'unknown');
    eq(n.match('kuwait city', 'KWT').kind, 'right');
    eq([n.match('Cape Town', 'ZAF').kind, n.match('Kiev', 'UKR').kind, n.match('Bogota', 'COL').kind], ['right', 'right', 'right']);
    eq(n.match('Tokyo', 'IND'), { kind: 'other', id: 'JPN', capital: 0 });
    eq(n.match('Nairbi', 'KEN', { forgive: true }).typo, true);
    eq(n.match('Nairbi', 'KEN').kind, 'close');
  });
  test('capital modes are rungs: Easy clicks the country, Normal types it, Hard types then places it', () => {
    const pick = (r) => [r.maxAttempts, r.points, r.borders, r.place, r.markAsked, r.pin];
    eq(pick(modeRules('locate', 'easy', 'capital')), [3, true, true, false, true, false]);
    eq(pick(modeRules('name', 'normal', 'capital')), [2, true, true, false, true, false]);
    eq(pick(modeRules('name', 'hard', 'capital')), [2, false, true, true, true, false]);
    // Placing: within 75 km or 6 px, whichever is more generous; names spelled right
    // (Hard: Tyler, 2026-11-25; Normal: 2026-11-26)
    const hard = modeRules('name', 'hard', 'capital');
    eq([hard.placeKm, hard.placePx, hard.forgiveTypo, modeRules('name', 'normal', 'capital').forgiveTypo], [75, 6, false, false]);
    eq([modeRules('locate', 'hard', 'city').placeKm, modeRules('locate', 'hard', 'city').placePx], [75, 6]);
    eq(MODE_NAMES.map((m) => [modeRules('name', m).markAsked, modeRules('name', m).place]),
       [[true, false], [true, false], [false, false]]);   // countries as they were
  });
  test('the place step: the name first, then one click; too far makes it a miss', () => {
    const r = newRound({ id: 'r-1', scope: 'test', targets: PLACES, question: CAPITAL_QUESTIONS.name,
                         now: 0, mode: 'hard', settings: { shuffle: false } });
    const [a, b, c] = PLACES.map((p) => p.id);
    const named = click(r, a, 10, { typed: 'x' });
    eq([named.kind, named.place, r.step, r.index, r.results], ['correct', true, 'place', 0, {}]);
    const placed = click(r, a, 20, { near: true });
    eq([placed.kind, placed.event.step, placed.event.near, r.results[a], r.index, r.step], ['correct', 'place', true, 1, 1, 'answer']);
    click(r, c, 30, { typed: 'x' });                  // wrong name: a mix-up, second try
    click(r, b, 40, { typed: 'x' });                  // right on the second try
    eq([r.step, r.answerResult], ['place', 2]);
    const far = click(r, null, 50, { at: [1, 2] });
    eq([far.kind, far.revealed, far.event.at, far.event.step, r.results[b]], ['wrong', true, [1, 2], 'place', 0]);
    eq(click(r, c, 55).kind, 'ignored');              // only the shown capital moves on
    eq(click(r, b, 60).kind, 'next');
    eq([r.index, r.step], [2, 'answer']);
    skip(r, 70);                                      // "I don't know" the name: shown, then still placed
    eq([r.phase, r.step, c in r.results], ['revealed', 'answer', false]);
    click(r, c, 80);                                  // typed the shown name to go on
    eq([r.phase, r.step], ['asking', 'place']);
    click(r, c, 90);                                  // placed right, but the name was missed
    eq(r.results[c], 0);
    undo(r);
    eq([r.step, r.phase, c in r.results], ['place', 'asking', false]);
  });
  test('a click on nothing logged with `at` is a miss in the log, not "I don\'t know"', () => {
    const h = readLog([
      logLine({ layer: 'capital', mode: 'hard', target: 'FRA', clicked: null, correct: false, attempt: 2, tries: 2, at: [1, 2] }),
      logLine({ layer: 'capital', mode: 'hard', target: 'DEU', clicked: null, correct: false, tries: 2 }),
    ]);
    eq([askFor(h.asks, 'FRA').result, askFor(h.asks, 'DEU').result], ['miss', 'idk']);
  });
  test('the stats page leaves capitals answers out of Countries', () => {
    const h = readLog([logLine({ target: 'FRA' }), logLine({ layer: 'capital', target: 'DEU', round: 'r-2', clicked: 'DEU' })]);
    eq(applyFilter(h, FAKE_SET).asks.map((a) => a.target), ['FRA']);
  });
});

// ----- capitals and cities on the stats page (2026-11-27) -----

group('the log reader and the numbers: capitals and cities', () => {
  const hard = (o) => logLine({ layer: 'capital', qtype: 'name', mode: 'hard', tries: 2, typed: 'x', ...o });
  const place = (o) => logLine({ type: 'place', layer: 'capital', qtype: 'name', mode: 'hard', tries: 2, attempt: 1, ...o });
  test('Hard: naming and placing are one question, counted once; placed too far or skipped is a miss; not placed yet is left', () => {
    const h = readLog([
      hard({ round: 'r-1', target: 'FRA' }), place({ round: 'r-1', target: 'FRA', ms: 700 }),
      hard({ round: 'r-2', target: 'FRA' }), place({ round: 'r-2', target: 'FRA', clicked: null, correct: false, at: [3, 45] }),
      hard({ round: 'r-3', target: 'FRA' }), place({ round: 'r-3', target: 'FRA', clicked: null, correct: false }),
      hard({ round: 'r-4', target: 'FRA' }),
      hard({ round: 'r-5', target: 'FRA', clicked: 'DEU', correct: false, attempt: 2 }), place({ round: 'r-5', target: 'FRA' }),
    ]);
    eq(h.asks.map((a) => [a.round, a.result, a.placed, a.firstTry]), [
      ['r-1', 1, true, true], ['r-2', 'miss', false, false], ['r-3', 'miss', false, false], ['r-4', 'left', null, false], ['r-5', 'miss', true, false]]);
    eq([h.asks[1].placeAt, h.asks[0].placeMs], [[3, 45], 700]);
    eq([correctMs(h.asks[0]), correctMs(h.asks[1])], [1000, null]);   // Speed: until the name, and only when placed
    eq(clickMs([h.asks[0]]), 1700);                                      // playing time includes placing
  });
  test('an undone placing click is taken back, and the question waits for its next one', () => {
    const p = place({ round: 'r-1', target: 'FRA', clicked: null, correct: false, at: [3, 45] });
    const h = readLog([hard({ round: 'r-1', target: 'FRA' }), p, logLine({ type: 'undo', round: 'r-1', target: 'FRA', of_seq: p.seq }),
                       place({ round: 'r-1', target: 'FRA' })]);
    eq([h.asks.length, h.asks[0].result, h.asks[0].placed], [1, 1, true]);
  });
  test('a line naming its capital counts under that capital', () => {
    const h = readLog([hard({ mode: 'normal', target: 'ZAF', capital: 'ZAF~cape-town', clicked: 'ZAF' }),
                       hard({ mode: 'normal', target: 'ZAF~cape-town', capital: 'ZAF', clicked: 'ZAF' })]);
    eq(h.asks.map((a) => a.target).sort(), ['ZAF', 'ZAF~cape-town']);
  });
  test('capitals: a country clicked for another capital mixes up its capitals asked in the round', () => {
    const h = readLog([
      logLine({ layer: 'capital', target: 'KEN', clicked: 'ZAF', correct: false, attempt: 1, mode: 'easy' }),
      logLine({ layer: 'capital', target: 'KEN', clicked: 'KEN', attempt: 2, mode: 'easy' }),
      logLine({ layer: 'capital', target: 'ZAF~cape-town', clicked: 'ZAF' }),
      logLine({ layer: 'capital', target: 'UGA', clicked: 'UGA' }),
    ]);
    eq(h.asks.map((a) => [a.target, a.mixedWith, a.firstTry]), [['KEN', [], false], ['ZAF~cape-town', ['KEN'], false], ['UGA', [], true]]);
  });
  test('the filter knows each quiz\'s targets in a region; layer null and qtype null keep every quiz and question', () => {
    const h = readLog([
      logLine({ target: 'FRA' }),
      logLine({ layer: 'capital', target: 'ZAF~cape-town', clicked: 'ZAF', round: 'r-2' }),
      logLine({ layer: 'capital', target: 'FRA', clicked: 'FRA', round: 'r-3', qtype: 'name', typed: 'Paris' }),
      logLine({ layer: 'city', target: 'city:osaka', clicked: 'city:osaka', round: 'r-4' }),
      logLine({ layer: 'city', target: 'city:paris', clicked: 'city:paris', round: 'r-5' }),
    ]);
    eq(applyFilter(h, world, { scope: 'africa', layer: 'capital', qtype: null }).asks.map((a) => a.target), ['ZAF~cape-town']);
    eq(applyFilter(h, world, { scope: 'europe', layer: 'capital', qtype: null }).asks.map((a) => a.target), ['FRA']);
    eq(applyFilter(h, world, { scope: 'asia', layer: 'city' }).asks.map((a) => a.target), ['city:osaka']);
    eq(applyFilter(h, world, { scope: 'europe', layer: null, qtype: null }).asks.map((a) => a.layer), ['location', 'capital', 'city']);
  });
  test('the playground\'s made-up log: the same for a seed, read cleanly, every quiz the set has (2026-11-27)', () => {
    const today = Date.UTC(2026, 10, 27, 12);
    const lines = fakeLog(world, { seed: 3, days: 30, today });
    ok(JSON.stringify(fakeLog(world, { seed: 3, days: 30, today })) === JSON.stringify(lines), 'not the same for a seed');
    const h = readLog(lines);
    eq([h.counts.skipped, h.counts.repeats], [0, 0]);
    eq([...new Set(h.asks.map((a) => a.layer))].sort(), ['capital', 'city', 'location']);
    ok(lines.some((l) => l.type === 'place') && lines.some((l) => l.capital) && lines.some((l) => l.layer === 'city' && l.at),
       'no placing, named capital or city spot');
    ok(h.asks.every((a) => world.byId.has(a.target) || world.capitalById.has(a.target) || world.cityById.has(a.target)), 'a target the set lacks');
    eq([...new Set(readLog(fakeLog(us, { seed: 3, days: 30 })).asks.map((a) => a.layer))].sort(), ['capital', 'location']);
  });
  test('byPlace: "clicked when another was asked" is by what answers the target (a capital\'s country)', () => {
    const h = readLog([
      logLine({ layer: 'capital', target: 'KEN', clicked: 'ZAF', correct: false, attempt: 1 }),
      logLine({ layer: 'capital', target: 'KEN', clicked: 'KEN', attempt: 2 }),
    ]);
    const caps = world.capitalTargets.filter((t) => t.answer === 'ZAF' || t.answer === 'KEN');
    const stats = byPlace(h.asks, caps, { answerOf: (id) => id.split('~')[0] });
    eq([stats.get('ZAF').clickedFor, stats.get('ZAF~cape-town').clickedFor, stats.get('KEN').clickedInstead],
       [[{ id: 'KEN', n: 1 }], [{ id: 'KEN', n: 1 }], [{ id: 'ZAF', n: 1 }]]);
  });
});

group('capitals: a round on the game page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const geo = () => frame.contentWindow.geo;
  const target = () => geo().round.queue[geo().round.index];
  const saved = [];
  async function openGame() {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = '../index.html';
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !frame.contentWindow?.geo; i++) await wait(50);
    ok(geo(), 'the game did not start');
    const store = geo().store;
    const real = store.save.bind(store);
    store.save = (line) => { saved.push(line); return real(line); };
  }
  const start = async (scope, ids, mode, qtype = 'locate') => {
    geo().startRound(scope, ids && ids.map((id) => world.byId.get(id)), mode, qtype, 'capital');
    await wait(60);
  };
  // A click at a screen point of the main map, through real hit-testing.
  function clickAt([x, y]) {
    const r = $f('#map').getBoundingClientRect();
    const el = doc().elementFromPoint(r.left + x, r.top + y);
    el.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: r.left + x, clientY: r.top + y }));
    return el;
  }
  const capAt = (id) => geo().map.project(world.layers.capital.places[id].at);
  function type(text) {
    $f('#answer').value = text;
    $f('#answer').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }

  test('the menu has Countries | Capitals, remembered (saved since 2026-11-27: no "not saved" note); Capitals hides Click | Type', async () => {
    await openGame();
    $f('[data-what="capital"]').click();
    eq(frame.contentWindow.localStorage.getItem('atlas-cognita.layer'), 'capital');
    eq([$f('#menu-unsaved').hidden, $f('#menu-q').hidden, $f('#menu-what .dd-name').textContent], [true, true, 'Capitals']);
    $f('[data-what="location"]').click();
    eq([$f('#menu-unsaved').hidden, $f('#menu-q').hidden], [true, false]);
  });
  test('Easy: every capital is marked, the capital is named, and you click its country (on the dot too)', async () => {
    await start('europe', ['FRA', 'DEU', 'ESP'], 'easy', 'name');   // the mode decides: Easy clicks
    eq(geo().round.question.id, 'locate');
    eq(doc().querySelectorAll('#map .point').length, placesInScope(world, 'europe', 'capital').length);   // The Hague too
    const t = target();
    eq($f('#prompt').textContent, `${world.layers.capital.places[t.id].name}: click its country`);
    eq($f('#mode-tag').textContent, 'Capitals · Easy');
    ok(clickAt(capAt(t.id)).closest(`[data-id="${t.id}"]`), 'the click on the capital did not reach its country');
    eq(geo().round.results[t.id], 1);
    const u = target();
    const other = ['FRA', 'DEU', 'ESP'].find((id) => id !== u.id && !(id in geo().round.results));
    clickAt(geo().map.project(world.byId.get(other).anchor));
    eq([geo().round.attempt, geo().round.wrongFor[other]], [2, [u.id]]);
    ok($f('#feedback').textContent.includes(world.byId.get(other).name), $f('#feedback').textContent);
  });
  test('Easy: hovering a country grows its capital; in Normal the asked country looks hovered and its capital is blue', async () => {
    const W = frame.contentWindow;
    await start('europe', ['FRA', 'DEU', 'ESP'], 'easy');
    const r = $f('#map').getBoundingClientRect();
    const [x, y] = geo().map.project(world.byId.get('POL').anchor);
    doc().elementFromPoint(r.left + x, r.top + y).dispatchEvent(new W.MouseEvent('mouseover', { bubbles: true }));
    ok($f('#map .point[data-id="POL"]').classList.contains('hovered'), 'the capital is not marked as hovered');
    const mark = $f('#map .point[data-id="POL"] .mark');
    mark.style.transition = 'none';   // it grows over 90 ms, which a hidden tab may never play
    const big = W.getComputedStyle(doc().documentElement).getPropertyValue('--map-point-big').trim();
    eq(W.getComputedStyle(mark).transform, `matrix(${big}, 0, 0, ${big}, 0, 0)`);
    mark.style.transition = '';
    $f('#map').dispatchEvent(new W.MouseEvent('mouseleave'));
    ok(!$f('#map .point[data-id="POL"]').classList.contains('hovered'), 'still marked after the mouse left');
    await start('europe', ['POL'], 'normal');
    const hover = W.getComputedStyle(doc().documentElement).getPropertyValue('--map-land-hover').trim();
    const probe = doc().createElement('div');
    probe.style.color = hover;
    doc().body.append(probe);
    eq(W.getComputedStyle($f('#map path.place[data-id="POL"]')).fill, W.getComputedStyle(probe).color);
    probe.remove();
    const cap = W.getComputedStyle($f('#map .point[data-id="POL"] .mark'));
    const other = W.getComputedStyle($f('#map .point[data-id="DEU"] .mark'));
    ok(cap.fill !== other.fill && cap.stroke === 'rgb(255, 255, 255)', `${cap.fill} ${cap.stroke}`);
  });
  test('Easy: tiny countries keep their click areas under the capitals', async () => {
    await start('europe', ['VAT', 'MCO', 'SMR', 'LIE'], 'easy');
    const missed = [];
    for (const id of ['MCO', 'SMR', 'LIE']) {
      const r = $f('#map').getBoundingClientRect();
      const [x, y] = geo().map.project(world.byId.get(id).anchor);
      if (doc().elementFromPoint(r.left + x, r.top + y)?.closest('[data-id]')?.getAttribute('data-id') !== id) missed.push(id);
    }
    eq(missed, []);
    eq([...doc().querySelectorAll('#map .dot .mark')].filter((c) => getComputedStyle(c).display !== 'none').length, 0);
  });
  test('no close-up panels any more (2026-11-27): a capitals round has its region\'s island panels only', async () => {
    for (const scope of ['europe', 'africa', 'asia', 'world', 'north-america']) {
      await start(scope, null, 'easy');
      eq(doc().querySelectorAll('.island-panel').length, panelsOf(world, scope, 'location').filter((d) => !d.inset).length);
    }
  });
  test('capitals on top of each other are nudged apart: Rome and the Vatican on the Europe map (2026-11-27)', async () => {
    await start('europe', ['ITA', 'VAT', 'FRA'], 'easy');
    const centre = (id) => { const b = $f(`#map .point[data-id="${id}"] .mark`).getBBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const [a, v] = [centre('ITA'), centre('VAT')];
    ok(Math.hypot(a[0] - v[0], a[1] - v[1]) >= MAP_SETTINGS.pointSpreadPx - 0.2, 'Rome and the Vatican still touch');
    const p = $f('#map .point[data-id="FRA"] .mark').getBBox();   // Paris, with room, stays on its spot
    const [px, py] = geo().map.project(world.layers.capital.places.FRA.at);
    ok(Math.hypot(p.x + p.width / 2 - px, p.y + p.height / 2 - py) < 0.5, 'Paris moved');
  });
  test('Normal: the country is shown with every capital marked; type the capital', async () => {
    await start('asia', ['KWT', 'JPN'], 'normal');
    const t = target();
    const other = t.id === 'KWT' ? 'JPN' : 'KWT';
    eq([$f('#prompt').textContent, Boolean($f('#map circle.pin')), Boolean($f(`#map .place.asked[data-id="${t.id}"]`))],
       ['Name this capital', false, true]);
    eq(doc().querySelectorAll('#map .point').length, placesInScope(world, 'asia', 'capital').length);
    eq(doc().documentElement.dataset.map, undefined);
    type(world.byId.get(t.id).name);
    eq($f('#feedback').textContent, "That's the country: name its capital.");
    type(world.layers.capital.places[other].name);
    eq([geo().round.phase, geo().round.wrongFor[other]], ['revealed', [t.id]]);
    type(world.layers.capital.places[t.id].name);
    type(world.layers.capital.places[other].name);
    await wait(50);
    ok($f('#misses').textContent.includes('typed for ' + world.layers.capital.places[t.id].name), $f('#misses').textContent);
  });
  test('Hard: borders, the country shown, no capitals; type it, then place it (too far is a miss)', async () => {
    await start('africa', ['KEN', 'NGA'], 'hard');
    eq([doc().documentElement.dataset.map, doc().querySelectorAll('#map .point').length], [undefined, 0]);
    const t = target();
    const name = world.layers.capital.places[t.id].name;
    type(name);
    eq([geo().round.step, $f('#prompt').textContent, $f('#answer').disabled, doc().body.hasAttribute('data-placing')],
       ['place', `Where is ${name}? Click it.`, true, true]);
    eq([...doc().querySelectorAll('#map .point .mark')].filter((c) => getComputedStyle(c).display !== 'none').length, 0);
    clickAt(geo().map.project([15, 22]));   // the Sahara, far from it
    const ev = geo().round.history.at(-1).event;
    eq([ev.step, ev.clicked, ev.at.length, geo().round.phase, geo().round.results[t.id]], ['place', null, 2, 'revealed', 0]);
    ok($f('#feedback').textContent.includes(`${name} is here`), $f('#feedback').textContent);
    ok(getComputedStyle($f(`#map .point[data-id="${t.id}"] .mark`)).display !== 'none', 'the capital is not shown');
    clickAt(capAt(t.id));                   // on the shown capital: go on
    const u = target();
    eq([geo().round.index, geo().round.step, $f('#answer').disabled], [1, 'answer', false]);
    type(world.layers.capital.places[u.id].name);
    const [x, y] = capAt(u.id);
    clickAt([x + 5, y]);   // within 6 px
    await wait(50);
    eq(geo().round.results[u.id], 1);
    eq(doc().querySelectorAll('#map .point').length, 2);   // the end screen shows both, coloured
  });
  test('a capitals round reaches the log (saved since 2026-11-27)', async () => {
    ok(saved.filter((l) => l.layer === 'capital').length > 0, 'no capitals lines saved');
    frame.remove();
  });
});

// ----- storage keys: geo-trainer.* -> atlas-cognita.* (the rename, 2026-11-25) -----

group('storage keys after the rename', () => {
  // A stand-in for localStorage, so the real one isn't touched.
  const fakeStore = (entries) => {
    const m = new Map(Object.entries(entries));
    return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
             getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)),
             removeItem: (k) => m.delete(k), dump: () => Object.fromEntries(m) };
  };
  test('old keys move to their new names and are removed; a new key already set wins; sketches keep theirs', () => {
    const st = fakeStore({
      'geo-trainer.settings': '{"theme":"dark","outlines":false}', 'geo-trainer.difficulty': 'hard',
      'geo-trainer.layer': 'city', 'atlas-cognita.layer': 'capital', 'geo-trainer.sketch-islands': 'x', other: 'y',
    });
    eq(moveOldKeys(st), 3);   // settings, difficulty, layer (the sketch's stays)
    eq(st.dump(), {
      'atlas-cognita.layer': 'capital', 'geo-trainer.sketch-islands': 'x', other: 'y',
      'atlas-cognita.settings': '{"theme":"dark","outlines":false}', 'atlas-cognita.difficulty': 'hard',
    });
    eq(moveOldKeys(st), 0);   // nothing left to move
  });
  test('a storage that throws (blocked) moves nothing and does not break', () => {
    eq(moveOldKeys({ get length() { throw new Error('blocked'); } }), 0);
  });
});

// ----- capitals: several per country (Tyler, 2026-11-25) -----

group('capitals: several per country', () => {
  test('six countries have several capitals, each with a role; Israel has one', () => {
    const several = Object.entries(world.layers.capital.places).filter(([, c]) => c.also?.length).map(([id]) => id).sort();
    eq(several, ['BOL', 'LKA', 'NLD', 'PSE', 'SWZ', 'ZAF']);
    eq(capitalsOf(world, 'ZAF').map((c) => [c.name, c.role]),
       [['Pretoria', 'executive'], ['Cape Town', 'legislative'], ['Bloemfontein', 'judicial']]);
    eq(capitalsOf(world, 'NLD').map((c) => c.name), ['Amsterdam', 'The Hague']);
    eq(capitalsOf(world, 'ISR').map((c) => c.name), ['Jerusalem']);
    eq(placesInScope(world, 'africa', 'capital').filter((t) => t.answer === 'ZAF').map((t) => t.id),
       ['ZAF', 'ZAF~cape-town', 'ZAF~bloemfontein']);
  });
  test('typed: any capital not named yet counts; one named already is "done"', () => {
    const n = createCapitalNames(world);
    eq(n.match('Cape Town', 'ZAF'), { kind: 'right', id: 'ZAF', capital: 1, typo: false });
    eq(n.match('Cape Town', 'ZAF', { allowed: [0, 2] }), { kind: 'done', id: 'ZAF', capital: 1 });
    eq(n.match('Pretoria', 'ZAF', { allowed: [0, 2] }).kind, 'right');
    eq(n.match('The Hague', 'NLD').capital, 1);
  });
  test('Easy: a click on a country answers each of its capitals; it locks once all are answered', () => {
    const inAfrica = placesInScope(world, 'africa', 'capital');
    const asks = [...inAfrica.filter((t) => t.answer === 'ZAF'), ...inAfrica.filter((t) => t.answer === 'KEN')];   // in this order
    const r = newRound({ id: 'r-1', scope: 'test', targets: asks, question: CAPITAL_QUESTIONS.locate,
                         now: 0, mode: 'easy', settings: { shuffle: false } });
    eq(click(r, 'ZAF', 10).kind, 'correct');           // Pretoria
    eq(lockedPlaces(r), []);                            // two more to go
    eq(click(r, 'ZAF', 20).kind, 'correct');           // Cape Town
    eq(click(r, 'ZAF', 30).kind, 'correct');           // Bloemfontein
    eq(lockedPlaces(r), ['ZAF']);
    eq(click(r, 'ZAF', 40).kind, 'ignored');           // now locked
    eq(click(r, 'KEN', 50).kind, 'correct');
  });
});

group('capitals: several per country on the game page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const geo = () => frame.contentWindow.geo;
  const target = () => geo().round.queue[geo().round.index];
  function clickAt([x, y]) {
    const r = $f('#map').getBoundingClientRect();
    const el = doc().elementFromPoint(r.left + x, r.top + y);
    el.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: r.left + x, clientY: r.top + y }));
  }
  function type(text) {
    $f('#answer').value = text;
    $f('#answer').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }
  const zaf = () => world.capitalTargets.filter((t) => t.answer === 'ZAF');
  const zafLines = [];
  const start = async (mode) => {
    geo().startRound('africa', zaf(), mode, null, 'capital');
    await wait(60);
  };

  test('Easy: each capital is its own question, all answered by South Africa, the feedback naming its role', async () => {
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = '../index.html?set=world';
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !frame.contentWindow?.geo; i++) await wait(50);
    ok(geo(), 'the game did not start');
    const store = geo().store;
    const real = store.save.bind(store);
    store.save = (line) => { zafLines.push(line); return real(line); };
    await start('easy');
    eq(geo().round.queue.length, 3);
    const t = target();
    eq($f('#prompt').textContent, `${t.capital.name}: click its country`);
    clickAt(geo().map.project(world.byId.get('ZAF').anchor));
    ok($f('#feedback').textContent.startsWith(`Right: ${t.capital.name} is South Africa's ${t.capital.role} capital`), $f('#feedback').textContent);
  });
  test('Hard: name any capital and place it, then the others; one named already is not counted', async () => {
    await start('hard');
    eq($f('#prompt').textContent, "Name one of this country's three capitals");
    type('Cape Town');
    eq([geo().round.step, $f('#prompt').textContent], ['place', 'Where is Cape Town? Click it.']);
    clickAt(geo().map.project([18.433, -33.9181]));
    eq([geo().round.index, $f('#prompt').textContent], [1, 'Name one of its other two capitals']);
    type('Cape Town');
    eq([$f('#feedback').textContent, geo().round.attempt], ['Cape Town is done: name another.', 1]);
    type('Pretoria');
    clickAt(geo().map.project([28.2275, -25.705]));
    eq($f('#prompt').textContent, 'Name its other capital');
    type('Bloemfontein');
    clickAt(geo().map.project([26.2299, -29.12]));
    await wait(50);
    eq([geo().round.phase, Object.values(geo().round.results)], ['done', [1, 1, 1]]);
    // The log (2026-11-27): each line says which capital it ended up about,
    // a placing click is a "place" line, and the reader counts each capital
    // once, under the one named.
    const round = geo().round.id;
    const lines = zafLines.filter((l) => l.round === round);
    eq(lines.map((l) => [l.type, l.target, l.capital ?? null]), [
      ['answer', 'ZAF', 'ZAF~cape-town'], ['place', 'ZAF', 'ZAF~cape-town'],
      ['answer', 'ZAF~cape-town', 'ZAF'], ['place', 'ZAF~cape-town', 'ZAF'],
      ['answer', 'ZAF~bloemfontein', null], ['place', 'ZAF~bloemfontein', null]]);
    const asks = readLog(lines).asks;
    eq(asks.map((a) => [a.target, a.result, a.placed, a.firstTry]).sort(), [
      ['ZAF', 1, true, true], ['ZAF~bloemfontein', 1, true, true], ['ZAF~cape-town', 1, true, true]]);
    frame.remove();
  });
});

// ----- run them all and show the results -----

// ----- US states (2026-11-22) -----

const us = await loadSet('us');

group('US states: data', () => {
  test('51 askable places (50 states and D.C.), ids unique, every place with a shape', () => {
    const askable = us.places.filter((p) => p.askable);
    eq(askable.length, 51);
    ok(askable.every((p) => /^US-[A-Z]{2}$/.test(p.id)), 'an id is not US-XX');
    ok(us.byId.get('US-DC')?.askable, 'D.C. is not asked');
    eq(new Set(us.places.map((p) => p.id)).size, us.places.length);
    const shapeIds = new Set(us.shapes.features.map((f) => f.id));
    eq(us.places.filter((p) => !shapeIds.has(p.id)).map((p) => p.id), []);
  });
  test('one scope with every state; the neighbours are drawn but never asked', () => {
    eq(us.scopes.map((s) => s.id), ['all']);
    eq(placesInScope(us, 'all').length, 51);
    eq(['CAN', 'MEX', 'RUS'].map((id) => us.byId.get(id)?.askable), [false, false, false]);
  });
  test('the set calls its places states, and names its regions', () => {
    eq([us.noun.one, us.noun.many, world.noun.one], ['state', 'states', 'country']);
    eq(us.regionNames.south, 'South');
  });
  test("each state's pins are on it", () => {
    const f = new Map(us.shapes.features.map((x) => [x.id, x]));
    const off = Object.entries(us.pins).filter(([id, p]) => !p.points.every((q) => d3.geoContains(f.get(id), [q[0], q[1]])));
    eq([Object.keys(us.pins).length, off.map(([id]) => id)], [51, []]);
  });
  test("typing: state names and D.C.'s other names count", () => {
    const n = createNames(us.places);
    eq(n.match('new hampshire', 'US-NH').kind, 'right');
    eq(n.match('Washington DC', 'US-DC').kind, 'right');
    eq(n.match('District of Columbia', 'US-DC').kind, 'right');
    eq(n.match('Washington', 'US-DC'), { kind: 'other', id: 'US-WA' });
  });
});

group('US states: the map and the insets', () => {
  test('Alaska and Hawaii are drawn only in insets, not on the main map', () => {
    eq(drawnElsewhere(us), ['US-AK', 'US-HI']);
    const ids = mainShapes(us).features.map((f) => f.id);
    ok(!ids.includes('US-AK') && !ids.includes('US-HI') && ids.includes('US-TX'), 'wrong shapes on the main map');
    ok(mainShapes(world) === world.shapes, 'the world map lost shapes');
  });
  test(`every state on the main map is on screen with a target of at least ${MAP_SETTINGS.minTargetPx}px`, () => {
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:-5000px;top:0;width:1024px;height:700px';  // as #stage
    stage.after(box);
    try {
      const m = createMap(box, { places: us.places, shapes: mainShapes(us) });
      m.setView(us.scopes[0]);
      const asked = m.clickTargets().filter((t) => us.byId.get(t.id).askable);
      const bad = asked.filter((t) => !t.onScreen || t.size < MAP_SETTINGS.minTargetPx).map((t) => `${t.id} ${t.via} ${t.size.toFixed(1)}px`);
      eq([asked.length, bad], [49, []]);
    } finally { box.remove(); }
  });
  test('the set comes from ?set=, else the one picked last, else World', () => {
    const before = localStorage.getItem('atlas-cognita.set');
    try {
      eq(SETS.map((s) => s.id), ['world', 'us']);
      localStorage.removeItem('atlas-cognita.set');
      eq([chosenSet(''), chosenSet('?set=us')], ['world', 'us']);
      rememberSet('us');
      eq([chosenSet(''), chosenSet('?set=world')], ['us', 'world']);
      localStorage.setItem('atlas-cognita.set', 'no-such-set');
      eq(chosenSet(''), 'world');
    } finally {
      if (before === null) localStorage.removeItem('atlas-cognita.set'); else localStorage.setItem('atlas-cognita.set', before);
    }
  });
});

group('US states: capitals', () => {
  const caps = us.layers.capital?.places || {};
  test('every state has a capital, D.C. none; capitals rounds ask the 50 states', () => {
    eq([Object.keys(caps).length, 'US-DC' in caps], [50, false]);
    eq(placesInScope(us, 'all', 'capital').length, 50);
    eq([caps['US-TX'].name, caps['US-MN'].name, caps['US-AK'].name], ['Austin', 'Saint Paul', 'Juneau']);
  });
  test('each capital is on its state, or within 5 km of it (a coast drawn at 1:50m)', () => {
    const f = new Map(us.shapes.features.map((x) => [x.id, x]));
    const corners = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat(2);
    const off = Object.entries(caps).filter(([id, c]) => !d3.geoContains(f.get(id), c.at)
      && !corners(f.get(id).geometry).some((pt) => d3.geoDistance(pt, c.at) * 6371 < 5));
    eq(off.map(([id]) => id), []);
  });
  test('typing: "St Paul" is Saint Paul; another state\'s capital is "other"', () => {
    const n = createCapitalNames(us);
    eq(n.match('St Paul', 'US-MN').kind, 'right');
    eq(n.match('Columbus', 'US-SC'), { kind: 'other', id: 'US-OH', capital: 0 });
  });
});

group('US states: a round on the game page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const geo = () => frame.contentWindow.geo;
  async function openPage(src, ready) {
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = src;
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !ready(); i++) await wait(50);
  }
  async function openGame() {
    await openPage('../index.html?set=us', () => frame.contentWindow?.geo);
    ok(geo(), 'the game did not start');
  }
  // Click somewhere drawn for place `id` inside `root`, through real hit testing.
  function clickOn(root, id) {
    const W = frame.contentWindow;
    for (const el of root.querySelectorAll(`[data-id="${id}"]`)) {
      const r = el.getBoundingClientRect();
      for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
        const x = r.left + (r.width * i) / 20, y = r.top + (r.height * j) / 20;
        const hit = doc().elementFromPoint(x, y);
        if (hit?.closest('[data-id]')?.getAttribute('data-id') !== id || !root.contains(hit)) continue;
        hit.dispatchEvent(new W.MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
        return true;
      }
    }
    return false;
  }

  test('the menu picks the United States, under North America; worded for states; no insets on the menu', async () => {
    await openGame();
    try {
      for (let i = 0; i < 60 && !$f('[data-where="world:north-america"]'); i++) await wait(50);   // World loads behind
      eq([$f('[data-where="us:all"]').getAttribute('aria-pressed'), $f('[data-where="us:all"]').closest('.kids') !== null],
         ['true', true]);
      ok($f('[data-where="world:north-america"]').getAttribute('aria-expanded') === 'true', 'North America is not open');
      eq($f('#menu-what .dd-name').textContent, 'States');
      // Cities: greyed for the United States, but a click picks it in World's North America (2026-11-27).
      eq([$f('[data-what="city"]').classList.contains('unavail'), $f('[data-what="city"]').disabled], [true, false]);
      eq(doc().querySelectorAll('.island-panel').length, 0);   // the menu shows its preview instead
    } finally { frame.remove(); }
  });
  test('the menu: a greyed quiz picks a place that has it, a greyed place picks Countries there (2026-11-27)', async () => {
    await openGame();
    const before = { layer: localStorage.getItem('atlas-cognita.layer'), where: localStorage.getItem('atlas-cognita.where') };
    try {
      for (let i = 0; i < 60 && !$f('[data-where="world:north-america"]'); i++) await wait(50);   // World loads behind
      $f('[data-what="city"]').click();
      await wait(30);
      eq([geo().menu.where, $f('#menu-what .dd-name').textContent], [{ set: 'world', scope: 'north-america' }, 'Cities']);
      const usRow = $f('[data-where="us:all"]');
      eq([usRow.classList.contains('unavail'), usRow.disabled], [true, false]);
      usRow.click();
      await wait(30);
      eq([geo().menu.where, $f('#menu-what .dd-name').textContent], [{ set: 'us', scope: 'all' }, 'States']);
    } finally {
      frame.remove();
      for (const [k, v] of Object.entries(before)) {   // the next run's menu tests start where this one found them
        if (v === null) localStorage.removeItem('atlas-cognita.' + k); else localStorage.setItem('atlas-cognita.' + k, v);
      }
    }
  });
  test('Alaska and Hawaii are answered in their insets, which [I] does not hide', async () => {
    await openGame();
    try {
      geo().startRound('all', ['US-AK', 'US-HI'].map((id) => us.byId.get(id)), 'normal', 'locate');
      await wait(80);
      eq([doc().querySelectorAll('.island-panel').length, $f('#panels-toggle').hidden], [2, true]);
      doc().dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'i', ctrlKey: true, bubbles: true }));
      await wait(30);
      eq(doc().querySelectorAll('.island-panel').length, 2);
      for (let k = 0; k < 2; k++) {
        const id = geo().round.queue[geo().round.index].id;
        ok(clickOn($f('#panels'), id), `${id} could not be clicked in its inset`);
        await wait(30);
      }
      eq([geo().round.phase, $f('#score').textContent], ['done', '100%']);
    } finally { frame.remove(); }
  });
  test('typing: "Name this state", answered by name', async () => {
    await openGame();
    try {
      geo().startRound('all', ['US-RI', 'US-DC'].map((id) => us.byId.get(id)), 'normal', 'name');
      await wait(80);
      eq($f('#prompt').textContent, 'Name this state');
      for (let k = 0; k < 2; k++) {
        const box = $f('#answer');
        box.value = geo().round.queue[geo().round.index].id === 'US-DC' ? 'DC' : 'Rhode Island';
        box.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await wait(30);
      }
      eq([geo().round.phase, $f('#score').textContent], ['done', '100%']);
    } finally { frame.remove(); }
  });
  test('capitals: the menu counts 50; Easy asks "Austin: click its state", answered in the insets too', async () => {
    await openGame();
    try {
      $f('[data-what="capital"]').click();
      eq($f('[data-where="us:all"] .count').textContent, '50');
      $f('[data-what="location"]').click();
      eq($f('[data-where="us:all"] .count').textContent, '51');
      geo().startRound('all', ['US-TX', 'US-AK', 'US-HI'].map((id) => us.byId.get(id)), 'easy', 'locate', 'capital');
      await wait(80);
      for (let k = 0; k < 3; k++) {
        const id = geo().round.queue[geo().round.index].id;
        if (id === 'US-TX') eq($f('#prompt').textContent, 'Austin: click its state');
        ok(clickOn(id === 'US-TX' ? $f('#map') : $f('#panels'), id), `${id} could not be clicked`);
        await wait(30);
      }
      eq([geo().round.phase, $f('#score').textContent, $f('#mode-tag').textContent], ['done', '100%', 'Capitals · Easy']);
    } finally { frame.remove(); localStorage.removeItem('atlas-cognita.layer'); }
  });
  test('Canada and Mexico are only backdrop: a click on them does nothing, in Easy and Hard', async () => {
    await openGame();
    try {
      for (const mode of ['easy', 'hard']) {
        geo().startRound('all', [us.byId.get('US-TX'), us.byId.get('US-ME')], mode, 'locate', 'location');
        await wait(80);
        for (const [id, lonLat] of [['CAN', [-100, 51]], ['MEX', [-102.3, 23.9]]]) {   // on screen (Canada's label point is not)
          const xy = geo().map.project(lonLat);
          const r = $f('#map').getBoundingClientRect();
          const [cx, cy] = [r.left + xy[0], r.top + xy[1]];
          const hit = doc().elementFromPoint(cx, cy);
          eq(hit?.closest('[data-id]')?.dataset.id, id);   // the click really lands on it
          hit.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: cx, clientY: cy }));
          await wait(20);
          eq([mode, id, geo().round.attempt, geo().round.history.length], [mode, id, 1, 0]);
          eq(frame.contentWindow.getComputedStyle(hit).cursor, 'default');
        }
      }
    } finally { frame.remove(); }
  });
  test('placing in an inset counts as near as on the main map (not the islands\' 14 px)', async () => {
    await openGame();
    try {
      geo().startRound('all', [us.byId.get('US-AK')], 'hard', 'name', 'capital');
      await wait(80);
      const box = $f('#answer');
      box.value = 'Juneau';
      box.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await wait(30);
      const spot = us.layers.capital.places['US-AK'].at;
      const p = geo().panels.panels.find((q) => q.ids.has('US-AK') && q.map.baseXY(spot)[0] > 0);
      const reach = Math.max(6, 75 / p.map.kmPerPx(spot));
      const off = reach + 3;
      ok(off < 14, `the main map's reach here is ${reach} px: this test can't tell it from 14`);
      const [x0, y0] = p.map.baseXY(spot);
      const r = p.el.querySelector('.panel-map').getBoundingClientRect();
      const [cx, cy] = [r.left + x0, r.top + y0 + off];
      const hit = doc().elementFromPoint(cx, cy);
      ok(p.el.contains(hit), 'the spot is not in the inset');
      hit.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: cx, clientY: cy }));
      await wait(30);
      eq(geo().round.results[geo().round.queue[0].id], 0);
    } finally { frame.remove(); }
  });
  test('capitals Hard: type Juneau, then place it in the Alaska inset', async () => {
    await openGame();
    try {
      geo().startRound('all', [us.byId.get('US-AK')], 'hard', 'name', 'capital');
      await wait(80);
      const box = $f('#answer');
      box.value = 'Juneau';
      box.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await wait(30);
      eq([geo().round.step, $f('#prompt').textContent], ['place', 'Where is Juneau? Click it.']);
      const p = geo().panels.panels.find((q) => q.ids.has('US-AK') && q.map.baseXY(us.layers.capital.places['US-AK'].at)[0] > 0);
      const [x0, y0] = p.map.baseXY(us.layers.capital.places['US-AK'].at);
      const r = p.el.querySelector('.panel-map').getBoundingClientRect();
      const hit = doc().elementFromPoint(r.left + x0, r.top + y0);
      ok(p.el.contains(hit), 'the spot is not in the inset');
      hit.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: r.left + x0, clientY: r.top + y0 }));
      await wait(30);
      eq([geo().round.phase, $f('#score').textContent], ['done', '100%']);
    } finally { frame.remove(); }
  });
  test('the stats page shows the US set, with the insets', async () => {
    await openPage('../stats.html?set=us', () => frame.contentWindow?.geoStats);
    try {
      const g = frame.contentWindow.geoStats;
      ok(g, 'the stats page did not start');
      eq([g.set.id, g.state.scope, doc().querySelectorAll('.island-panel').length], ['us', 'all', 2]);
    } finally { frame.remove(); }
  });
  test('the stats page opens on World; the United States is reached from North America in the region list (2026-11-27)', async () => {
    const before = localStorage.getItem('atlas-cognita.set');
    localStorage.setItem('atlas-cognita.set', 'us');  // the menu last played the US: the stats page still opens on World
    await openPage('../stats.html', () => frame.contentWindow?.geoStats);
    try {
      let g = frame.contentWindow.geoStats;
      eq([g.set.id, g.worldScopes.length > 1], ['world', true]);
      $f('#col-region').click();
      await wait(20);
      const keys = () => [...doc().querySelectorAll('#list-region button')].map((b) => b.dataset.key);
      ok(!keys().includes('us:all'), 'United States shows before North America is opened');
      $f('#list-region [data-key="world:north-america"] .chev').click();
      await wait(20);
      eq([keys().indexOf('us:all') === keys().indexOf('world:north-america') + 1, $f('#list-region').hidden], [true, false]);
      $f('#list-region [data-key="us:all"]').click();
      for (let i = 0; i < 100 && frame.contentWindow?.geoStats?.set?.id !== 'us'; i++) await wait(50);
      g = frame.contentWindow.geoStats;
      eq([g?.set.id, $f('#col-title').textContent, frame.contentWindow.location.search], ['us', 'United States', '?set=us']);
    } finally {
      frame.remove();
      if (before === null) localStorage.removeItem('atlas-cognita.set'); else localStorage.setItem('atlas-cognita.set', before);
      try { localStorage.removeItem('atlas-cognita.stats'); localStorage.removeItem('atlas-cognita.stats.us'); } catch { /* not remembered */ }
    }
  });
  test('the stats page: What and the view as dropdowns; region, time and filters (Click | Type in them) as lists (2026-11-27)', async () => {
    try { localStorage.removeItem('atlas-cognita.stats'); } catch { /* not remembered */ }
    await openPage('../stats.html?set=world', () => frame.contentWindow?.geoStats);
    try {
      const g = frame.contentWindow.geoStats;
      ok(g, 'the stats page did not start');
      const opener = { what: '#dd-what .dd-trigger', view: '#dd-view .dd-trigger', region: '#col-region', time: '#col-time', filter: '#col-filter' };
      const list = { what: '#dd-what .dd-list', view: '#dd-view .dd-list', region: '#list-region', time: '#list-time', filter: '#list-filter' };
      const open = async (name) => { $f(opener[name]).click(); await wait(20); };
      const items = (name) => [...doc().querySelectorAll(`${list[name]} button`)];
      const pickIn = async (name, key) => { items(name).find((b) => b.dataset.key === key).click(); await wait(30); };
      // The bar: What and the view; the region's name and three icon buttons under it.
      eq([...doc().querySelectorAll('#col-top .dd')].map((d) => d.id), ['dd-what', 'dd-view']);
      eq([$f('#col-title').textContent, [...doc().querySelectorAll('#col-head button.icon')].map((b) => b.id)],
        ['World', ['col-region', 'col-time', 'col-filter']]);
      // What: every quiz World has; all but Flags can be picked (2026-11-27).
      await open('what');
      eq(items('what').map((b) => [b.dataset.key, b.disabled]),
        [['location', false], ['capital', false], ['flag', true], ['city', false]]);
      await open('what');
      // The view: a pick shuts the list.
      await open('view');
      await pickIn('view', 'speed');
      eq([g.state.view, $f('#dd-view .dd-name').textContent, $f(list.view).hidden], ['speed', 'Speed', true]);
      // The region, from the globe.
      await open('region');
      eq($f(list.region).hidden, false);
      await pickIn('region', 'world:europe');
      eq([g.state.scope, $f('#col-title').textContent, $f(list.region).hidden], ['europe', 'Europe', true]);
      // The time, from the clock: a pick shuts the list.
      await open('time');
      eq(items('time').map((b) => b.dataset.key), ['range-all', 'range-year', 'range-3m', 'range-month', 'range-week', 'range-today']);
      await pickIn('time', 'range-week');
      eq([g.state.range, $f(list.time).hidden, $f('#col-time').classList.contains('on'), $f('#col-filter').classList.contains('on')], ['week', true, true, false]);
      await open('time');
      await pickIn('time', 'range-all');
      // The filters: Click | Type and the modes, no "first ask of the day";
      // the list stays open while picking.
      await open('filter');
      eq([...doc().querySelectorAll('#list-filter .dd-cap')].map((c) => c.textContent), ['Question', 'Modes']);
      ok(!/first ask/i.test($f(list.filter).textContent), 'first ask of the day is still a filter');
      // Click and Type are ticks, like the modes: either or both, one at least.
      // A fresh start has both, and Easy and Normal (Tyler, 2026-11-27).
      eq([g.state.qtypes, g.filterArgs().qtype, g.state.modes, $f('#col-filter').classList.contains('on')],
        [['locate', 'name'], ['locate', 'name'], ['easy', 'normal'], false]);
      eq($f('#col-on').textContent, 'Click/Type · Easy/Normal');
      await pickIn('filter', 'q-locate');
      eq([g.state.qtypes, g.cur.asks.every((a) => a.qtype === 'name'), $f(list.filter).hidden], [['name'], true, false]);
      await pickIn('filter', 'q-name');
      eq(g.state.qtypes, ['name']);
      await pickIn('filter', 'mode-easy');
      eq([g.state.modes, $f(list.filter).hidden, $f('#col-filter').classList.contains('on'), $f('#col-filter').title],
        [['normal'], false, true, 'Filters: typed answers · Normal only']);
      eq($f('#col-on').textContent, 'Type · Normal');
      // A click outside shuts it.
      $f('#level').click();
      await wait(20);
      eq($f(list.filter).hidden, true);
    } finally {
      frame.remove();
      try { localStorage.removeItem('atlas-cognita.stats'); } catch { /* not remembered */ }
    }
  });
  const clearStats = () => { try { localStorage.removeItem('atlas-cognita.stats'); localStorage.removeItem('atlas-cognita.stats.us'); } catch { /* not remembered */ } };
  test('the stats page with ?fake shows made-up play and never asks for the log (2026-11-27)', async () => {
    await openPage('../stats.html?set=world&fake&seed=2&days=20', () => frame.contentWindow?.geoStats);
    try {
      const g = frame.contentWindow.geoStats;
      ok(g.history.asks.length > 0, 'no made-up asks');
      ok($f('#fake-badge'), 'no "Made-up data" badge');
      const asked = frame.contentWindow.performance.getEntriesByType('resource').map((e) => e.name);
      ok(!asked.some((u) => u.includes('/api/log')), 'the log was read');
    } finally { frame.remove(); try { localStorage.removeItem('atlas-cognita.stats.fake'); } catch { /* not remembered */ } }
  });
  test('the stats page, Capitals: each country filled with its capitals pooled, each capital\'s dot its own; the modes stand for Click | Type (2026-11-27)', async () => {
    clearStats();
    await openPage('../stats.html?set=world', () => frame.contentWindow?.geoStats);
    try {
      const g = frame.contentWindow.geoStats;
      g.setLayer('capital');
      await wait(60);
      eq([doc().documentElement.dataset.layer, g.state.layer, g.filterArgs().qtype], ['capital', 'capital', null]);
      const targets = world.capitalTargets.filter((t) => t.askable);
      eq(doc().querySelectorAll('#map .point').length, targets.length);
      // Every capital's dot is coloured by its own asks; a country by all of its capitals'.
      const cls = (id) => doc().querySelector(`#map [data-id="${id}"]`)?.classList;
      for (const p of g.placeStats.values()) ok(cls('pt:' + p.id)?.contains(p.asked ? 'v' : 'nodata'), `${p.id}'s dot`);
      const zafAsked = ['ZAF', 'ZAF~cape-town', 'ZAF~bloemfontein'].some((id) => g.placeStats.get(id)?.asked);
      ok(doc().querySelector('#map .place[data-id="ZAF"]').classList.contains(zafAsked ? 'v' : 'nodata'), 'South Africa\'s fill');
      // A dot picks its capital; a country its (first) capital.
      g.pick('pt:ZAF~cape-town');
      await wait(20);
      eq([g.selected, $f('#detail h2').textContent], ['ZAF~cape-town', 'Cape Town']);
      g.pick('ZAF');
      eq(g.selected, 'ZAF');
      g.pick(null);
      // No Click | Type for capitals: the modes say it.
      $f('#col-filter').click();
      await wait(20);
      eq([$f('#list-filter [data-key="q-locate"]'), $f('#col-on').textContent], [null, 'Easy/Normal']);
      // One region: its rolling lines are by capital (this once threw).
      g.setScope('africa');
      for (const v of ['rate', 'speed', 'mixups', 'asked']) g.setView(v);
      eq(g.state.scope, 'africa');
    } finally { frame.remove(); clearStats(); }
  });
  test('the stats page, Cities: dots on plain land, the land not picked; the United States greyed but open (2026-11-27)', async () => {
    clearStats();
    await openPage('../stats.html?set=world', () => frame.contentWindow?.geoStats);
    try {
      const g = frame.contentWindow.geoStats;
      g.setLayer('city');
      await wait(60);
      eq([doc().documentElement.dataset.layer, doc().querySelectorAll('#map .point').length], ['city', world.cities.length]);
      eq(doc().querySelectorAll('#map .place.v, #map .place.nodata').length, 0);
      g.pick('FRA');
      eq(g.selected, null);
      $f('#col-region').click();
      await wait(20);
      $f('#list-region [data-key="world:north-america"] .chev').click();
      await wait(20);
      const us = $f('#list-region [data-key="us:all"]');
      eq([us.classList.contains('unavail'), us.disabled], [true, false]);
    } finally { frame.remove(); clearStats(); }
  });
  test('the stats page on the US states: Cities greyed, and a click opens World\'s North America on Cities (2026-11-27)', async () => {
    clearStats();
    await openPage('../stats.html?set=us', () => frame.contentWindow?.geoStats);
    try {
      $f('#dd-what .dd-trigger').click();
      await wait(20);
      const city = $f('#dd-what [data-key="city"]');
      eq([city.classList.contains('unavail'), city.disabled, $f('#dd-what [data-key="capital"]').classList.contains('unavail')], [true, false, false]);
      city.click();
      for (let i = 0; i < 100 && frame.contentWindow?.geoStats?.set?.id !== 'world'; i++) await wait(50);
      const g = frame.contentWindow.geoStats;
      eq([g?.set.id, g?.state.layer, g?.state.scope], ['world', 'city', 'north-america']);
    } finally { frame.remove(); clearStats(); }
  });
});

// ----- flags (layer "flag", 2026-11-22: Seterra's two modes, no map) -----

group('flags: data and rules', () => {
  test('every askable country has a flag at its true shape', async () => {
    const flags = world.layers.flag?.places || {};
    eq(placesInScope(world, 'world', 'flag').length, 197);
    eq(Object.keys(flags).length, 197);
    eq([flags.NPL.ratio < 1, flags.CHE.ratio, flags.QAT.ratio > 2.5, flags.IDN.ratio === flags.MCO.ratio], [true, 1, true, false]);
    const res = await fetch(flagOf(world, 'FRA').url);
    eq([res.ok, res.headers.get('content-type')?.includes('svg')], [true, true]);
  });
  test('every US state and D.C. has a flag at its true shape (2026-11-23)', async () => {
    const flags = us.layers.flag?.places || {};
    eq([Object.keys(flags).length, placesInScope(us, 'all', 'flag').length], [51, 51]);
    // Ohio's swallowtail is 1.625; Minnesota's and Utah's 2024 flags are 5:3.
    eq([flags['US-OH'].ratio, flags['US-MN'].ratio, flags['US-UT'].ratio], [1.625, 1.6667, 1.6667]);
    const res = await fetch(flagOf(us, 'US-DC').url);
    eq([res.ok, res.headers.get('content-type')?.includes('svg')], [true, true]);
  });
  test('flag rules are the same in every mode: Click 2 tries and locked, Type 2 tries, spelled right', () => {
    const pick = (r) => [r.maxAttempts, r.lockAnswered, r.forgiveTypo, r.pin, r.markAsked];
    for (const m of MODE_NAMES) {
      eq(pick(modeRules('locate', m, 'flag')), [2, true, false, false, false]);
      eq(pick(modeRules('name', m, 'flag')), [2, false, false, false, false]);
    }
    eq([FLAG_QUESTIONS.locate.layer, FLAG_QUESTIONS.name.typed], ['flag', true]);
  });
  test('the stats page leaves flags answers out', () => {
    const h = readLog([logLine({ target: 'FRA' }), logLine({ layer: 'flag', target: 'DEU', round: 'r-2', clicked: 'DEU' })]);
    eq(applyFilter(h, FAKE_SET).asks.map((a) => a.target), ['FRA']);
  });
});

group('flags: a round on the game page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const geo = () => frame.contentWindow.geo;
  const target = () => geo().round.queue[geo().round.index];
  const saved = [];
  async function openGame() {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = '../index.html?set=world';
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !frame.contentWindow?.geo; i++) await wait(50);
    ok(geo(), 'the game did not start');
    const store = geo().store;
    const real = store.save.bind(store);
    store.save = (line) => { saved.push(line); return real(line); };
  }
  const start = async (scope, ids, qtype) => {
    geo().startRound(scope, ids && ids.map((id) => world.byId.get(id)), 'hard', qtype, 'flag');
    await wait(60);
  };
  // A click on a flag in the grid, through real hit-testing.
  function clickFlag(id) {
    const cell = $f(`.flag-cell[data-id="${id}"]`);
    cell.scrollIntoView({ block: 'nearest' });
    const r = cell.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const el = doc().elementFromPoint(x, y);
    el.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
    return el;
  }
  function type(text) {
    $f('#answer').value = text;
    $f('#answer').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }

  test('the menu has Flags: Click | Type stays, the modes go, and a "not saved" note', async () => {
    await openGame();
    $f('[data-what="flag"]').click();
    eq(frame.contentWindow.localStorage.getItem('atlas-cognita.layer'), 'flag');
    eq([$f('#menu-q').hidden, $f('#menu-m').hidden, $f('#menu-unsaved').textContent],
       [false, true, "Flags rounds aren't saved yet."]);
    eq($f('[data-where="world:world"] .count').textContent, '197');
    eq([$f('#ex-key').children.length, $f('#ex-facts').textContent], [0, 'Tries2ColoursAnswers fade']);   // flags colour nothing in a round
    $f('[data-what="location"]').click();
    eq([$f('#menu-m').hidden, $f('#ex-key').children.length > 0], [false, true]);
  });
  test('Click: no map; a grid of every flag in the region, shuffled apart from the questions', async () => {
    await start('europe', null, 'locate');
    const r = geo().round;
    eq([r.mode, $f('#mode-tag').textContent, getComputedStyle($f('#map')).visibility, $f('#flags').hidden],
       ['normal', 'Flags · Click · not saved', 'hidden', false]);
    eq(doc().querySelectorAll('.flag-cell').length, placesInScope(world, 'europe', 'flag').length);
    eq($f('#prompt').textContent, `Click the flag of ${target().name}`);
    // Never smaller than the minimum: the board scrolls instead (the World grid here).
    await start('world', null, 'locate');
    const w = Math.min(...[...doc().querySelectorAll('.flag-cell')].map((c) => c.getBoundingClientRect().width));
    ok(w >= 140, `a flag cell is ${w} px wide`);
    ok($f('#flags').scrollHeight > $f('#flags').clientHeight, 'the World grid does not scroll');
    const perRow = (rects) => Math.max(...[...new Set(rects.map((q) => Math.round(q.top)))].map((t) => rects.filter((q) => Math.round(q.top) === t).length));
    // As many columns as fit at the minimum, at most 8 (7 in this 1200 px page).
    const fitCols = Math.min(8, Math.floor(($f('#flags').clientWidth + 18) / (140 + 18)));
    eq(perRow([...doc().querySelectorAll('.flag-cell')].map((c) => c.getBoundingClientRect())), fitCols);
    geo().board.grid(geo().round.gridOrder);          // a wider page still stops at 8
    eq(geo().board.gridLayout(197, 2400, 700).cols, 8);
    // A few flags: no bigger than the cap, in a block (not a line), centred, the same gaps.
    await start('south-america', null, 'locate');
    const rects = [...doc().querySelectorAll('.flag-cell')].map((c) => c.getBoundingClientRect());
    const b = $f('#flags').getBoundingClientRect(), g = $f('.flag-grid').getBoundingClientRect();
    ok(rects[0].width <= 210, `a flag cell is ${rects[0].width} px wide`);
    ok(perRow(rects) < rects.length && perRow(rects) > 1, `${perRow(rects)} a row`);
    ok(Math.abs((g.left - b.left) - (b.right - g.right)) < 2 && Math.abs((g.top - b.top) - (b.bottom - g.bottom)) < 2, 'the grid is not centred');
    eq(Math.round(rects[1].left - rects[0].right), 18);
    ok(r.gridOrder.join() !== r.queue.map((p) => p.id).join(), 'the grid is in question order');
    eq([...doc().querySelectorAll('.flag-cell img')].map((i) => i.alt).join(''), '');  // no names to find
  });
  test('Click: a wrong flag goes red with its name; the right one fades and can\'t be clicked', async () => {
    await start('europe', ['FRA', 'ITA'], 'locate');
    const t = target().id, other = t === 'FRA' ? 'ITA' : 'FRA';
    saved.length = 0;
    eq(clickFlag('DEU').closest('.flag-cell').dataset.id, 'DEU');
    const cell = $f('.flag-cell[data-id="DEU"]');
    ok(cell.classList.contains('wrong') && cell.classList.contains('named'), cell.className);
    eq([$f('#feedback').textContent, getComputedStyle(cell.querySelector('.flag-name')).display], ["That's the flag of Germany.", 'block']);
    clickFlag(t);
    const done = $f(`.flag-cell[data-id="${t}"]`);
    eq([done.classList.contains('off'), getComputedStyle(done).pointerEvents, target().id], [true, 'none', other]);
    eq(saved.length, 0);  // flags aren't saved yet
  });
  test('Click: "I don\'t know" outlines the flag; clicking it goes on; the end shows the grid in colour', async () => {
    await start('europe', ['FRA', 'ITA'], 'locate');
    const t = target().id;
    $f('#idk').click();
    ok($f(`.flag-cell[data-id="${t}"]`).classList.contains('reveal'), 'the answer is not outlined');
    eq($f('#feedback').textContent, 'Its flag is outlined: click it to go on.');
    clickFlag('DEU');                       // only the shown flag moves on
    eq(target().id, t);
    clickFlag(t);
    clickFlag(target().id);
    await wait(30);
    eq(doc().body.dataset.screen, 'end');
    ok($f(`.flag-cell[data-id="${t}"]`).classList.contains('tint-miss'), 'the miss is not coloured');
    // Misses first, then first tries, then the flags not asked.
    const order = [...doc().querySelectorAll('.flag-cell')].map((c) => c.dataset.id);
    eq(order.slice(0, 2), [t, geo().round.queue.find((p) => p.id !== t).id]);
    ok(!doc().querySelectorAll('.flag-cell')[2].className.includes('tint-'), 'an unasked flag is coloured or out of place');
    // The review's corner: a cross (two bars) on the miss, a tick (one bar) on the first try.
    const corner = (id) => {
      const m = $f(`.flag-cell[data-id="${id}"] .flag-mark`);
      return [getComputedStyle(m).display, getComputedStyle(m, '::after').display];
    };
    eq([corner(t), corner(geo().round.queue.find((p) => p.id !== t).id)], [['block', 'block'], ['block', 'none']]);
    eq(doc().querySelectorAll('.flag-cell').length, placesInScope(world, 'europe', 'flag').length);
    ok($f('#misses .mini-flag'), 'no small flag in the list');
  });
  test('Type: one big flag; a real wrong country shows its flag beside it; the answer is named after the miss', async () => {
    await start('africa', ['TCD', 'SEN'], 'name');
    eq([$f('#answer').hidden, $f('#prompt').textContent, $f('#mode-tag').textContent],
       [false, "Name this flag's country", 'Flags · Type · not saved']);
    const t = target();
    ok($f('.flag-big img').src.endsWith(`/flags/${t.id}.svg`), $f('.flag-big img').src);
    const wrong = t.id === 'TCD' ? 'Romania' : 'Mali';
    type(wrong);
    eq([$f('.flag-other figcaption').textContent, $f('.flag-big figcaption').textContent], [wrong, '']);
    type('xyz');                            // names no country: the comparison stays
    eq([$f('.flag-other figcaption').textContent, $f('.flag-big figcaption').textContent, geo().round.phase],
       [wrong, t.name, 'revealed']);
    type(t.name);
    const next = target();
    ok($f('.flag-big img').src.endsWith(`/flags/${next.id}.svg`) && !$f('.flag-other'), 'the next flag is not shown alone');
    type(next.name.slice(0, -1));           // one letter off is a miss
    eq([$f('#feedback').textContent, geo().round.attempt], ['Close: check the spelling.', 2]);
    type(next.name);
    await wait(30);
    eq([doc().body.dataset.screen, geo().round.results[next.id]], ['end', 2]);
    eq(doc().querySelectorAll('.flag-cell').length, 2);
  });
  test('Type: undo takes back a wrong name and the flag beside it', async () => {
    await start('africa', ['TCD', 'SEN'], 'name');
    type(target().id === 'TCD' ? 'Romania' : 'Mali');
    ok($f('.flag-other'), 'no flag beside');
    frame.contentDocument.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true }));
    await wait(20);
    eq([Boolean($f('.flag-other')), geo().round.attempt], [false, 1]);
    frame.remove();
  });
});

group('flags: US states on the game page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const geo = () => frame.contentWindow.geo;
  const target = () => geo().round.queue[geo().round.index];
  async function openGame() {
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = '../index.html?set=us';
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !frame.contentWindow?.geo; i++) await wait(50);
    ok(geo(), 'the game did not start');
  }
  test('the US menu offers Flags', async () => {
    await openGame();
    try {
      const b = $f('[data-what="flag"]');
      eq([Boolean(b), b?.disabled], [true, false]);
      b.click();
      eq([$f('#menu-what .dd-name').textContent, $f('[data-where="us:all"] .count').textContent], ['Flags', '51']);
    } finally { frame.remove(); localStorage.removeItem('atlas-cognita.layer'); }
  });
  test('Click: a grid of all 51 flags; clicking the right one moves on', async () => {
    await openGame();
    try {
      geo().startRound('all', null, 'normal', 'locate', 'flag');
      await wait(80);
      eq([doc().querySelectorAll('.flag-cell').length, $f('#prompt').textContent], [51, `Click the flag of ${target().name}`]);
      const cell = $f(`.flag-cell[data-id="${target().id}"]`);
      cell.scrollIntoView({ block: 'nearest' });
      const r = cell.getBoundingClientRect();
      const el = doc().elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      el.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
      await wait(30);
      eq([geo().round.index, $f('#score').textContent], [1, '100%']);
    } finally { frame.remove(); }
  });
  test("Type: \"Name this flag's state\"; D.C.'s flag takes \"DC\"", async () => {
    await openGame();
    try {
      geo().startRound('all', [us.byId.get('US-DC')], 'normal', 'name', 'flag');
      await wait(80);
      eq($f('#prompt').textContent, "Name this flag's state");
      $f('#answer').value = 'DC';
      $f('#answer').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await wait(30);
      eq([geo().round.phase, $f('#score').textContent], ['done', '100%']);
    } finally { frame.remove(); }
  });
});

// ----- cities (layer "city", 2026-11-25: the world's 75 major cities) -----

group('cities: data and rules', () => {
  const cities = world.cities;
  test('75 cities, each in a country of the world set, with a spot and its own id', () => {
    eq(cities.length, 75);
    eq(cities.filter((c) => !(world.byId.get(c.country) && c.at?.length === 2 && c.id.startsWith('city:'))).map((c) => c.name), []);
    eq(new Set(cities.map((c) => c.id)).size, 75);
    const names = cities.map((c) => c.name);
    eq(['Cape Town', 'Nairobi', 'Lagos'].map((n) => names.includes(n)), [true, true, true]);     // Tyler's additions
    eq(['Düsseldorf', 'Lima', 'Bogotá'].map((n) => names.includes(n)), [false, false, false]);  // and removals
  });
  test('regions count cities by their country', () => {
    const n = (scope) => placesInScope(world, scope, 'city').length;
    eq(['world', 'africa', 'asia', 'europe', 'north-america', 'south-america', 'oceania'].map(n), [75, 5, 22, 24, 17, 4, 3]);
    eq(pinSpots(world, 'city:osaka'), [[world.cityById.get('city:osaka').at[0], world.cityById.get('city:osaka').at[1], null]]);
  });
  test('the Click ladder: Easy has borders and locks; Normal has no borders; Hard has no dots and a distance', () => {
    const pick = (m) => { const r = modeRules('locate', m, 'city'); return [r.maxAttempts, r.borders, r.lockAnswered, r.points, Boolean(r.hidePoints), r.placeKm ?? null]; };
    eq(MODE_NAMES.map(pick), [[3, true, true, true, false, null], [2, false, false, true, false, null], [2, false, false, true, true, 75]]);
  });
  test('the Type ladder: Easy has borders and forgives a letter; Normal has no borders; Hard only the asked dot', () => {
    const pick = (m) => { const r = modeRules('name', m, 'city'); return [r.borders, r.forgiveTypo, r.points, r.markAsked, r.pin, Boolean(r.hidePoints)]; };
    eq(MODE_NAMES.map(pick), [[true, true, true, true, false, false], [false, false, true, true, false, false], [false, false, true, true, false, true]]);
  });
  test('typed: the city and its country in one box, either order, comma or not, short forms', () => {
    const n = createCityNames(world);
    const kinds = (target, ...texts) => texts.map((t) => n.match(t, target).kind);
    eq(kinds('city:osaka', 'Osaka, Japan', 'osaka japan', 'Japan, Osaka', 'Japan Osaka', 'Osaka JPN'), ['right', 'right', 'right', 'right', 'right']);
    eq(kinds('city:new-york', 'New York, United States', 'New York USA', 'US New York', 'New York City, America'), ['right', 'right', 'right', 'right']);
    eq(kinds('city:mexico-city', 'Mexico City, Mexico', 'Mexico, Mexico City', 'Mexico City'), ['right', 'right', 'no-country']);
    eq(kinds('city:washington-d-c', 'Washington, D.C., United States', 'Washington DC USA'), ['right', 'right']);
    eq(kinds('city:rio-de-janeiro', 'Rio de Janeiro Brazil'), ['right']);
    eq(kinds('city:mumbai', 'Bombay, India'), ['right']);
    eq(kinds('city:dubai', 'Dubai UAE'), ['right']);
    eq(kinds('city:london', 'London UK', 'London'), ['right', 'no-country']);
    eq(kinds('city:singapore', 'Singapore', 'Singapore, Singapore'), ['right', 'right']);       // a city that is its country
    eq(kinds('city:hong-kong', 'Hong Kong', 'Hong Kong, China'), ['right', 'right']);
    eq(kinds('city:osaka', 'Japan', ''), ['no-city', 'empty']);
  });
  test('typed: another city is a mix-up; the right city in the wrong country is wrong; typos only in Easy', () => {
    const n = createCityNames(world);
    eq(n.match('Tokyo, Japan', 'city:osaka'), { kind: 'other', id: 'city:tokyo' });
    eq(n.match('Osaka, South Korea', 'city:osaka'), { kind: 'wrong-country', country: 'KOR' });
    eq(n.match('Seoul, Korea', 'city:seoul'), { kind: 'wrong-country', country: null, ambiguous: true });
    eq(n.match('Osaka, Narnia', 'city:osaka'), { kind: 'wrong-country', country: null });
    eq(n.match('Osak, Japn', 'city:osaka', { forgive: true }), { kind: 'right', id: 'city:osaka', typo: true });
    eq(n.match('Osak, Japan', 'city:osaka'), { kind: 'close', part: 'city' });
    eq(n.match('Osaka, Japn', 'city:osaka'), { kind: 'close', part: 'country' });
    eq(n.match('Atlantis, Japan', 'city:osaka').kind, 'unknown');
  });
});

group('cities: a round on the game page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const geo = () => frame.contentWindow.geo;
  const target = () => geo().round.queue[geo().round.index];
  const saved = [];
  const start = async (scope, ids, mode, qtype) => {
    geo().startRound(scope, ids && ids.map((id) => world.cityById.get(id)), mode, qtype, 'city');
    await wait(60);
  };
  function clickAt([x, y]) {
    const r = $f('#map').getBoundingClientRect();
    const el = doc().elementFromPoint(r.left + x, r.top + y);
    el.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, clientX: r.left + x, clientY: r.top + y }));
    return el;
  }
  const at = (id) => geo().map.project(world.cityById.get(id).at);
  const shownMarks = () => [...doc().querySelectorAll('#map .point .mark')].filter((c) => getComputedStyle(c).display !== 'none').length;
  // A city's dot stands out from the land: neither its fill nor its edge is the land's colour.
  const unseen = () => {
    const land = getComputedStyle($f('#map path.place.askable')).fill;
    return [...doc().querySelectorAll('#map .point:not(.asked) .mark')]
      .filter((c) => getComputedStyle(c).display !== 'none')
      .filter((c) => [getComputedStyle(c).fill, getComputedStyle(c).stroke].every((v) => v === land || v === 'none'))
      .map((c) => c.parentNode.getAttribute('data-id'));
  };
  const markOf = (id) => $f(`#map .point[data-id="${id}"] .mark`);
  // (with the 90 ms grow switched off: a hidden tab may never play it)
  const looks = (id) => { markOf(id).style.transition = 'none'; const st = getComputedStyle(markOf(id)); return [st.fill, st.stroke, st.transform]; };
  function type(text) {
    $f('#answer').value = text;
    $f('#answer').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }
  const EU = ['city:paris', 'city:berlin', 'city:madrid'];

  test('the menu has Cities (World), with Click | Type (saved since 2026-11-27: no "not saved" note)', async () => {
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1200px;height:760px';
    frame.src = '../index.html?set=world';
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !frame.contentWindow?.geo; i++) await wait(50);
    ok(geo(), 'the game did not start');
    const store = geo().store;
    const real = store.save.bind(store);
    store.save = (line) => { saved.push(line); return real(line); };
    ok($f('[data-what="city"]') && !$f('[data-what="city"]').disabled, 'no Cities option');
    $f('[data-what="city"]').click();
    eq([$f('#menu-unsaved').hidden, $f('#menu-q').hidden, $f('#menu-m').hidden], [true, false, false]);
    eq($f('[data-where="world:europe"] .count').textContent, '24');
    $f('[data-what="location"]').click();
  });
  test('Click Easy: borders, every city in the region a dot; click its dot; the country is named', async () => {
    await start('europe', EU, 'easy', 'locate');
    eq([$f('#mode-tag').textContent, doc().documentElement.dataset.map], ['Cities · Click · Easy', undefined]);
    eq(doc().querySelectorAll('#map .point').length, 24);
    eq(doc().querySelectorAll('.island-panel').length, 0);
    const t = target();
    eq($f('#prompt').textContent, `Click on ${t.name}`);
    ok(clickAt(at(t.id)).closest(`[data-id="${t.id}"]`), 'the click did not reach the city');
    eq(geo().round.results[t.id], 1);
    eq($f('#feedback').textContent, `${t.name}, ${world.byId.get(t.country).name}.`);
    ok($f(`#map .point[data-id="${t.id}"]`).classList.contains('off'), 'an answered city is not locked');
    const u = target();
    const other = EU.find((id) => id !== u.id && !(id in geo().round.results));
    clickAt(at(other));
    eq([geo().round.attempt, geo().round.wrongFor[other]], [2, [u.id]]);
  });
  test('Click Easy: a click on the land, away from every city, does nothing', async () => {
    await start('europe', EU, 'easy', 'locate');
    clickAt(geo().map.project([24, 64]));   // Finland's forests, far from Helsinki
    eq([geo().round.history.length, geo().round.attempt], [0, 1]);
  });
  test('Click Easy: the city under the mouse grows and steps its colour; a click a little off a dot still hits it', async () => {
    await start('europe', EU, 'easy', 'locate');
    const t = target();
    const [x, y] = at(t.id);
    const W = frame.contentWindow;
    const other = world.cities.filter((c) => c.region === 'europe' && c.id !== t.id)
      .map((c) => Math.hypot(...at(c.id).map((v, i) => v - [x, y][i]))).sort((a, b) => a - b)[0];
    const off = Math.min(25, other / 2 - 1);   // within the click area, and nearer this city than any other
    const r = $f('#map').getBoundingClientRect();
    const under = doc().elementFromPoint(r.left + x + off, r.top + y);
    const before = looks(t.id);
    under.dispatchEvent(new W.MouseEvent('mouseover', { bubbles: true }));
    ok(markOf(t.id).parentNode.classList.contains('hovered'), `the city ${off} px away is not marked as hovered`);
    const after = looks(t.id);
    const big = W.getComputedStyle(doc().documentElement).getPropertyValue('--map-point-big').trim();
    eq([after[2], after[0] !== before[0]], [`matrix(${big}, 0, 0, ${big}, 0, 0)`, true]);
    $f('#map').dispatchEvent(new W.MouseEvent('mouseleave'));
    ok(!markOf(t.id).parentNode.classList.contains('hovered'), 'still marked after the mouse left');
    ok(clickAt([x + off, y]).closest(`[data-id="${t.id}"]`), `a click ${off} px off did not reach the city`);
    eq(geo().round.results[t.id], 1);
  });
  test('Click Normal: no borders, the dots still there and still easy to see (not the land colour)', async () => {
    await start('europe', EU, 'normal', 'locate');
    eq([doc().documentElement.dataset.map, shownMarks(), unseen()], ['plain', 24, []]);
    const t = target();
    clickAt(at(t.id));
    eq(geo().round.results[t.id], 1);
  });
  test('Click Hard: no dots; near the spot counts, far is a miss that says how far; then the city is shown', async () => {
    await start('europe', EU, 'hard', 'locate');
    eq([doc().documentElement.dataset.map, shownMarks()], ['plain', 0]);
    const t = target();
    const [x, y] = at(t.id);
    clickAt([x + 4, y + 3]);
    eq(geo().round.results[t.id], 1);
    ok(/km off\.$/.test($f('#feedback').textContent), $f('#feedback').textContent);
    const u = target();
    clickAt(geo().map.project([-20, 40]));     // the Atlantic
    eq($f('#feedback').textContent, 'Too far.');   // no distance yet: it would say where the city is
    clickAt(geo().map.project([-20, 40]));
    eq([geo().round.phase, geo().round.results[u.id]], ['revealed', 0]);
    const ev = geo().round.history.at(-1).event;
    eq([ev.clicked, ev.at.length], [null, 2]);
    ok($f('#feedback').textContent.startsWith('Too far: '), $f('#feedback').textContent);
    eq(shownMarks(), 1);   // only the one shown (Hard colours only the latest answer, this one)
    ok(getComputedStyle($f(`#map .point[data-id="${u.id}"] .mark`)).display !== 'none', 'the city is not shown');
    clickAt(at(u.id));
    eq(geo().round.index, 2);
  });
  test('Click Hard: the latest answer fades out, as Countries Hard does', async () => {
    await start('europe', EU, 'hard', 'locate');
    const t = target();
    clickAt(at(t.id));
    const el = $f(`#map .point[data-id="${t.id}"]`);
    ok(el.classList.contains('tint-1') && !el.classList.contains('faded'), el.getAttribute('class'));
    await wait(2000);
    ok(!el.classList.contains('faded'), 'click Hard faded before 3 s');
    await wait(1200);
    ok(el.classList.contains('faded'), 'not faded after a few seconds');
    const mark = el.querySelector('.mark');
    mark.style.transition = 'none';   // the end of the 1 s fade, not a moment in it
    eq(frame.contentWindow.getComputedStyle(mark).opacity, '0');
    mark.style.transition = '';
  });
  test('Type Easy: the asked city is blue; half an answer is not counted; city and country is', async () => {
    await start('asia', ['city:osaka', 'city:tokyo'], 'easy', 'name');
    const t = target();
    eq([$f('#prompt').textContent, doc().documentElement.dataset.map], ['Name this city and its country', undefined]);
    ok($f(`#map .point[data-id="${t.id}"]`).classList.contains('asked'), 'the asked city is not marked');
    type(t.name);
    eq([$f('#feedback').textContent, geo().round.history.length], ['Add its country.', 0]);
    type(`${t.name.slice(0, -1)}, Japn`);   // one letter off in each: forgiven in Easy
    eq(geo().round.results[t.id], 1);
    eq($f('#feedback').textContent, `Right: you typed ${t.name.slice(0, -1)}, Japn; it's spelled ${t.name}, Japan.`);
    type(`${t.name}, Japan`);               // answered already: locked in Easy, costs no try
    eq([geo().round.attempt, geo().round.wrongFor[t.id], geo().round.history.length], [1, undefined, 1]);
    eq($f('#feedback').textContent, `${t.name}, Japan is already answered.`);
  });
  test('Type Normal: no borders, the other cities still marked; the wrong country says so', async () => {
    await start('asia', ['city:osaka'], 'normal', 'name');
    eq([doc().documentElement.dataset.map, shownMarks(), unseen()], ['plain', 22, []]);
    type('Osaka, South Korea');
    eq($f('#feedback').textContent, 'Wrong country. One more try.');
    type('Osaka, Korea');
    eq(geo().round.phase, 'revealed');
    eq($f('#prompt').textContent, 'Osaka, Japan');
    type('Osaka, Japan');
    await wait(50);
    eq(doc().body.dataset.screen, 'end');
    ok($f('#misses').textContent.includes('Osaka (Japan)'), $f('#misses').textContent);
  });
  test('Type Normal colours the latest answer; Type Hard rings it and then fades it', async () => {
    await start('asia', ['city:osaka', 'city:tokyo'], 'normal', 'name');
    const t = target();
    type(`${t.name}, Japan`);
    ok($f(`#map .point[data-id="${t.id}"]`).classList.contains('tint-1'), 'Normal: the answer is not coloured');
    await start('asia', ['city:osaka', 'city:tokyo'], 'hard', 'name');
    const rings = () => doc().querySelectorAll('#map circle.ripple').length;
    const before = rings();
    const u = target();
    type(`${u.name}, Japan`);
    const el = $f(`#map .point[data-id="${u.id}"]`);
    ok(rings() > before, 'Hard: no ring');
    ok(el.classList.contains('tint-1'), 'Hard: the answer is not coloured');
    await wait(1700);
    ok(el.classList.contains('faded'), 'Hard: not faded after 1.5 s');
  });
  test('Type Hard: only the asked dot on plain land, looking as it does in Normal; the end screen shows them all', async () => {
    await start('oceania', ['city:sydney'], 'normal', 'name');
    const normal = looks('city:sydney');
    await start('oceania', ['city:sydney'], 'hard', 'name');
    eq([doc().documentElement.dataset.map, shownMarks(), Boolean($f('#map circle.pin'))], ['plain', 1, false]);
    eq(looks('city:sydney'), normal);
    type('Sydney, Australia');
    await wait(50);
    eq([doc().body.dataset.screen, doc().querySelectorAll('#map .point').length], ['end', 3]);
    ok($f('#map .point[data-id="city:sydney"]').classList.contains('tint-1'), 'Sydney is not coloured');
  });
  test('Singapore and Hong Kong are named once; text naming nothing says "Incorrect."', async () => {
    await start('asia', ['city:hong-kong'], 'normal', 'name');
    type('Atlantis, Japan');
    eq($f('#feedback').textContent, 'Incorrect.');
    type('Nowhere');
    eq($f('#prompt').textContent, 'Hong Kong');
    await start('asia', ['city:bangkok', 'city:singapore'], 'easy', 'locate');
    const right = target().id === 'city:singapore';
    clickAt(at('city:singapore'));             // right ("Singapore.") or a mix-up ("That's Singapore.")
    eq($f('#feedback').textContent, right ? 'Singapore.' : "That's Singapore.");
  });
  test('a cities round reaches the log (saved since 2026-11-27)', async () => {
    ok(saved.filter((l) => l.layer === 'city').length > 0, 'no cities lines saved');
    frame.remove();
  });
});

// ----- code review 2 (2026-11-26) -----

group('code review 2: shared rules and helpers', () => {
  test('one place resolves the menu choice: capitals take the rung, flags have no modes', () => {
    eq(['easy', 'normal', 'hard'].map((mode) => roundChoice({ layer: 'capital', qtype: 'locate', mode }).qtype),
       ['locate', 'name', 'name']);
    eq(roundChoice({ layer: 'flag', qtype: 'name', mode: 'hard' }), { layer: 'flag', qtype: 'name', mode: 'normal' });
    eq(roundChoice({ layer: 'city', qtype: 'name', mode: 'hard' }), { layer: 'city', qtype: 'name', mode: 'hard' });
  });
  test('fadeLatest is a rule: Hard on plain land only (Capitals Hard keeps its borders)', () => {
    eq(['easy', 'normal', 'hard'].map((m) => modeRules('locate', m).fadeLatest), [false, false, true]);
    eq(modeRules('name', 'hard').fadeLatest, true);
    eq(modeRules('locate', 'hard', 'city').fadeLatest, true);
    eq(modeRules('name', 'hard', 'capital').fadeLatest, false);
    eq(modeRules('locate', 'hard', 'flag').fadeLatest, false);
  });
  test('esc makes data text safe inside HTML', () => {
    eq(esc(`Bosnia & <Herz> "x" 'y'`), 'Bosnia &#38; &#60;Herz&#62; &#34;x&#34; &#39;y&#39;');
    const d = document.createElement('div');
    d.innerHTML = `<b>${esc('A & <b>B</b>')}</b>`;
    eq([d.textContent, d.querySelectorAll('b').length], ['A & <b>B</b>', 1]);
  });
  test('setRoundLook sets the four round attributes, and clears them', () => {
    const root = document.documentElement;
    const read = () => [root.dataset.map, root.dataset.layer, root.dataset.points, document.body.dataset.q];
    setRoundLook({ layer: 'city', typed: true, plain: true, hidePoints: true });
    eq(read(), ['plain', 'city', 'hidden', 'name']);
    setRoundLook({ layer: 'location' });
    eq(read(), [undefined, undefined, undefined, undefined]);
  });
  test('readKey / writeKey: the prefix, and a blocked storage is just "not remembered"', () => {
    const m = new Map();
    const st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
    eq(writeKey('mode', 'hard', st), true);
    eq([...m.keys()], ['atlas-cognita.mode']);
    eq(readKey('mode', st), 'hard');
    eq(readKey('nothing', st), null);
    const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };
    eq([readKey('mode', blocked), writeKey('mode', 'x', blocked)], [null, false]);
  });
});

group('code review 2: typed names', () => {
  test('no typed name (name or alias) means two places or two cities: the first would win unseen', async () => {
    const clashes = [];
    for (const id of ['world', 'us']) {
      const s = await loadSet(id);
      const owners = new Map();
      const add = (kind, owner, name) => {
        const k = kind + ':' + nameKey(name);
        if (owners.has(k) && owners.get(k) !== owner) clashes.push(`${id} ${k}: ${owners.get(k)} / ${owner}`);
        owners.set(k, owner);
      };
      for (const p of s.places) for (const n of [p.name, ...(ALIASES[p.id] || [])]) add('place', p.id, n);
      for (const c of s.cities) for (const n of [c.name, ...(c.aliases || [])]) add('city', c.id, n);
    }
    eq(clashes, []);
  });
});

group('code review 2: map.batch', () => {
  let world, stage, map;
  test('setup: the world map', async () => {
    world = await loadSet('world');
    stage = document.createElement('div');
    stage.style.cssText = 'position:absolute;left:-5000px;width:900px;height:500px';
    document.body.append(stage);
    map = createMap(stage, { places: world.places, shapes: world.shapes });
    map.setView(world.scopes[0]);
  });
  test('inside a batch each changed place is told once, at the end; outlines are raised once', () => {
    const told = [];
    map.onChange((id) => told.push(id));
    const areas = stage.querySelector('.areas');
    map.batch(() => {
      map.mark('FRA', 'tint-1'); map.mark('FRA', 'off'); map.unmark('FRA', 'off');
      map.mark('BRA', 'tint-2');
      eq(told, []);
    });
    eq(told, ['FRA', 'BRA']);
    eq([...areas.children].slice(-2).map((e) => e.getAttribute('data-id')), ['FRA', 'BRA']);
    told.length = 0;
    map.mark('PER', 'tint-1');  // outside a batch: at once, as before
    eq([told, areas.lastElementChild.getAttribute('data-id')], [['PER'], 'BRA']);  // tint-2 sits above tint-1
  });
  test('a batch inside a batch waits for the outer one; a throw still ends it', () => {
    const told = [];
    map.onChange((id) => told.push(id));
    map.batch(() => { map.batch(() => map.mark('DEU', 'wrong')); eq(told, []); });
    eq(told, ['DEU']);
    try { map.batch(() => { map.mark('ITA', 'wrong'); throw new Error('x'); }); } catch { /* expected */ }
    eq(told, ['DEU', 'ITA']);
    map.mark('ESP', 'wrong');
    eq(told, ['DEU', 'ITA', 'ESP']);   // not stuck in a batch
  });
  test('colouring every place of the world in a batch is quick', () => {
    const ids = world.places.filter((p) => p.askable).map((p) => p.id);
    const t0 = performance.now();
    map.batch(() => { for (const id of ids) { map.unmark(id, 'tint-2'); map.mark(id, 'tint-1'); map.unmark(id, 'off'); } });
    const ms = performance.now() - t0;
    ok(ms < 80, `took ${Math.round(ms)} ms`);
    map.clearMarks();
    stage.remove();
  });
});

group('code review 2: the flag board', () => {
  test('a scrollbar that comes and goes fits the grid at most twice, not for ever', async () => {
    const world = await loadSet('world');
    const el = document.createElement('div');
    document.body.append(el);
    let reads = 0;
    // Each read of the width says another: as if each fit made a scrollbar come or go.
    Object.defineProperty(el, 'clientWidth', { get: () => (reads++ % 2 ? 783 : 800) });
    Object.defineProperty(el, 'clientHeight', { get: () => 600 });
    const board = createFlagBoard(el, world);
    reads = 0;
    board.grid(placesInScope(world, 'europe', 'flag').map((p) => p.id));
    ok(reads <= 4, `read the width ${reads} times`);
    el.remove();
  });
});

group('quizzes: one object per quiz (src/quizzes.js, src/quiz-text.js)', () => {
  let world, us;
  test('every quiz has its facts and its text', async () => {
    world = await loadSet('world');
    us = await loadSet('us');
    eq(LAYERS, ['location', 'capital', 'flag', 'city']);
    for (const id of LAYERS) {
      const q = QUIZZES[id], t = QUIZ_TEXT[id];
      for (const k of ['label', 'has', 'targets', 'target', 'mapId', 'points', 'reader', 'name', 'entry', 'image']) ok(typeof q[k] === 'function', `${id}.${k}`);
      for (const k of ['facts', 'rightClick', 'wrongClick', 'rightTyped', 'wrongTyped', 'shown']) ok(typeof t[k] === 'function', `${id} text.${k}`);
    }
    eq(quizOf('nope').id, 'location');
    eq(LAYERS.map((id) => quizOf(id).label(world.noun)), ['Countries', 'Capitals', 'Flags', 'Cities']);
    eq(quizOf('location').label(us.noun), 'States');
    eq(LAYERS.map((id) => quizOf(id).has(us)), [true, true, true, false]);
  });
  test('targets, map ids and dots', () => {
    eq(quizOf('capital').targets(world, 'world').length, placesInScope(world, 'world', 'capital').length);
    const zaf = world.capitalById.get('ZAF~cape-town'), osaka = world.cityById.get('city:osaka');
    eq([quizOf('capital').mapId(zaf), quizOf('city').mapId(osaka), quizOf('flag').mapId(world.byId.get('FRA'))], ['ZAF', 'city:osaka', 'FRA']);
    eq(quizOf('city').points(world, [osaka]), [{ id: 'city:osaka', lonLat: osaka.at }]);
    eq(quizOf('location').points(world, []), null);
    ok(quizOf('flag').image(world, world.byId.get('FRA')).endsWith('FRA.svg'));
  });
  test('the wording moved word for word', () => {
    const zaf = world.capitalById.get('ZAF~cape-town'), osaka = world.cityById.get('city:osaka'), fra = world.byId.get('FRA');
    eq(textOf('capital').wrongClick({ set: world, id: 'FRA', clicked: fra }), "That's France, capital Paris.");
    eq(textOf('capital').rightClick({ set: world, target: zaf, typed: false, km: null }),
       "Right: Cape Town is South Africa's legislative capital; all three: Pretoria (executive), Cape Town (legislative) and Bloemfontein (judicial).");
    eq(textOf('city').rightClick({ set: world, target: osaka, km: 41.6 }), 'Osaka, Japan. 42 km off.');
    eq(textOf('city').shown({ set: world, target: osaka, said: 'Too far.' }), ['Too far. Osaka, Japan, is in blue: click it to go on.', 'reveal']);
    eq(textOf('location').shown({ set: world, target: fra, said: '' }), ['France is in Western Europe.', 'reveal']);
    eq(textOf('flag').wrongClick({ clicked: fra }), "That's the flag of France.");
    eq([TEXT.tooFar(120.4, true), TEXT.tooFar(120.4, false), TEXT.goOn('', 'Peru')], ['Too far: 120 km away.', 'Too far.', 'Type Peru to go on.']);
    eq(textOf('city').facts(modeRules('locate', 'hard', 'city'), false),
       [['Tries', '2'], ['Map', 'No borders'], ['Cities', 'Hidden'], ['Clicking', 'Within 75 km'], ['Colours', 'Last answer fades']]);
    eq(textOf('flag').facts(modeRules('name', 'normal', 'flag'), true), [['Tries', '2'], ['Spelling', 'Exact']]);
  });
});

const results = document.getElementById('results');
// ----- the home page and Info (home.html, info.html; 2026-11-26) -----

group('home page', () => {
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const W = () => frame.contentWindow;
  async function open(page, ready) {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1360px;height:800px';
    frame.src = page;
    document.body.appendChild(frame);
    for (let i = 0; i < 160 && !ready(); i++) await wait(50);
    ok(ready(), `${page} did not load`);
  }
  const homeReady = () => { try { return Boolean(W()?.home && $f('.plate')); } catch { return false; } };
  const key = (k) => W().dispatchEvent(new (W().KeyboardEvent)('keydown', { key: k, bubbles: true, cancelable: true }));

  test('four entries in order, each to its page; the numbers at the top right; a bar with no words yet', async () => {
    await open('../home.html', homeReady);
    const entries = [...doc().querySelectorAll('.plate-nav > .entry')];
    eq(entries.map((e) => [e.dataset.key, e.querySelector('.name').textContent, e.getAttribute('href')]),
      [['1', 'Play', 'index.html'], ['2', 'Stats', 'stats.html'], ['3', 'Settings', 'settings.html'], ['4', 'Info', 'info.html']]);
    const n = W().home.N;
    eq($f('.plate-num').textContent, String(n.today).padStart(3, '0'));
    ok($f('.plate-facts').textContent.includes(`${n.total.toLocaleString()} total asks`), $f('.plate-facts').textContent);
    eq([$f('.plate-bar').getBoundingClientRect().height, $f('.readout').textContent], [42, '']);
  });
  test('the mouse on the map: the lat/long in the bar, also through the title and round the entries', async () => {
    const at = (el, dx, dy) => { const r = el.getBoundingClientRect(); return doc().elementFromPoint(r.left + dx(r), r.top + dy(r)); };
    const title = $f('.plate-title'), play = $f('[data-key="1"]');
    eq(at(title, () => 30, (r) => r.height / 2).tagName, 'CANVAS');
    eq(at(play, (r) => r.width + 40, (r) => r.height / 2).tagName, 'CANVAS');
    ok(at(play, () => 30, (r) => r.height / 2).closest('.entry') === play, 'Play does not take the mouse');
    const canvas = $f('canvas'), r = canvas.getBoundingClientRect();
    const [x, y] = W().home.plate.project([20, 5]);   // central Africa
    canvas.dispatchEvent(new (W().MouseEvent)('mousemove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
    eq($f('.readout').textContent, '5°N 20°E');
  });
  test('4 opens Info: the numbers come from the data, and the side menu is there', async () => {
    await open('../home.html', homeReady);
    key('4');
    const infoReady = () => { try { return W().location.pathname.endsWith('/info.html') && $f('[data-n="countries"]')?.textContent; } catch { return false; } };
    for (let i = 0; i < 100 && !infoReady(); i++) await wait(50);
    ok(infoReady(), 'Info did not open');
    const n = Object.fromEntries([...doc().querySelectorAll('[data-n]')].map((e) => [e.dataset.n, e.textContent]));
    eq([n.countries, n.capitals, n.flags, n.cities, n.states], ['197', '204', '197', '75', '50']);
    // What it says about oddities matches the data.
    const world = await loadSet('world'), said = $f('.info ul').textContent;
    const count = {};
    for (const t of world.capitalTargets.filter((x) => x.askable)) if (t.capitalCount > 1) count[world.byId.get(t.answer).name] = t.capitalCount;
    eq(Object.entries(count).sort(), [['Bolivia', 2], ['Eswatini', 2], ['Netherlands', 2], ['Palestine', 2], ['South Africa', 3], ['Sri Lanka', 2]]);
    for (const name of [...Object.keys(count), 'Kosovo', 'Palestine', 'Taiwan', 'Vatican City']) {
      ok(said.includes(name) && world.places.some((p) => p.name === name && p.askable), name);
    }
    ok($f('#projection path.tissot'), 'no projection figure');
    eq([...doc().querySelectorAll('#side a')].map((a) => [a.textContent, a.getAttribute('aria-current')]),
      [['Home', null], ['Play', null], ['Stats', null], ['Settings', null], ['Info', 'page']]);
    frame.remove();
  });
  test('the side menu: on the menu and the end screen, not in a round; Play leaves the end screen; Home opens the home page', async () => {
    await open('../index.html?set=world', () => { try { return Boolean(W()?.geo && $f('#side')); } catch { return false; } });
    const shown = () => W().getComputedStyle($f('#side')).display !== 'none';
    const left = () => $f('#play').getBoundingClientRect().left;
    const side = (id) => $f(`#side [data-section="${id}"]`);
    eq([shown(), left(), side('play').getAttribute('aria-current')], [true, 44, 'page']);
    // Tab goes on from Play to the strip, and round to the column again.
    const tab = () => doc().dispatchEvent(new (W().KeyboardEvent)('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    $f('#menu-play').focus();
    tab();
    eq(doc().activeElement, side('home'));
    for (let i = 0; i < 5; i++) tab();
    ok($f('#menu').contains(doc().activeElement), 'Tab did not come round to the menu');
    const geo = W().geo;
    geo.startRound('europe', geo.set.places.filter((p) => p.id === 'FRA'), 'easy', 'name', 'location');
    eq([shown(), left()], [false, 0]);
    geo.store.save = () => {};
    $f('#answer').value = 'France';
    $f('#answer').dispatchEvent(new (W().KeyboardEvent)('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    eq([doc().body.dataset.screen, shown(), left()], ['end', true, 44]);
    eq($f('#end-remove').hidden, false);
    side('play').click();
    eq(doc().body.dataset.screen, 'menu');
    side('home').click();
    for (let i = 0; i < 160 && !homeReady(); i++) await wait(50);
    ok(homeReady(), 'the home page did not open');
    eq($f('#side'), null);   // the start page has its own list
    frame.remove();
  });
});

group('export (2026-12-23)', () => {
  const line = (o) => ({ v: 2, type: 'answer', ts: '2026-12-01T12:00:00Z', tz: -180, session: 's-x', round: 'r-1', set: 'world', layer: 'location',
                         qtype: 'name', scope: 'africa', mode: 'normal', tries: 2, ms: 1500, left: 1, first_today: true, ...o });
  const lines = [line({ seq: 1, target: 'CIV', clicked: null, typed: '=1+1, "x"', correct: false, attempt: 1 }),
                 line({ seq: 2, target: 'CIV', clicked: 'CIV', typed: 'Ivory Coast', correct: true, attempt: 2, ts: '2026-12-01T12:00:02Z' })];
  test('the spreadsheet has one row per question, with names, local time and safe cells', () => {
    const [head, row, end] = toCsv(readLog(lines).asks, new Map([['world', world]])).split('\r\n');
    ok(head.startsWith('\ufeffdate,time,map,quiz'), head);
    eq(row, '2026-12-01,09:00:00,World,Countries,Africa,Type,normal,Côte d\'Ivoire,no,2nd try,"\'=1+1, ""x""; Ivory Coast",3.0,no,s-x|r-1');
    eq(end, '');
  });
  test('the full log comes back as it went in; in the app it goes through export_save', async () => {
    eq(parseLog(toJsonLines(lines)), lines);
    let sent = null;
    const said = await saveFile('a.csv', 'x', { invoke: async (cmd, args) => { sent = [cmd, args]; return 'C:/Downloads/a.csv'; } });
    eq([sent, said], [['export_save', { name: 'a.csv', text: 'x' }], 'Saved C:/Downloads/a.csv']);
  });
});

group('smooth zooming (2026-12-23): the land is a picture, moved during a zoom and painted when it ends', () => {
  let stage = null, map = null;
  const land = () => stage.querySelector('.map-land'), root = () => stage.querySelector('.map-root');
  const paintedAt = () => stage.querySelector('.zoom-layer').getAttribute('transform');
  const at = (lonLat) => { const r = stage.getBoundingClientRect(), [x, y] = map.project(lonLat); return { clientX: r.left + x, clientY: r.top + y }; };
  const wheel = (deltaY, spot, more = {}) => {
    const e = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true, ...at(spot), ...more });
    root().dispatchEvent(e);
    return e;
  };
  const ended = () => new Promise((done) => { let once = false; map.onZoomEnd(() => { if (!once) { once = true; done(); } }); });
  // Where the land is drawn on screen, by the browser's own reckoning.
  const drawnBox = (id) => { const r = stage.querySelector(`.areas [data-id="${id}"]`).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
  const same = (a, b, what) => ok(a.every((v, i) => Math.abs(v - b[i]) < 0.6), `${what}: ${a.map((v) => v.toFixed(1))} and ${b.map((v) => v.toFixed(1))}`);
  const PARIS = [2.35, 48.86];

  test('set up a map that zooms', () => {
    stage = document.createElement('div');
    stage.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:500px;z-index:9';   // on screen: elementFromPoint needs it
    document.body.append(stage);
    map = createMap(stage, { places: world.places, shapes: world.shapes });
    map.setView(world.scopes[0]);
    map.setZoomable(true);
  });
  test('a wheel or trackpad zoom moves the picture; it is painted once, at the end, in the same spot', async () => {
    const before = paintedAt(), end = ended();
    for (let i = 0; i < 10; i++) wheel(-20, PARIS);
    wheel(-3, PARIS, { ctrlKey: true });   // a pinch comes as Ctrl + wheel
    ok(map.k > 1.3, 'it did not zoom: ' + map.k);
    eq(paintedAt(), before);
    ok(land().style.transform, 'the picture did not move');
    const moved = drawnBox('FRA');
    await end;
    eq(land().style.transform, '');
    ok(paintedAt() !== before, 'the land was not painted at the end');
    same(moved, drawnBox('FRA'), 'France, moved and painted');
  });
  test('stretched too far, or short of an edge, it is painted before the end', async () => {
    map.resetZoom();
    const end = ended(), before = paintedAt();
    for (let i = 0; i < 12; i++) wheel(-100, PARIS);   // over 3x
    ok(paintedAt() !== before, 'still the first picture at ' + map.k);
    await end;
    map.zoomAt(PARIS, 8);
    const out = ended();
    for (let i = 0; i < 20; i++) {
      wheel(60, PARIS);
      const r = land().getBoundingClientRect(), s = stage.getBoundingClientRect();
      ok(r.left <= s.left + 1 && r.top <= s.top + 1 && r.right >= s.right - 1 && r.bottom >= s.bottom - 1, 'a bare edge at ' + map.k);
    }
    await out;
  });
  test('a click while the zoom is still settling counts as the country there', async () => {
    map.zoomAt(PARIS, 4);
    const got = [], end = ended();
    map.onClick((id) => got.push(id));
    wheel(-20, PARIS);
    const spot = at(PARIS);
    document.elementFromPoint(spot.clientX, spot.clientY).dispatchEvent(new MouseEvent('click', { bubbles: true, ...spot }));
    eq(got, ['FRA']);
    await end;
  });
  test('a pinch never zooms the page, even when the map can zoom no further', () => {
    map.resetZoom();
    ok(wheel(50, PARIS, { ctrlKey: true }).defaultPrevented, 'the browser would zoom the page');
    eq(map.k, 1);
    stage.remove();
  });
});

group('zoom by area (2026-12-23)', () => {
  test('each area has its own zoom, and it changes gradually between them', () => {
    for (const a of ZOOM_AREAS) ok(Math.abs(zoomAtSpot(a.at) / a.k - 1) < 0.25, `${a.name}: ${zoomAtSpot(a.at)} for ${a.k}`);
    for (let lon = -180; lon < 180; lon += 3) {
      for (let lat = -50; lat <= 70; lat += 10) {
        const jump = zoomAtSpot([lon + 1, lat]) / zoomAtSpot([lon, lat]);
        ok(jump > 0.8 && jump < 1.25, `a jump of ${jump.toFixed(2)} at ${lon}, ${lat}`);
      }
    }
  });
  test('a country too big for the window is zoomed out until it fits', () => {
    eq(zoomToFit([5, 48], 0.5), 1.2);
    eq(zoomToFit([5, 48], 0.01), zoomAtSpot([5, 48]));
  });
});

let passed = 0;
const failures = [];
// ?part=2/3 runs every third group, starting with the second, so the page can
// run in parts side by side. Each part needs a server of its own (another
// port: the groups share what the browser remembers and the scratch log).
const [part, parts] = (new URLSearchParams(location.search).get('part') ?? '1/1').split('/').map(Number);
// ?only=flags runs just the groups with that in their name.
const only = new URLSearchParams(location.search).get('only') ?? '';
for (const g of groups.filter((g, i) => i % parts === part - 1 && g.name.includes(only))) {
  const list = document.createElement('ul');
  const heading = document.createElement('h2');
  heading.textContent = g.name;
  results.append(heading, list);
  for (const t of g.tests) {
    const item = document.createElement('li');
    try {
      await t.fn();
      item.className = 'pass';
      item.textContent = t.name;
      passed++;
    } catch (err) {
      item.className = 'fail';
      item.textContent = `${t.name}\n      ${err.message}`;
      failures.push({ group: g.name, test: t.name, message: err.message });
    }
    list.append(item);
  }
}
const summary = document.getElementById('summary');
summary.textContent = failures.length
  ? `${failures.length} failed, ${passed} passed`
  : `all ${passed} passed`;
summary.classList.toggle('bad', failures.length > 0);
document.title = failures.length ? `✗ ${failures.length} failed` : `✓ ${passed} passed`;
window.testResults = { passed, failed: failures.length, failures };
