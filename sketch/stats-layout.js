// Sketch (2026-11-20): four ways to organise the stats page, on the real
// page. This moves stats.html's sections into a new arrangement, then loads
// src/stats-page.js, which fills them as usual: filters, map views, picks,
// tables and charts all still work. ?layout=a|b|c|d (remembered). Words, the
// report's rules and every threshold here are placeholders (Tyler's call).
// Not maintained once Tyler picks; what he picks moves into the real page.

import * as S from '../src/stats.js';
import { dayNumber, dayFromNumber } from '../src/history.js';

const $ = (sel, root = document) => root.querySelector(sel);
const params = new URLSearchParams(location.search);
const KEY = 'geo-trainer.stats-sketch';

const LAYOUTS = [
  { id: 'a', label: 'A · Chapters', what: 'One page in four chapters (Overview, Places, Habits, More); the links in the header jump to each.' },
  { id: 'b', label: 'B · Tabs', what: 'One screen per question. Map has a list beside it, ranked by what the map shows.' },
  { id: 'c', label: 'C · Map is the page', what: 'Map and Time, each a column of numbers beside a big picture. The column follows the view; raw tables are behind Tables.' },
  { id: 'd', label: 'D · Report', what: 'A written report with the charts it talks about. Links in the text show that place or pair on the map.' },
];

let mem = {};
try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* not remembered */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* not remembered */ } };
const layout = LAYOUTS.some((l) => l.id === params.get('layout')) ? params.get('layout')
  : LAYOUTS.some((l) => l.id === mem.layout) ? mem.layout : 'a';
mem.layout = layout;
save();
document.body.dataset.layout = layout;

