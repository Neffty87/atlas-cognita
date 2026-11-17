// Checks for the game's logic, run in the browser (there's no Node here):
// open /tests/ while the preview server is running. Every line should say ok.
// The result is also in window.testResults, for automated checks.
//
// To add a check: test('what should be true', () => { eq(actual, expected); })
// inside a group. A test can be async.

import { SETTINGS, MODES, shownResults, lockedPlaces, newRound, click, skip, current, score, misses, elapsed, shuffled, askKey,
         markGuess, outcome } from '../src/game.js';
import { QUESTIONS } from '../src/questions.js';
import { createStore, parseLog } from '../src/store.js';
import { loadSet, placesInScope } from '../src/sets.js';
import { createMap, MAP_SETTINGS, clipConvex, hitCells } from '../src/map.js';
import { DEFAULT_SETTINGS, SETTINGS_KEY, TOGGLES, cleanSettings, loadSettings, saveSettings, applySettings } from '../src/settings.js';
import { edgeTicks } from '../src/ticks.js';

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
                    now: 0, rng: seeded(7), ...extra });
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
  test("normal mode: a place answered this round can't be clicked again", () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'AAA', 1);
    eq(click(r, 'AAA', 2).kind, 'ignored');
    eq(r.attempt, 1);
    eq(click(r, 'CCC', 3).kind, 'wrong');
  });
  test('normal mode: the revealed answer can still be clicked to go on', () => {
    const r = makeRound({ settings: { ...inOrder, maxAttempts: 1 } });
    click(r, 'X', 1);
    eq(click(r, 'AAA', 2).kind, 'next');
  });
  test('normal mode: answered places are locked, but not a revealed one waiting to be clicked', () => {
    const r = makeRound({ settings: inOrder });
    click(r, 'AAA', 1);
    eq(lockedPlaces(r), ['AAA']);
    skip(r, 2);                       // BBB is revealed
    eq(lockedPlaces(r), ['AAA']);
    click(r, 'BBB', 3);               // go on
    eq(lockedPlaces(r), ['AAA', 'BBB']);
  });
  test('hard mode locks nothing', () => {
    const r = makeRound({ mode: 'hard', settings: inOrder });
    click(r, 'AAA', 1); skip(r, 2);
    eq(lockedPlaces(r), []);
  });
  test('hard mode: two tries, and answered places can be clicked (as a wrong answer)', () => {
    const r = makeRound({ mode: 'hard', settings: inOrder });
    eq(r.settings.maxAttempts, MODES.hard.maxAttempts);
    eq(MODES.hard.maxAttempts, MODES.normal.maxAttempts - 1);
    click(r, 'AAA', 1);
    const res = click(r, 'AAA', 2);
    eq([res.kind, res.event.clicked, res.revealed], ['wrong', 'AAA', false]);
    eq(click(r, 'DDD', 3).revealed, true);
  });
  test('hard mode colours only the latest answered place; normal colours all', () => {
    const hard = makeRound({ mode: 'hard', settings: inOrder });
    const normal = makeRound({ settings: inOrder });
    for (const r of [hard, normal]) { click(r, 'AAA', 1); click(r, 'BBB', 2); }
    eq(shownResults(hard), ['BBB']);
    eq(shownResults(normal), ['AAA', 'BBB']);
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

group('game: guesses', () => {
  test('a right answer marked as a guess counts as a miss, and un-marking restores it', () => {
    const r = makeRound({ settings: { ...SETTINGS, shuffle: false } });
    click(r, 'AAA', 1);                     // first try
    click(r, 'X', 2); click(r, 'BBB', 3);   // second try
    eq([outcome(r, 'AAA'), outcome(r, 'BBB'), outcome(r, 'CCC')], [1, 2, undefined]);
    markGuess(r, 'AAA', true);
    markGuess(r, 'BBB', true);
    eq([outcome(r, 'AAA'), outcome(r, 'BBB')], ['guess', 'guess']);
    eq(score(r).firstTry, 0);
    eq(misses(r).map((p) => p.id), ['AAA', 'BBB']);
    markGuess(r, 'AAA', false);
    eq(outcome(r, 'AAA'), 1);
    eq(score(r).firstTry, 1);
    eq(misses(r).map((p) => p.id), ['BBB']);
  });
  test('a missed place reads as miss', () => {
    const r = makeRound({ settings: { ...SETTINGS, shuffle: false } });
    skip(r, 1);
    eq(outcome(r, 'AAA'), 'miss');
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
  test('defaults: follow Windows, everything shown', () => {
    eq(loadSettings(fakeStorage()), { theme: 'system', outlines: true, graticule: true, latLabels: true, lonLabels: true });
  });
  test('settings are saved and read back', () => {
    const st = fakeStorage();
    const mine = { ...DEFAULT_SETTINGS, theme: 'dark', outlines: false, lonLabels: false };
    ok(saveSettings(mine, st));
    eq(loadSettings(st), mine);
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
    applySettings({ ...DEFAULT_SETTINGS, theme: 'light', graticule: false, latLabels: false }, el);
    eq(el.getAttribute('data-theme'), 'light');
    eq([el.getAttribute('data-graticule'), el.getAttribute('data-lat-labels')], ['off', 'off']);
    eq([el.hasAttribute('data-outlines'), el.hasAttribute('data-lon-labels')], [false, false]);
    applySettings(DEFAULT_SETTINGS, el);
    eq(TOGGLES.filter((t) => el.hasAttribute(t.attr)), []);
  });
});

// The game page in a frame: the menu's settings change the page, and come back after a reload.
group('settings on the game page', () => {
  const saved = localStorage.getItem(SETTINGS_KEY);
  let frame;
  const doc = () => frame.contentDocument;
  const $f = (sel) => doc().querySelector(sel);
  const css = (sel, prop) => frame.contentWindow.getComputedStyle($f(sel)).getPropertyValue(prop);
  const pressed = () => [...doc().querySelectorAll('[data-toggle]')].map((b) => b.getAttribute('aria-pressed'));
  async function openGame() {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;left:-5000px;top:0;width:1024px;height:700px';
    frame.src = '../index.html';
    document.body.appendChild(frame);
    for (let i = 0; i < 100 && !(frame.contentWindow?.geo && $f('#ticks .lat text')); i++) await wait(50);
    ok(frame.contentWindow.geo, 'the game did not start');
  }
  function restore() {
    frame?.remove();
    if (saved === null) localStorage.removeItem(SETTINGS_KEY); else localStorage.setItem(SETTINGS_KEY, saved);
  }

  test('each toggle hides its element; the theme sets data-theme and the colours', async () => {
    localStorage.removeItem(SETTINGS_KEY);
    await openGame();
    eq(doc().documentElement.getAttribute('data-theme'), 'system');
    ok(doc().querySelectorAll('#ticks .lat text').length > 0, 'no latitude labels to start with');
    ok(doc().querySelectorAll('#ticks .lon text').length > 0, 'no longitude labels to start with');
    const sea = css('.sphere', 'fill');
    ok(css('.place.askable', 'stroke') !== sea, 'outlines should differ from the sea');
    ok(css('.graticule', 'stroke') !== 'rgba(0, 0, 0, 0)', 'lat/long lines should show');

    $f('[data-toggle="outlines"]').click();
    eq(css('.place.askable', 'stroke'), sea);        // gaps in the sea's colour, not borders
    $f('[data-toggle="graticule"]').click();
    eq(css('.graticule', 'stroke'), 'rgba(0, 0, 0, 0)');
    $f('[data-toggle="latLabels"]').click();
    eq([css('#ticks .lat', 'display'), css('#ticks .lon', 'display')], ['none', 'inline']);
    $f('[data-toggle="lonLabels"]').click();
    eq(css('#ticks .lon', 'display'), 'none');
    eq(pressed(), ['false', 'false', 'false', 'false']);

    $f('[data-theme-pick="dark"]').click();
    eq(doc().documentElement.getAttribute('data-theme'), 'dark');
    eq(css('body', 'background-color'), 'rgb(51, 51, 51)');
    $f('[data-theme-pick="light"]').click();
    eq(css('body', 'background-color'), 'rgb(246, 246, 246)');
    eq($f('[data-theme-pick="light"]').getAttribute('aria-pressed'), 'true');
  });
  test('the settings are remembered after a reload', async () => {
    try {
      await openGame();
      const root = doc().documentElement;
      eq(root.getAttribute('data-theme'), 'light');
      eq(TOGGLES.map((t) => root.getAttribute(t.attr)), ['off', 'off', 'off', 'off']);
      eq(pressed(), ['false', 'false', 'false', 'false']);
      ok($f('[data-theme-pick="light"]').classList.contains('pressed'), 'the Light button is not shown as picked');
      $f('[data-toggle="outlines"]').click();
      eq(JSON.parse(localStorage.getItem(SETTINGS_KEY)).outlines, true);
    } finally {
      restore();
    }
  });
});

group('look', () => {
  test('app.css uses named values only: no raw colours', async () => {
    const text = (await (await fetch('../src/app.css')).text()).replace(/\/\*[\s\S]*?\*\//g, '');
    const raw = text.match(/#[0-9a-f]{3,8}\b(?=[^{}]*;)|\b(rgba?|hsla?|oklch|oklab|lab|lch|color)\(/gi) || [];
    eq(raw, []);
  });
});

// ----- run them all and show the results -----

const results = document.getElementById('results');
let passed = 0;
const failures = [];
for (const g of groups) {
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