// ----- small helpers (as in stats-page.js) -----

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : String(k));
  return e;
}
const sec = (id) => document.getElementById(id);
const pct = (r) => (r === null || r === undefined ? '–' : Math.round(r * 100) + '%');
const secs = (ms) => (ms === null || ms === undefined ? '–' : (ms / 1000).toFixed(1) + ' s');
const num = (n) => n.toLocaleString();
function mins(ms) {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
function dayLabel(day) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
const plural = (n, word) => `${num(n)} ${word}${n === 1 ? '' : 's'}`;
const ratebar = (r) => el('span', { class: 'ratebar' }, el('i', { style: `width:${Math.round((r ?? 0) * 100)}%` }));

let g = null;  // window.geoStats, once the page has booted
const nameOf = (id) => g.set.byId.get(id)?.name ?? id;
const scopeOfRegion = (region) => g.set.scopes.find((s) => s.regions?.length === 1 && s.regions[0] === region);
const scopeName = (id) => g.set.scopes.find((s) => s.id === id)?.name ?? id;
const asked = () => [...g.placeStats.values()].filter((p) => p.asked);
const hardest = (n, min = 1) => asked().filter((p) => p.asked >= min).sort(S.troubleOrder).slice(0, n);
const pairsHere = () => g.mixPairs.filter((p) => g.placeStats.has(p.a) && g.placeStats.has(p.b));
const isPair = (p) => g.pair && g.pair.a === p.a && g.pair.b === p.b;

// The height above the map (sticky header), for layouts that fit the map to the window.
function measureAbove() {
  const top = $('#top');
  const h = top && getComputedStyle(top).display !== 'none' ? top.offsetHeight : 0;
  document.body.style.setProperty('--above', h + 'px');
  document.body.style.setProperty('--sketch', ($('#sketch-bar')?.offsetHeight ?? 0) + 'px');
}

// ----- the switch at the top -----

function sketchBar() {
  if (layout === 'c') { $('#sketch-bar').remove(); return; }  // Tyler picked C (2026-11-20)
  const here = LAYOUTS.find((l) => l.id === layout);
  const go = (id) => { const p = new URLSearchParams(location.search); p.set('layout', id); location.search = p.toString(); };
  $('#sketch-bar').replaceChildren(
    el('span', { class: 'muted' }, 'Layout sketch'),
    el('div', { class: 'seg' }, LAYOUTS.map((l) => el('button', { 'aria-pressed': String(l.id === layout), onclick: () => go(l.id) }, l.label))),
    el('span', { class: 'what' }, here.what),
  );
}

// ----- A: chapters -----

const CHAPTERS = [
  { id: 'overview', title: 'Overview', lede: 'How you are doing, at a glance.', ids: ['summary', 'c-rolling'] },
  { id: 'places', title: 'Places', lede: 'Which places you know, which you don’t, and what you mix up.', ids: ['map-section', 'c-regions', 'c-places', 'c-mixups'] },
  { id: 'habits', title: 'Habits', lede: 'How much and when you play.', ids: ['c-calendar', 'c-days', 'c-rounds', 'c-hours'] },
  { id: 'more', title: 'More', lede: 'Breakdowns: by mode, and how fast first tries are.', ids: ['c-modes', 'c-speed'] },
];

function buildA() {
  sec('summary').classList.add('wide');
  sec('map-section').classList.add('wide');
  $('main').replaceChildren(...CHAPTERS.map((c) => el('section', { class: 'chapter', id: 'ch-' + c.id },
    el('div', { class: 'chapter-head' }, el('h2', {}, c.title), el('p', { class: 'muted' }, c.lede)),
    el('div', { class: 'grid2' }, c.ids.map(sec)))));
  const jump = el('div', { class: 'seg', id: 'jump' }, CHAPTERS.map((c) => el('button', {
    'data-ch': c.id, onclick: () => sec('ch-' + c.id).scrollIntoView({ behavior: 'smooth' }),
  }, c.title)));
  $('#filters').prepend(el('div', { class: 'filter' }, el('div', { class: 'muted' }, 'Go to'), jump));
  const mark = () => {
    const line = $('#top').getBoundingClientRect().bottom + 40;
    let on = CHAPTERS[0].id;
    for (const c of CHAPTERS) if (sec('ch-' + c.id).getBoundingClientRect().top <= line) on = c.id;
    if (innerHeight + scrollY >= document.body.scrollHeight - 4) on = CHAPTERS[CHAPTERS.length - 1].id;
    for (const b of jump.children) b.setAttribute('aria-pressed', String(b.dataset.ch === on));
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
}

// ----- B: tabs -----

const TABS = [
  { id: 'map', label: 'Map', ids: [] },
  { id: 'progress', label: 'Progress', ids: ['summary', 'c-rolling', 'c-regions', 'c-modes', 'c-speed'] },
  { id: 'habits', label: 'Habits', ids: ['c-calendar', 'c-days', 'c-hours', 'c-rounds'] },
  { id: 'tables', label: 'Tables', ids: ['c-places', 'c-mixups'] },
];
let tab = TABS.some((t) => t.id === mem.tab) ? mem.tab : 'map';
let sideAll = false;

function buildB() {
  sec('summary').classList.add('wide');
  $('main').replaceChildren(
    el('div', { class: 'tab', id: 'tab-map' },
      el('div', { class: 'map-and-list' }, sec('map-section'), el('aside', { id: 'side-list' }))),
    ...TABS.slice(1).map((t) => el('div', { class: 'tab', id: 'tab-' + t.id }, el('div', { class: 'grid2' }, t.ids.map(sec)))),
  );
  $('#filters').prepend(el('div', { class: 'filter' }, el('div', { class: 'muted' }, 'Show'),
    el('div', { class: 'seg', id: 'tabs' }, TABS.map((t) => el('button', { 'data-tab': t.id, onclick: () => showTab(t.id) }, t.label)))));
  showTab(tab, { first: true });
}

function showTab(id, { first = false } = {}) {
  tab = id;
  mem.tab = id;
  save();
  for (const t of TABS) sec('tab-' + t.id).hidden = t.id !== id;
  for (const b of $('#tabs').children) b.setAttribute('aria-pressed', String(b.dataset.tab === id));
  if (!first && g) g.renderCharts();  // drawn at width 0 while hidden
  if (!first) scrollTo(0, 0);
}

// The list beside the map, ranked by what the map shows.
function sideList() {
  const box = sec('side-list');
  const view = g.state.view;
  let head, rows, total;
  if (view === 'mixups') {
    const all = pairsHere();
    head = 'Mixed up most';
    total = all.length;
    rows = (sideAll ? all : all.slice(0, 20)).map((p) => el('li', {}, el('button', {
      class: isPair(p) ? 'on' : null, onclick: () => g.pickPair(p),
    }, el('span', {}, `${nameOf(p.a)} ↔ ${nameOf(p.b)}`), el('span', {}), el('span', { class: 'val' }, `${p.n}×`))));
    if (!all.length) rows = [el('li', { class: 'muted' }, 'Nothing mixed up 3 times or more.')];
  } else {
    const ps = asked();
    const maxMs = Math.max(...ps.map((p) => p.medianMs ?? 0), 1), maxAsked = Math.max(...ps.map((p) => p.asked), 1);
    const sorts = {
      rate: ['Hardest first', S.troubleOrder, (p) => p.rate, (p) => `${p.first} of ${p.asked}`],
      speed: ['Slowest first', (a, b) => (b.medianMs ?? -1) - (a.medianMs ?? -1), (p) => (p.medianMs ?? 0) / maxMs, (p) => secs(p.medianMs)],
      asked: ['Most asked first', (a, b) => b.asked - a.asked, (p) => p.asked / maxAsked, (p) => num(p.asked)],
    };
    const [title, order, bar, val] = sorts[view] ?? sorts.rate;
    const all = ps.sort(order);
    head = title;
    total = all.length;
    rows = (sideAll ? all : all.slice(0, 20)).map((p) => el('li', {}, el('button', {
      class: g.selected === p.id ? 'on' : null, onclick: () => g.pick(g.selected === p.id ? null : p.id),
    }, el('span', {}, p.name), ratebar(bar(p)), el('span', { class: 'val' }, val(p)))));
  }
  box.replaceChildren(
    el('h2', { class: 'caption' }, head),
    el('ul', { class: 'rows' }, rows),
    total > 20 ? el('button', { class: 'more', onclick: () => { sideAll = !sideAll; sideList(); } }, sideAll ? 'Show fewer' : `Show all ${total}`) : null,
  );
}

// ----- C: the map is the page (round 2, Tyler 2026-11-20) -----
// Two screens of the same shape, Map and Time: a column of numbers beside a
// big picture (the map, or a calendar). The column follows the map view
// (Recall, Speed, Mix-ups, Times asked) on both screens. The region switch
// is always at the top of the column. Raw tables are behind Tables.

let cScreen = mem.cscreen === 'time' ? 'time' : 'map';
let tablesOpen = false;
let trendShown = null;  // which chart sits under the calendar (real ones need a redraw when shown)
const TABLE_IDS = ['c-places', 'c-regions', 'c-rounds', 'c-mixups', 'c-modes', 'c-hours', 'c-speed'];
const MODE_NAMES = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

function buildC() {
  // Navigation: what you're looking at (the view tabs, Map or Time).
  const tabs = el('nav', { id: 'c-tabs', 'aria-label': 'Views' },
    sec('views'),
    el('span', { class: 'spacer' }),
    el('div', { class: 'seg', id: 'c-screens' }, [['map', 'Map'], ['time', 'Time']].map(([id, label]) =>
      el('button', { 'data-screen': id, onclick: () => setScreen(id) }, label))),
    el('button', { id: 'c-tables', 'aria-pressed': 'false', onclick: () => setTables(!tablesOpen) }, 'Tables'),
    sec('back'),
  );
  // Filters: which asks count. One line that says what's on; it opens the panel.
  const col = el('aside', { id: 'col' },
    el('div', { id: 'col-scopes', class: 'seg' }),
    el('button', { id: 'col-filter', 'aria-expanded': 'false', 'aria-controls': 'filter-panel', onclick: () => setFilters(!filtersOpen) }),
    el('div', { id: 'filter-panel', hidden: true },
      ...['f-range', 'f-modes', 'f-first'].map((id) => sec(id).closest('.filter')), sec('f-day-wrap')),
    el('div', { id: 'col-back' }),
    el('div', { id: 'level' }),
    sec('detail'),
    el('p', { class: 'note muted', id: 'col-note' }));
  const block = (id) => el('section', { class: 'block', id }, el('h2', { class: 'caption' }), el('div', { class: 'plot' }), el('p', { class: 'note muted' }));
  const time = el('section', { id: 'c-time' }, block('t-cal'), block('t-trend'), sec('c-rolling'), sec('c-days'));
  const tables = el('div', { id: 'c-more', hidden: true },
    el('div', { class: 'more-head' }, el('h2', {}, 'Tables'), el('button', { onclick: () => setTables(false) }, 'Close')),
    el('div', { class: 'grid2' }, TABLE_IDS.map(sec)));
  // Still drawn by stats-page.js, but not part of this layout.
  const unused = el('div', { hidden: true }, sec('summary'), sec('c-calendar'));
  $('main').replaceChildren(el('div', { id: 'c-stage' }, col, tabs, sec('map-section'), time, tables), unused);
  sec('mapwrap').append(sec('view-rank'));  // By value / By rank sits over the map, by its colour key
  sec('detail').classList.remove('panel');
  // A place or pair picked in a table or the mix-up grid: back to the map to see it.
  tables.addEventListener('click', (e) => {
    if (e.target.closest('tr.pick, ul.pairs li, .grid-cell')) {
      setTimeout(() => { if (g?.selected || g?.pair) { setTables(false); setScreen('map'); } }, 0);
    }
  });
  setScreen(cScreen, { first: true });
}

function setScreen(id, { first = false } = {}) {
  cScreen = id;
  mem.cscreen = id;
  save();
  document.body.dataset.cscreen = id;
  for (const b of sec('c-screens').children) b.setAttribute('aria-pressed', String(b.dataset.screen === id));
  if (!first && g) { trendShown = null; column(); if (id === 'time') timeScreen(); }
}

let filtersOpen = false;
function setFilters(on) {
  filtersOpen = on;
  sec('filter-panel').hidden = !on;
  sec('col-filter').setAttribute('aria-expanded', String(on));
  if (g) filterLine();
}

// The filter line: each part in plain ink at its default, in blue when it
// narrows what's counted.
const RANGE_WORDS = { all: 'All time', year: 'Last year', '3m': 'Last 3 months', month: 'Last month', week: 'Last week', today: 'Today' };
function filterLine() {
  const st = g.state;
  const modes = Object.keys(MODE_NAMES);
  const parts = [
    st.day ? [`Only ${dayLabel(st.day)}`, true] : [RANGE_WORDS[st.range] ?? st.range, st.range !== 'all'],
    st.modes.length === modes.length ? ['all modes', false] : [andWords(st.modes.map((m) => MODE_NAMES[m])) + ' only', true],
    st.firstOfDay ? ['first ask of the day', true] : ['every ask', false],
  ];
  sec('col-filter').replaceChildren(
    ...parts.flatMap(([text, changed], i) => [i ? ' · ' : '', el('span', { class: changed ? 'changed' : null }, text)]),
    el('span', { class: 'chev', 'aria-hidden': 'true' }, filtersOpen ? ' ▴' : ' ▾'));
  sec('col-filter').title = filtersOpen ? 'Hide the filters' : 'Change the filters';
}
const andWords = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

function setTables(on) {
  tablesOpen = on;
  sec('c-more').hidden = !on;
  sec('c-tables').setAttribute('aria-pressed', String(on));
  if (on) { sec('c-more').scrollTop = 0; g?.renderCharts(); trendShown = null; }
}

// ----- numbers for the column -----

const keyOf = (a, b2) => (a < b2 ? a + '|' + b2 : b2 + '|' + a);
function mixKeys() { return new Set(pairsHere().map((p) => keyOf(p.a, p.b))); }
// An ask with a wrong click that belongs to a mix-up pattern (3+ times).
function isMixAsk(a, keys) { return a.wrong.some((c) => c && keys.has(keyOf(a.target, c))); }
// Mix-ups a place is part of, either way round (pairs seen 3+ times).
function mixCountOf(id) { return pairsHere().reduce((s, p) => s + (p.a === id || p.b === id ? p.n : 0), 0); }

// Places mixed up with each other (round 3, Tyler: a place may be in more
// than one group). A group is a set of places every two of which have been
// clicked for each other at least once, where each place has a pattern pair
// (3+ times) inside the group. Found as the largest such sets (cliques of the
// "ever mixed up" graph, trimmed to places with a pattern pair inside, then
// sets inside bigger ones dropped). Total = every mix-up between its places.
let groupCache = { cur: null, groups: [] };
function mixGroups() {
  if (groupCache.cur === g.cur) return groupCache.groups;
  const all = S.mixUps(g.cur.asks, { min: 1 }).bothWays.filter((p) => g.placeStats.has(p.a) && g.placeStats.has(p.b));
  const w = new Map(all.map((p) => [keyOf(p.a, p.b), p.n]));
  const n = (a, b2) => w.get(keyOf(a, b2)) ?? 0;
  const nodes = [...new Set(all.filter((p) => p.n >= 3).flatMap((p) => [p.a, p.b]))];
  const found = [];
  const grow = (R, P, X) => {  // Bron–Kerbosch: every largest set of places all mixed up with each other
    if (!P.length && !X.length) { found.push(R); return; }
    for (const v of [...P]) {
      grow([...R, v], P.filter((u) => n(v, u) >= 1), X.filter((u) => n(v, u) >= 1));
      P = P.filter((u) => u !== v);
      X.push(v);
    }
  };
  grow([], nodes, []);
  let sets = found.map((c) => {
    for (;;) {
      const keep = c.filter((a) => c.some((b2) => b2 !== a && n(a, b2) >= 3));
      if (keep.length === c.length) return c;
      c = keep;
    }
  }).filter((c) => c.length > 1);
  sets = [...new Map(sets.map((c) => [c.slice().sort().join('|'), c])).values()];
  sets = sets.filter((c) => !sets.some((d) => d.length > c.length && c.every((x) => d.includes(x))));
  const groups = sets.map((c) => {
    const pairs = all.filter((p) => c.includes(p.a) && c.includes(p.b));
    const inGroup = (id) => pairs.reduce((t, p) => t + (p.a === id || p.b === id ? p.n : 0), 0);
    return { ids: c.slice().sort((a, b2) => inGroup(b2) - inGroup(a)), pairs: pairs.sort((a, b2) => b2.n - a.n), n: pairs.reduce((t, p) => t + p.n, 0) };
  }).sort((a, b2) => b2.n - a.n);
  groupCache = { cur: g.cur, groups };
  return groups;
}

// Zoom the map to a group's places (anchors at zoom 1, padded).
function zoomTo(ids) {
  const m = g.map, [W, H] = m.size;
  const pts = ids.map((id) => m.baseXY(g.set.byId.get(id).anchor)).filter(Boolean);
  if (!pts.length || !W) return;
  const pad = 50 + Math.max(...ids.map((id) => m.sizeOf(id) ?? 0)) / 2;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.max(1, Math.min(10, W / (x1 - x0 + 2 * pad), H / (y1 - y0 + 2 * pad)));
  m.setTransform({ x: W / 2 - k * (x0 + x1) / 2, y: H / 2 - k * (y0 + y1) / 2, k }, 700);
}

// The view's number for a list of asks (a day, an hour block, a mode).
function measure(view, asks, keys) {
  if (view === 'rate') return asks.length ? asks.filter((a) => a.firstTry).length / asks.length : null;
  if (view === 'speed') { const ms = asks.map(S.correctMs).filter((v) => v !== null); return ms.length ? S.median(ms) : null; }
  if (view === 'mixups') return asks.filter((a) => isMixAsk(a, keys)).length;
  return asks.length;
}
const fmtView = (view, v) => (v === null || v === undefined ? '–' : view === 'rate' ? pct(v) : view === 'speed' ? secs(v) : num(v));

// Ranked rows: [{ label, v, val (text), frac (0..1), on, click, title }].
function rows(items, cls = '') {
  if (!items.length) return el('p', { class: 'muted' }, 'Nothing here yet.');
  return el('ul', { class: 'rows ' + cls }, items.map((x) => el('li', {}, el('button', { class: x.on ? 'on' : null, onclick: x.click, title: x.title ?? null },
    el('span', {}, x.label), cls === 'groups' ? null : ratebar(x.frac), el('span', { class: 'val' }, x.val)))));
}
const part = (title, ...kids) => [el('h3', {}, title), ...kids];
// Each value's share of the largest (for bars of amounts and times).
const ofMax = (items) => { const m = Math.max(...items.map((x) => x.v ?? 0), 0) || 1; for (const x of items) x.frac = (x.v ?? 0) / m; return items; };

function asksByRegion() {
  const m = new Map();
  for (const a of g.cur.asks) { const r = g.set.byId.get(a.target)?.region; if (!m.has(r)) m.set(r, []); m.get(r).push(a); }
  return m;
}
const regionScopes = () => g.set.scopes.filter((s) => s.regions?.length === 1);

// ----- the column -----

function column() {
  const scope = g.state.scope, view = g.state.view;
  filterLine();
  sec('col-scopes').replaceChildren(...g.set.scopes.map((s) => el('button', {
    'aria-pressed': String(s.id === scope), onclick: () => { if (s.id !== scope) g.setScope(s.id); },
  }, s.name)));
  const place = cScreen === 'map' && g.selected && g.set.byId.get(g.selected);
  sec('col-back').replaceChildren(...(place ? [el('button', { class: 'back', onclick: () => g.pick(null) }, `‹ Back to ${scopeName(scope)}`)] : []));
  sec('col-note').textContent = cScreen === 'map' && !place ? (g.views.find((v) => v.id === view)?.note ?? '') : '';
  const level = sec('level');
  level.hidden = Boolean(place);
  if (place) return;
  const s = S.summary(g.cur.asks, g.cur.rounds, g.today);
  const n = g.cur.asks.length;
  const head = [el('h2', {}, scopeName(scope)),
    el('p', { class: 'big' }, n ? `${num(n)} asks · Recall ${pct(s.total.rate)}` : 'Nothing asked here yet.')];
  if (g.state.day) head.push(el('p', {}, `Only ${dayLabel(g.state.day)} · `, el('button', { class: 'linkish', onclick: () => g.setDay(null) }, 'show every day')));
  if (!n) { level.replaceChildren(...head); return; }
  level.replaceChildren(...head, ...(cScreen === 'map' ? mapColumn(scope, view) : timeColumn(view, s)));
}

function mapColumn(scope, view) {
  const world = scope === 'world';
  const ps = [...g.placeStats.values()];
  const out = [];
  const regionRows = (fn) => {
    const byR = asksByRegion();
    return regionScopes().map((sc) => ({ label: sc.name, click: () => g.setScope(sc.id), ...fn(sc.regions[0], byR.get(sc.regions[0]) ?? [], sc) }));
  };
  const placeRow = (p, v, val) => ({ label: p.name, v, val, on: g.selected === p.id, click: () => g.pick(p.id) });
  if (view === 'rate') {
    out.push(...part('Over time', spark(rollingRecall(g.cur.asks), { view })));
    if (world) out.push(...part('Regions', rows(regionRows((r, asks) => { const v = measure('rate', asks); return { v, frac: v, val: pct(v) }; }))));
    const list = ps.slice().sort((a, b2) => (a.asked ? 0 : 1) - (b2.asked ? 0 : 1) || S.troubleOrder(a, b2));
    out.push(...part(world ? 'Worst places' : 'Countries', rows((world ? list.slice(0, 8) : list).map((p) => ({ ...placeRow(p, p.rate, p.asked ? `${p.first} of ${p.asked}` : 'not asked'), frac: p.rate })))));
  } else if (view === 'speed') {
    out.push(...part('Over time', spark(rollingMedian(g.cur.asks), { view })));
    if (world) out.push(...part('Regions', rows(ofMax(regionRows((r, asks) => { const v = measure('speed', asks); return { v, val: secs(v) }; })))));
    const list = ps.slice().sort((a, b2) => (b2.medianMs ?? -1) - (a.medianMs ?? -1));
    out.push(...part(world ? 'Slowest places' : 'Countries', rows(ofMax((world ? list.slice(0, 8) : list).map((p) => placeRow(p, p.medianMs, p.medianMs === null ? 'not asked' : secs(p.medianMs)))))));
  } else if (view === 'mixups') {
    const groups = mixGroups();
    const gp = g.pair?.ids;
    out.push(...part('Mixed up together', rows(groups.map((grp) => ({
      label: grp.ids.map(nameOf).join(' · '), val: `${grp.n}×`,
      on: gp && gp.length === grp.ids.length && grp.ids.every((id) => gp.includes(id)),
      title: grp.pairs.map((p) => `${nameOf(p.a)} – ${nameOf(p.b)}: ${p.n}`).join('\n'),
      click: () => { g.pickGroup(grp.ids); if (g.pair) zoomTo(grp.ids); else g.map.resetZoom(); },
    })), 'groups')));
    if (world) {
      const pairs = pairsHere();
      out.push(...part('Regions', rows(ofMax(regionRows((r) => {
        const v = pairs.reduce((s, p) => s + (g.set.byId.get(p.a)?.region === r || g.set.byId.get(p.b)?.region === r ? p.n : 0), 0);
        return { v, val: num(v) };
      })))));
    } else {
      const list = ps.map((p) => ({ p, v: mixCountOf(p.id) })).filter((x) => x.v).sort((a, b2) => b2.v - a.v);
      out.push(...part('Countries', rows(ofMax(list.map(({ p, v }) => placeRow(p, v, num(v)))))));
    }
  } else {
    if (world) out.push(...part('Regions', rows(ofMax(regionRows((r, asks, sc) => {
      const count = ps.filter((p) => p.region === r).length;
      return { v: asks.length, val: num(asks.length), title: `${(asks.length / (count || 1)).toFixed(1)} asks per country` };
    })))));
    const list = ps.slice().sort((a, b2) => b2.asked - a.asked);
    out.push(...part(world ? 'Most asked' : 'Countries', rows(ofMax((world ? list.slice(0, 8) : list).map((p) => placeRow(p, p.asked, num(p.asked)))))));
  }
  return out;
}

function timeColumn(view, s) {
  const keys = mixKeys();
  const out = [el('p', { class: 'muted' }, `${plural(s.daysPlayed, 'day')} played since ${dayLabel(s.firstDay)} · streak ${s.streak.current} (longest ${s.streak.longest}) · ${mins(s.total.ms)} · ${plural(s.total.rounds, 'round')}`)];
  // Lately: today and the last 7 days against the 7 before (whatever the
  // time filter says), then the view's number week by week.
  const f = g.filterArgs();
  const timeless = S.applyFilter(g.history, g.set, { scope: f.scope, modes: f.modes, firstOfDay: f.firstOfDay }).asks;
  const t = dayNumber(g.today);
  const within = (from, to) => timeless.filter((a) => { const d = dayNumber(a.day); return d >= from && d <= to; });
  const spans = [['Today', within(t, t)], ['Last 7 days', within(t - 6, t)], ['The 7 days before', within(t - 13, t - 7)]]
    .map(([label, asks]) => ({ label, v: asks.length ? measure(view, asks, keys) : null, title: `${num(asks.length)} asks` }));
  for (const x of spans) x.val = x.v === null ? 'not played' : fmtView(view, x.v);
  out.push(...part('Lately', view === 'rate' ? rows(spans.map((x) => ({ ...x, frac: x.v }))) : rows(ofMax(spans))));
  const [, wk, prev] = spans;
  if (wk.v !== null && prev.v !== null) {
    const change = view === 'rate' ? trend(wk.v, prev.v) : view === 'speed' ? speedTrend(wk.v, prev.v)
      : (wk.v === prev.v ? 'the same' : `${num(Math.abs(wk.v - prev.v))} ${wk.v > prev.v ? 'more' : 'fewer'}`);
    out.push(el('p', { class: 'muted' }, `Last 7 days against the 7 before: ${change}.`));
  }
  const weeks = new Map();
  for (const a of g.cur.asks) {
    const d = dayNumber(a.day), monday = dayFromNumber(d - ((d + 3) % 7));
    if (!weeks.has(monday)) weeks.set(monday, []);
    weeks.get(monday).push(a);
  }
  const weekRows = [...weeks].sort((a, b2) => b2[0].localeCompare(a[0]))
    .map(([monday, asks]) => ({ label: `Week of ${dayLabel(monday)}`, v: measure(view, asks, keys), title: `${num(asks.length)} asks` }));
  for (const x of weekRows) x.val = fmtView(view, x.v);
  out.push(...part('By week', view === 'rate' ? rows(weekRows.map((x) => ({ ...x, frac: x.v }))) : rows(ofMax(weekRows))));
  // Time of day, in 3-hour blocks.
  const blocks = [];
  for (let h = 0; h < 24; h += 3) {
    const asks = g.cur.asks.filter((a) => a.hour >= h && a.hour < h + 3);
    if (asks.length) blocks.push({ label: `${String(h).padStart(2, '0')}–${String(h + 3).padStart(2, '0')}`, v: measure(view, asks, keys), asks });
  }
  for (const x of blocks) { x.val = fmtView(view, x.v); x.title = `${num(x.asks.length)} asks`; }
  out.push(...part('Time of day', view === 'rate' ? rows(blocks.map((x) => ({ ...x, frac: x.v }))) : rows(ofMax(blocks))));
  // Modes.
  const modes = Object.keys(MODE_NAMES).map((m) => ({ m, asks: g.cur.asks.filter((a) => a.mode === m) })).filter((x) => x.asks.length)
    .map((x) => ({ label: MODE_NAMES[x.m], v: measure(view, x.asks, keys), title: `${num(x.asks.length)} asks` }));
  for (const x of modes) x.val = fmtView(view, x.v);
  out.push(...part('By mode', view === 'rate' ? rows(modes.map((x) => ({ ...x, frac: x.v }))) : rows(ofMax(modes))));
  return out;
}

// Rolling Recall and rolling median time, ask by ask (same window rule as
// the stats page: the last 200, or half when there are fewer than 400).
const windowOf = (n) => (n >= 400 ? 200 : Math.max(5, Math.floor(n / 2)));
function rollingRecall(asks) {
  const w = windowOf(asks.length);
  return { w, pts: S.rolling(asks, w).map((p) => ({ k: p.k, v: p.v, day: asks[p.k].day })) };
}
function rollingMedian(asks) {
  const right = asks.filter((a) => S.correctMs(a) !== null);
  const w = windowOf(right.length);
  const ms = right.map(S.correctMs);
  const pts = [];
  for (let k = Math.min(w, ms.length) - 1; k < ms.length; k++) pts.push({ k, v: S.median(ms.slice(Math.max(0, k - w + 1), k + 1)), day: right[k].day });
  return { w, pts };
}

// A small labelled line for the column: the view's rolling value, ask by
// ask, with its scale on the left, dates along the bottom, and the change
// from the first point to the last in the caption.
function spark({ w, pts }, { view }) {
  if (!pts.length) return el('p', { class: 'muted' }, 'Not enough asks yet.');
  const d3 = window.d3;
  const W = 308, H = 104, m = { t: 6, r: 4, b: 18, l: 36 };
  const rate = view === 'rate';
  const vs = pts.map((p) => p.v);
  const y = d3.scaleLinear().domain(rate ? [Math.max(0, Math.floor(Math.min(...vs) * 10 - 0.5) / 10), 1] : [0, Math.max(...vs) * 1.1]).nice(3).range([H - m.b, m.t]);
  const x = d3.scaleLinear().domain([pts[0].k, pts[pts.length - 1].k || 1]).range([m.l, W - m.r]);
  const holder = document.createElement('div');
  const svg = d3.select(holder).append('svg').attr('class', 'spark').attr('viewBox', `0 0 ${W} ${H}`);
  const fmt = rate ? d3.format('.0%') : (v) => (v / 1000).toFixed(v < 10000 ? 1 : 0) + ' s';
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(3).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(3).tickFormat(fmt).tickSizeOuter(0)).call((gg) => gg.select('.domain').remove());
  // A tick at the first ask of each day; the first and last days named.
  const firsts = pts.filter((p, i) => !i || p.day !== pts[i - 1].day);
  for (const p of firsts) svg.append('line').attr('class', 'grid-tick').attr('x1', x(p.k)).attr('x2', x(p.k)).attr('y1', H - m.b).attr('y2', H - m.b + 3);
  svg.append('text').attr('class', 'cal-label').attr('x', m.l).attr('y', H - 4).text(dayLabel(pts[0].day));
  if (pts[pts.length - 1].day !== pts[0].day) svg.append('text').attr('class', 'cal-label').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text(dayLabel(pts[pts.length - 1].day));
  svg.append('path').attr('class', 'spark-line').attr('d', d3.line().x((p) => x(p.k)).y((p) => y(p.v))(pts));
  const last = pts[pts.length - 1], first = pts[0];
  svg.append('circle').attr('class', 'spark-dot').attr('cx', x(last.k)).attr('cy', y(last.v)).attr('r', 3);
  const change = rate ? trend(last.v, first.v) : speedTrend(last.v, first.v);
  const what = rate ? `Recall over your last ${w} asks` : `Median time over your last ${w} right answers`;
  return el('figure', { class: 'spark-box' }, holder.firstChild,
    el('figcaption', { class: 'muted' }, `${what}: `, el('b', {}, fmtView(view, last.v)), ` (${change} since ${dayLabel(first.day)})`));
}

// Faster / slower / about the same, from one median time to another.
function speedTrend(v1, v0) {
  const d = (v1 - v0) / 1000;
  return Math.abs(d) < 0.15 ? 'about the same' : d < 0 ? `${(-d).toFixed(1)} s faster` : `${d.toFixed(1)} s slower`;
}

// ----- the Time screen: a calendar coloured by the view, and a chart under it -----

const CAL_TITLES = { rate: 'Recall by day', speed: 'Median time to the right click, by day', asked: 'Asks by day', mixups: 'Mix-ups by day' };

function timeScreen() {
  const view = g.state.view;
  drawCalendar(view);
  const want = view === 'rate' ? 'c-rolling' : view === 'asked' ? 'c-days' : 't-trend';
  for (const id of ['c-rolling', 'c-days', 't-trend']) sec(id).hidden = id !== want;
  if (want === 't-trend') drawTrend(view);
  else if (trendShown !== want) g.renderCharts();  // drawn at no width while hidden
  trendShown = want;
}

const tip = () => sec('tip');
function showTip(e, ...lines) {
  const t = tip();
  t.replaceChildren(...lines.map((l, i) => el('div', { class: i ? 'muted' : null }, l)));
  t.firstChild.style.fontWeight = '600';
  t.hidden = false;
  const w = t.offsetWidth, h = t.offsetHeight;
  let x = e.clientX + 14, y = e.clientY + 14;
  if (x + w > innerWidth - 4) x = e.clientX - 14 - w;
  if (y + h > innerHeight - 4) y = e.clientY - 14 - h;
  t.style.transform = `translate(${x}px, ${y}px)`;
}
const hideTip = () => { tip().hidden = true; };

// The calendar ignores the time filter (always the last year, like the stats
// page's); a click on a day shows only that day everywhere.
function drawCalendar(view) {
  const box = sec('t-cal'), plot = $('.plot', box);
  $('h2', box).textContent = CAL_TITLES[view];
  const { scope, modes, firstOfDay } = g.filterArgs();
  const all = S.applyFilter(g.history, g.set, { scope, modes, firstOfDay });
  const keys = mixKeys();
  const byDay = new Map();
  for (const a of all.asks) { if (!byDay.has(a.day)) byDay.set(a.day, []); byDay.get(a.day).push(a); }
  const tNum = dayNumber(g.today), monday = tNum - ((tNum + 3) % 7), weeks = 53, start = monday - (weeks - 1) * 7;
  const left = 30, top = 18, gap = 3;
  const W = Math.max(plot.clientWidth, 400);
  const cell = Math.max(8, Math.min(26, Math.floor((W - left) / weeks) - gap));
  const days = [];
  for (let n = start; n < start + weeks * 7; n++) {
    const day = dayFromNumber(n), asks = byDay.get(day) ?? [];
    days.push({ n, day, asks, v: n > tNum || !asks.length ? null : measure(view, asks, keys) });
  }
  const vals = days.map((d) => d.v).filter((v) => v !== null && (view === 'rate' || view === 'speed' || v > 0));
  const range = S.stretch(vals);
  const d3 = window.d3;
  plot.replaceChildren();
  const svg = d3.select(plot).append('svg').attr('width', left + weeks * (cell + gap)).attr('height', top + 7 * (cell + gap));
  ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].forEach((t, i) => t && svg.append('text').attr('class', 'cal-label')
    .attr('x', 0).attr('y', top + i * (cell + gap) + cell / 2 + 4).text(t));
  let lastMonth = null, lastLabelW = -9;
  days.forEach((d, i) => {
    const w = Math.floor(i / 7), row = i % 7;
    if (row === 0 && d.day.slice(5, 7) !== lastMonth) {
      lastMonth = d.day.slice(5, 7);
      // A month's name over its first week, if there's room (none for a month already half over in the first column).
      const room = w - lastLabelW >= 3 && w <= weeks - 2 && !(w === 0 && Number(d.day.slice(8)) > 14);
      if (room) lastLabelW = w;
      if (room) svg.append('text').attr('class', 'cal-label').attr('x', left + w * (cell + gap)).attr('y', 11)
        .text(new Date(d.day + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }));
    }
    let cls = 'tc', a = null;
    const shown = d.v !== null && (view === 'rate' || view === 'speed' || d.v > 0);
    if (d.n > tNum) cls += ' future';
    else if (shown) {
      a = vals.length > 1 ? range.at(d.v) : 1;
      if (view === 'speed') a = 1 - a;  // fast is green
      if (view === 'rate' || view === 'speed') { cls += a >= 0.5 ? ' half-hi' : ' half-lo'; a = a >= 0.5 ? (a - 0.5) * 2 : a * 2; } else cls += ' amt';
    } else if (d.asks.length) cls += ' played';
    if (g.state.day === d.day) cls += ' picked';
    if (d.n === tNum) cls += ' today';
    svg.append('rect').attr('class', cls).style('--a', a === null ? null : a.toFixed(3))
      .attr('x', left + w * (cell + gap)).attr('y', top + row * (cell + gap)).attr('width', cell).attr('height', cell).attr('rx', 2)
      .on('mousemove', (e) => showTip(e, new Date(d.day + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
        d.asks.length ? `${CAL_TITLES[view].split(',')[0].replace(' by day', '')}: ${fmtView(view, d.v)}` : 'not played',
        d.asks.length ? `${num(d.asks.length)} asks` : ''))
      .on('mouseleave', hideTip)
      .on('click', () => { if (d.asks.length) g.setDay(g.state.day === d.day ? null : d.day); });
  });
  $('.note', box).textContent = 'The last year, whatever the time filter. Click a day to see only that day (map and column too); click it again for every day.';
}

// Under the calendar for Speed (rolling median) and Mix-ups (per day).
function drawTrend(view) {
  const box = sec('t-trend'), plot = $('.plot', box), d3 = window.d3;
  plot.replaceChildren();
  const W = Math.max(plot.clientWidth, 400), H = 240, m = { t: 10, r: 16, b: 24, l: 48 };
  const svg = d3.select(plot).append('svg').attr('width', W).attr('height', H);
  const yAxis = (y, fmt) => {
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(fmt).tickSizeOuter(0)).call((gg) => gg.select('.domain').remove());
  };
  if (view === 'speed') {
    const { w, pts } = rollingMedian(g.cur.asks);
    $('h2', box).textContent = 'Rolling median time';
    $('.note', box).textContent = `Median time to the right click over your last ${w} right answers, answer by answer. Lower is faster.`;
    if (!pts.length) return;
    const x = d3.scaleLinear().domain([pts[0].k, pts[pts.length - 1].k || 1]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(pts, (p) => p.v) * 1.1]).nice().range([H - m.b, m.t]);
    yAxis(y, (v) => (v / 1000).toFixed(1) + ' s');
    // A date under the first answer of each day, if there's room.
    let lastX = -99;
    pts.forEach((p, i) => {
      if (i && p.day === pts[i - 1].day) return;
      const px = x(p.k);
      svg.append('line').attr('class', 'grid-tick').attr('x1', px).attr('x2', px).attr('y1', H - m.b).attr('y2', H - m.b + 4);
      if (px - lastX > 44) { svg.append('text').attr('class', 'cal-label').attr('x', px).attr('y', H - 6).attr('text-anchor', 'middle').text(dayLabel(p.day)); lastX = px; }
    });
    svg.append('path').attr('class', 'rate-line').attr('d', d3.line().x((p) => x(p.k)).y((p) => y(p.v))(pts));
  } else {
    const keys = mixKeys();
    const by = new Map();
    for (const a of g.cur.asks) if (isMixAsk(a, keys)) by.set(a.day, (by.get(a.day) ?? 0) + 1);
    const daysAll = [...new Set(g.cur.asks.map((a) => a.day))].sort();
    $('h2', box).textContent = 'Mix-ups per day';
    $('.note', box).textContent = 'Questions with a wrong click on a place it’s mixed up with (pairs seen 3 times or more).';
    if (!daysAll.length) return;
    const from = dayNumber(daysAll[0]), to = dayNumber(g.today);
    const list = [];
    for (let n = from; n <= to; n++) list.push({ day: dayFromNumber(n), v: by.get(dayFromNumber(n)) ?? 0 });
    const x = d3.scaleBand().domain(list.map((d) => d.day)).range([m.l, W - m.r]).padding(0.2);
    const y = d3.scaleLinear().domain([0, d3.max(list, (d) => d.v) || 1]).nice().range([H - m.b, m.t]);
    yAxis(y, d3.format(',~d'));
    const every = Math.ceil(list.length / Math.max(1, Math.floor((W - m.l) / 60)));
    list.forEach((d, i) => {
      svg.append('rect').attr('class', 'bar').attr('x', x(d.day)).attr('width', x.bandwidth()).attr('y', y(d.v)).attr('height', y(0) - y(d.v))
        .on('mousemove', (e) => showTip(e, dayLabel(d.day), `${d.v} mix-ups`)).on('mouseleave', hideTip);
      if (i % every === 0) svg.append('text').attr('class', 'cal-label').attr('x', x(d.day) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text(dayLabel(d.day));
    });
  }
}

// ----- D: a written report -----

function buildD() {
  const say = (id) => el('p', { class: 'say', id });
  $('main').replaceChildren(el('article', { id: 'report' },
    el('section', {}, el('h2', {}, 'Lately'), say('d-today'), say('d-week')),
    el('section', {}, el('h2', {}, 'Are you getting better?'), say('d-better'), sec('c-rolling')),
    el('section', {}, el('h2', {}, 'Where are you weakest?'), say('d-regions'), say('d-hardest'), sec('map-section'), say('d-best')),
    el('section', {}, el('h2', {}, 'What do you mix up?'), say('d-mix')),
    el('section', {}, el('h2', {}, 'How do you play?'), say('d-habits'), sec('c-calendar')),
    el('details', { id: 'd-all', ontoggle: (e) => { if (e.target.open) g?.renderCharts(); } },
      el('summary', {}, 'Every chart and table'), sec('summary'), sec('charts')),
  ));
}

const link = (text, onclick) => el('button', { class: 'link', onclick }, text);
const toMap = () => sec('map-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
const b = (t) => el('b', {}, t);
// A list as words: "a, b and c".
function andList(items) {
  return items.flatMap((x, i) => (i === 0 ? [x] : [i === items.length - 1 ? ' and ' : ', ', x]));
}
function fill(id, ...kids) { sec(id).replaceChildren(...kids.flat()); }

function report() {
  const asks = g.cur.asks;
  const s = S.summary(asks, g.cur.rounds, g.today);
  const here = g.state.scope === 'world' ? '' : ` in ${scopeName(g.state.scope)}`;

  // Lately: today, then the last 7 days against the 7 before (whatever the time filter says).
  if (s.today.asks) {
    fill('d-today', `Today you answered `, b(plural(s.today.asks, 'ask')), here, ` in ${plural(s.today.rounds, 'round')} (${mins(s.today.ms)}), with Recall `, b(pct(s.today.rate)), '.');
  } else {
    const last = asks.length ? asks[asks.length - 1].day : null;
    fill('d-today', `You haven’t played${here} today.`, last ? ` Last time was ${dayLabel(last)}.` : '');
  }
  const { since, until, ...noTime } = g.filterArgs();
  const all = S.applyFilter(g.history, g.set, noTime).asks;
  const t = dayNumber(g.today);
  const span = (from, to) => all.filter((a) => { const n = dayNumber(a.day); return n >= from && n <= to; });
  const wk = span(t - 6, t), prev = span(t - 13, t - 7);
  const rate = (xs) => (xs.length ? xs.filter((a) => a.firstTry).length / xs.length : null);
  const days = new Set(wk.map((a) => a.day)).size;
  if (wk.length) {
    const r0 = rate(prev), r1 = rate(wk);
    fill('d-week', `In the last 7 days: ${plural(days, 'day')} played, ${plural(wk.length, 'ask')}, Recall `, b(pct(r1)),
      r0 === null ? ' (nothing the 7 days before).' : ` (${trend(r1, r0)} on the 7 days before, ${pct(r0)}).`);
  } else fill('d-week', 'Nothing played in the last 7 days.');

  // Getting better: the last stretch of asks against the stretch before it.
  const n = asks.length;
  const w = n >= 400 ? 200 : Math.floor(n / 2);
  if (w >= 5) {
    const r1 = rate(asks.slice(-w)), r0 = rate(asks.slice(-2 * w, -w));
    fill('d-better', `Over your last ${w} asks your Recall is `, b(pct(r1)), `; over the ${w} before, ${pct(r0)}. That’s `, b(trend(r1, r0)), '.');
  } else fill('d-better', 'Not enough asks here yet to tell.');

  // Weakest: regions (on World), then places.
  if (g.state.scope === 'world' && n) {
    const regions = S.byRegion(asks, S.scopePlaces(g.set, 'world'), g.placeStats).filter((r) => r.asks).sort((a, b2) => a.rate - b2.rate);
    const lo = regions[0], hi = regions[regions.length - 1];
    const regionLink = (r) => link(scopeOfRegion(r.region)?.name ?? r.region, () => g.setScope(scopeOfRegion(r.region).id));
    fill('d-regions', 'Your weakest region is ', regionLink(lo), ` (${pct(lo.rate)}), your strongest `, regionLink(hi), ` (${pct(hi.rate)}).`);
  } else if (n) {
    const ps = [...g.placeStats.values()];
    fill('d-regions', `${scopeName(g.state.scope)}: Recall `, b(pct(s.total.rate)), ` over ${plural(n, 'ask')}; ${ps.filter((p) => p.asked).length} of ${ps.length} countries asked.`);
  } else fill('d-regions', 'Nothing asked here yet.');
  const hard = hardest(5, 3);
  fill('d-hardest', hard.length
    ? ['The places you miss most: ', ...andList(hard.map((p) => el('span', {}, link(p.name, () => { g.pick(p.id); toMap(); }), ` (${p.first} of ${p.asked})`))), '.']
    : ['No place asked 3 times yet.']);
  const ps = [...g.placeStats.values()];
  const solid = ps.filter((p) => p.asked >= 3 && p.first === p.asked).length;
  const never = ps.filter((p) => !p.asked).length;
  fill('d-best', `${plural(solid, 'place')} right on the first click every time (asked at least 3 times)`, never ? `; ${num(never)} not asked yet.` : '.');

  // Mix-ups.
  const pairs = pairsHere().slice(0, 3);
  fill('d-mix', pairs.length
    ? ['You mix up ', ...andList(pairs.map((p) => el('span', {}, link(`${nameOf(p.a)} ↔ ${nameOf(p.b)}`, () => { g.pickPair(p); toMap(); }), ` (${p.n} times)`))), '.',
      pairsHere().length > 3 ? ` ${pairsHere().length - 3} more pairs come up 3 times or more.` : '']
    : ['Nothing mixed up 3 times or more.']);

  // Habits: days, streak, the busiest 3 hours, modes.
  if (n) {
    const hours = S.byHour(asks);
    let best = 0, at = 0;
    for (let h = 0; h < 24; h++) {
      const c = hours[h].asks + hours[(h + 1) % 24].asks + hours[(h + 2) % 24].asks;
      if (c > best) { best = c; at = h; }
    }
    const hh = (h) => String(h % 24).padStart(2, '0') + ':00';
    const modes = S.byMode(asks).filter((m) => m.asks >= 30);
    fill('d-habits', `${plural(s.daysPlayed, 'day')} played since ${dayLabel(s.firstDay)}; your streak is ${plural(s.streak.current, 'day')} (longest ${s.streak.longest}). `,
      `You play most between ${hh(at)} and ${hh(at + 3)}. `,
      modes.length > 1 ? `Recall by mode: ${modes.map((m) => `${m.mode[0].toUpperCase() + m.mode.slice(1)} ${pct(m.rate)}`).join(', ')}.` : '');
  } else fill('d-habits', 'Nothing played in this selection yet.');
}

// Up / down / about the same, in Recall points.
function trend(r1, r0) {
  if (r1 === null || r0 === null) return 'too early to tell';
  const d = Math.round((r1 - r0) * 100);
  return Math.abs(d) < 3 ? 'about the same' : d > 0 ? `up ${d} points` : `down ${-d} points`;
}

// ----- start -----

sketchBar();
({ a: buildA, b: buildB, c: buildC, d: buildD })[layout]();
measureAbove();
await import('../src/stats-page.js');
g = await new Promise((resolve) => {
  const t = setInterval(() => { if (window.geoStats) { clearInterval(t); resolve(window.geoStats); } }, 30);
});
sec('back').textContent = 'Stats';
sec('back').title = 'The stats page as it is';
sec('back').onclick = () => { location.href = '../stats.html'; };

let lastPick = null;
function onChange() {
  const pick = g.selected ?? (g.pair ? g.pair.a + '|' + g.pair.b : null);
  const picked = pick && pick !== lastPick;
  lastPick = pick;
  if (layout === 'b') { sideList(); if (picked && tab !== 'map') showTab('map'); }
  if (layout === 'c') { column(); if (cScreen === 'time') timeScreen(); }
  if (layout === 'd') report();
}
g.onChange(onChange);
onChange();
measureAbove();
new ResizeObserver(measureAbove).observe($('#top'));
