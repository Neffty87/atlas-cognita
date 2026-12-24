// The stats page's layout (Tyler's pick of the 2026-11-20 sketches, "C",
// after seven rounds; docs/decisions.md, "Stats layout C"). It moves
// stats.html's sections into place, then loads stats-page.js, which fills
// them as usual, and draws the column and the Time screen from its numbers
// (window.geoStats). Map | Time and the view live on the page. The
// column's bar has two dropdowns in the menu's style (2026-11-27): What
// (Countries, Capitals, Cities; Flags not yet) and the view. Under it, the region's name with a
// globe, a clock and a filter button; they open lists in the same style
// (the clock holds the time, the filters Click | Type and the modes).

import './storage.js';  // moves the old storage keys first
import * as S from './stats.js';
import { dayNumber, dayFromNumber } from './history.js';
import { el, pct, secs, num, CHEVRON } from './ui.js';
import { isWhole, SETS } from './sets.js';
import { LAYERS, quizOf } from './quizzes.js';
import { QTYPE_LABEL } from './questions.js';

const $ = (sel, root = document) => root.querySelector(sel);
const KEY = 'atlas-cognita.stats-layout';

let mem = {};
try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* not remembered */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* not remembered */ } };

// ----- small helpers (el, pct, secs, num: ui.js) -----

const sec = (id) => document.getElementById(id);
function dayLabel(day) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
const ratebar = (r) => el('span', { class: 'ratebar' }, el('i', { style: `width:${Math.round((r ?? 0) * 100)}%` }));

let g = null;  // window.geoStats, once the page has booted
const nameOf = (id) => g.otherName(id);  // a side of a mix-up (capitals: a country, named by its capital)
const scopeName = (id) => g.set.scopes.find((s) => s.id === id)?.name ?? id;
const placesWord = () => g.unit().many.charAt(0).toUpperCase() + g.unit().many.slice(1);  // "Countries", "States", "Capitals"
const pairsHere = () => g.mixPairs.filter((p) => g.inMixScope(p.a) && g.inMixScope(p.b));

// ----- the page -----
// Two screens of the same shape, Map and Time: a column of numbers beside a
// big picture (the map, or a calendar). The column follows the map view
// (Recall, Speed, Mix-ups, Times asked) on both screens. Its dropdowns are
// always at the top of it. Raw tables are behind Tables.

let cScreen = mem.cscreen === 'time' ? 'time' : 'map';
let tablesOpen = false;
let trendShown = null;  // which chart sits under the calendar (real ones need a redraw when shown)
const TABLE_IDS = ['c-places', 'c-regions', 'c-rounds', 'c-mixups', 'c-modes', 'c-hours', 'c-speed'];
const MODE_NAMES = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

function buildC() {
  // Over the picture: Map or Time (left), Tables and Menu (right).
  const tabs = el('nav', { id: 'c-tabs', 'aria-label': 'Screens' },
    el('div', { class: 'seg', id: 'c-screens' }, [['map', 'Map'], ['time', 'Time']].map(([id, label]) =>
      el('button', { 'data-screen': id, onclick: () => setScreen(id) }, label))),
    el('span', { class: 'spacer' }),
    el('button', { id: 'c-tables', 'aria-pressed': 'false', onclick: () => setTables(!tablesOpen) }, 'Tables'),
    // Export: everything saved, as a spreadsheet or as the log itself.
    el('div', { class: 'dd', id: 'c-export' },
      el('button', { 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => setExport($('#c-export-list').hidden) }, 'Export'),
      el('div', { id: 'c-export-list', class: 'dd-list', role: 'menu', hidden: true },
        [['csv', 'Spreadsheet (CSV)'], ['log', 'Full log (JSON lines)']].map(([kind, label]) =>
          el('button', { role: 'menuitem', onclick: () => runExport(kind) }, label)),
        el('p', { id: 'c-export-said', class: 'muted', role: 'status' }))),
    sec('back'),
  );
  // The column: What and the view in the bar on top; the region's name with
  // a globe and a filter button under it, each opening a list (dropdown
  // style) under that row. The column says the same on Map and Time.
  const col = el('aside', { id: 'col' },
    el('div', { id: 'col-top' }, ddBox('what'), ddBox('view')),
    el('div', { id: 'col-head' },
      el('h2', {}, el('button', { id: 'col-title', class: 'title-btn', title: 'Change the region', 'aria-haspopup': 'listbox', 'aria-expanded': 'false',
        onclick: () => toggle('region') })),
      iconButton('col-region', 'globe', () => toggle('region')),
      iconButton('col-time', 'clock', () => toggle('time')),
      iconButton('col-filter', 'filter', () => toggle('filter')),
      el('div', { id: 'list-region', class: 'dd-list', role: 'listbox', 'aria-label': 'Region', hidden: true }),
      el('div', { id: 'list-time', class: 'dd-list', role: 'listbox', 'aria-label': 'Time', hidden: true }),
      el('div', { id: 'list-filter', class: 'dd-list', role: 'listbox', 'aria-label': 'Filters', hidden: true })),
    el('div', { id: 'col-back' }),
    el('div', { id: 'level' }),
    sec('detail'));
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
    if (e.target.closest('tr.pick, ul.pairs li')) {
      setTimeout(() => { if (g?.selected || g?.pair) { setTables(false); setScreen('map'); } }, 0);
    }
  });
  document.addEventListener('click', (e) => {
    if (pop && !e.target.closest('#col .dd, #col-head')) setPop(null);
  }, true);
  // Rolling Recall's note, shorter than the stats page's (which is hidden here).
  sec('c-rolling').append(el('p', { class: 'note muted', id: 'c-rolling-note' }));
  // Asks per day: the colour key and the Asks | Minutes switch go under the chart.
  const days = sec('c-days');
  $('.plot', days).after(el('div', { class: 'days-foot' }, $('.legend-row', days), sec('days-unit')));
  for (const name of POPS) listKeys(name);
  sec('col').addEventListener('focusout', (e) => {  // Tab out of a list shuts it
    if (pop && e.relatedTarget && !partsOf(pop).list.contains(e.relatedTarget) && !partsOf(pop).triggers.includes(e.relatedTarget)) setPop(null);
  });
  setScreen(cScreen, { first: true });
}

function setExport(open) {
  $('#c-export-list').hidden = !open;
  $('#c-export > button').setAttribute('aria-expanded', String(open));
  if (open) $('#c-export-said').textContent = '';
}
async function runExport(kind) {
  const said = $('#c-export-said');
  said.textContent = 'Saving…';
  try { said.textContent = await g.exportData(kind); } catch (err) { said.textContent = `Couldn't save it: ${err.message ?? err}`; }
}
document.addEventListener('click', (e) => { if ($('#c-export') && !e.target.closest('#c-export')) setExport(false); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#c-export')) setExport(false); });

function setScreen(id, { first = false } = {}) {
  cScreen = id;
  mem.cscreen = id;
  save();
  document.body.dataset.cscreen = id;
  for (const b of sec('c-screens').children) b.setAttribute('aria-pressed', String(b.dataset.screen === id));
  if (!first && g) { trendShown = null; if (id === 'time') timeScreen(); }
}

// ----- the column's dropdowns -----
// In the menu's style (app.css .dd): What and the view are dropdowns (a thin
// outline round the pick, the list hanging from it); the region and the
// filters open the same kind of list from the title and the icon buttons.
// One open at a time; a click outside, Esc or Tab out shuts it. Up and Down
// move through an open list.

const POPS = ['what', 'view', 'region', 'time', 'filter'];
function ddBox(name) {
  return el('div', { class: 'dd', id: 'dd-' + name },
    el('button', { class: 'dd-trigger', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': name === 'what' ? 'What' : 'View',
      onclick: () => toggle(name) }, el('span', { class: 'dd-name' }), el('span', { class: 'dd-chev' })),
    el('div', { class: 'dd-list', role: 'listbox', hidden: true }));
}
// A list's parts: the list, and the buttons that open it.
function partsOf(name) {
  if (name === 'region') return { list: sec('list-region'), triggers: [sec('col-title'), sec('col-region')] };
  if (name === 'time') return { list: sec('list-time'), triggers: [sec('col-time')] };
  if (name === 'filter') return { list: sec('list-filter'), triggers: [sec('col-filter')] };
  const dd = sec('dd-' + name);
  return { list: $('.dd-list', dd), triggers: [$('.dd-trigger', dd)], dd };
}

// Small line icons, drawn in the text colour.
const ICONS = {
  globe: '<circle cx="8" cy="8" r="6.2"/><ellipse cx="8" cy="8" rx="2.7" ry="6.2"/><path d="M1.8 8h12.4"/>',
  filter: '<path d="M2 3h12l-4.6 5.3v4.3l-2.8 1.4V8.3z"/>',
  clock: '<circle cx="8" cy="8" r="6.2"/><path d="M8 4.4V8l2.6 1.6"/>',
};
function iconButton(id, icon, onclick) {
  const b = el('button', { id, class: 'icon', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick });
  b.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">${ICONS[icon]}</svg>`;
  return b;
}

let pop = null;  // which list is open
function setPop(which, { focus = false } = {}) {
  pop = which;
  for (const name of POPS) {
    const { list, triggers, dd } = partsOf(name);
    const open = name === pop;
    list.hidden = !open;
    for (const t of triggers) t.setAttribute('aria-expanded', String(open));
    dd?.classList.toggle('open', open);
  }
  if (focus && pop) {
    const { list } = partsOf(pop);
    ($('button.pressed:not(:disabled)', list) || $('button:not(:disabled)', list))?.focus({ preventScroll: true });
  }
}
const toggle = (name) => setPop(pop === name ? null : name, { focus: pop !== name });

// Keys inside a list (set once; the list's buttons are rebuilt).
function listKeys(name) {
  const { list } = partsOf(name);
  list.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const all = [...list.querySelectorAll('button:not(:disabled)')];
      const i = all.indexOf(document.activeElement);
      all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus({ preventScroll: true });
    }
    if (e.key === 'Escape') { e.preventDefault(); setPop(null); partsOf(name).triggers.at(-1).focus({ preventScroll: true }); }
    // Right opens a folder (North America), Left shuts it.
    const t = document.activeElement;
    if (t?.toggleFolder && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && (e.key === 'ArrowRight') === (t.dataset.folder === 'shut')) {
      e.preventDefault();
      t.toggleFolder();
    }
  });
}

// Fills a list: items are { key, label, on, disabled, title, tick, pick,
// level, folder: { open, toggle } } or { caption }. A pick shuts the list
// unless `stay` (the filters, where several are set in a row); `unavail`: not
// here, greyed but still clickable (it goes where it is); a click on a
// folder's chevron opens or shuts it, and the list stays. The keyboard stays
// where it was.
function fillList(name, items, { stay = false } = {}) {
  const { list, triggers } = partsOf(name);
  const focused = list.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  list.replaceChildren(...items.map((it) => {
    if (it.caption) return el('div', { class: 'dd-cap' }, it.caption);
    const label = el('span', {}, it.label);
    if (it.folder) {
      label.append(el('span', { class: 'chev' + (it.folder.open ? ' open' : ''), title: it.folder.open ? 'Close' : 'Open' }));
      $('.chev', label).innerHTML = CHEVRON;
    }
    const b = el('button', { class: [it.on ? 'pressed' : '', it.level ? 'lvl' + it.level : '', it.unavail ? 'unavail' : ''].join(' ').trim() || null,
      role: 'option', 'aria-selected': String(Boolean(it.on)),
      'data-key': it.key, 'data-folder': it.folder ? (it.folder.open ? 'open' : 'shut') : null,
      'aria-expanded': it.folder ? String(it.folder.open) : null, title: it.title ?? null, disabled: it.disabled ?? false,
      onclick: (e) => {
        if (it.folder && e.target.closest('.chev')) { it.folder.toggle(); return; }
        if (!stay) setPop(null);
        it.pick();
        if (!stay) triggers.at(-1).focus({ preventScroll: true });
      } }, label, it.tick ? el('span', { class: 'tick' }, it.on ? '✓' : '') : null);
    if (it.folder) b.toggleFolder = it.folder.toggle;
    return b;
  }));
  if (focused) $(`[data-key="${focused}"]`, list)?.focus({ preventScroll: true });
}

function setTrigger(name, text) {
  const t = partsOf(name).triggers[0];
  $('.dd-name', t).textContent = text;
  if (!$('.dd-chev svg', t)) $('.dd-chev', t).innerHTML = CHEVRON;
}

// What the time and the filters narrow: the clock or the filter icon turns
// blue (nothing at the defaults); their tooltips name every part. (The blue
// line under the title that said it in words went, Tyler, 2026-11-27.)
const RANGE_WORDS = { all: 'All time', year: 'Last year', '3m': 'Last 3 months', month: 'Last month', week: 'Last week', today: 'Today' };
const andWords = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);
// "Changed" is against the page's fresh start (g.defaults).
function filterLine() {
  const st = g.state, d = g.defaults;
  const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  const time = st.day ? [`Only ${dayLabel(st.day)}`, true] : [RANGE_WORDS[st.range] ?? st.range, st.range !== d.range];
  const filters = [
    ...(st.layer === 'capital' ? [] : [[st.qtypes.length > 1 ? 'clicked and typed answers' : st.qtypes[0] === 'name' ? 'typed answers' : 'clicked answers', !same(st.qtypes, d.qtypes)]]),
    [st.modes.length === g.modes.length ? 'all modes' : andWords(st.modes.map((m) => MODE_NAMES[m])) + ' only', !same(st.modes, d.modes)],
  ];
  sec('col-time').classList.toggle('on', time[1]);
  sec('col-time').title = 'Time: ' + time[0];
  const btn = sec('col-filter');
  btn.classList.toggle('on', filters.some(([, changed]) => changed));
  btn.title = 'Filters: ' + filters.map(([text]) => text).join(' · ');
  sec('col-region').title = 'Region: ' + placeName();
}

// The region list: World's regions; a set that sits inside one of them (the
// United States, under North America: SETS `under`) is a row one level
// down, shown when its folder is open (like the menu's Where). Picking a row
// of another set reloads the page on that set (geoStats.openSet), so the US
// states' numbers are never mixed into World's. A set without the quiz shown
// (no cities in the United States) is greyed, and opens on Countries.
let folderOpen = null;  // null: open when the pick is inside it
function regionItems() {
  const st = g.state, set = g.set, world = SETS[0].id;
  if (!g.worldScopes.length) {  // World's regions couldn't be read: this set's own
    return set.scopes.map((sc) => ({ key: sc.id, label: sc.name, on: sc.id === st.scope, pick: () => { if (sc.id !== st.scope) g.setScope(sc.id); } }));
  }
  const here = (setId, scopeId) => set.id === setId && st.scope === scopeId;
  const has = (setId) => g.setHas(setId, st.layer);
  const go = (setId, scopeId) => () => {
    folderOpen = null;
    if (here(setId, scopeId)) return;
    if (setId === set.id) g.setScope(scopeId); else g.openSet(setId, scopeId, has(setId) ? st.layer : 'location');
  };
  const unavail = (setId, label) => (has(setId) ? {} : {
    unavail: true, title: `No ${quizOf(st.layer).label(set.noun).toLowerCase()} for ${label}: opens its map` });
  const items = [];
  for (const sc of g.worldScopes) {
    const kids = SETS.filter((s) => s.under?.set === world && s.under.scope === sc.id);
    const open = kids.length > 0 && (folderOpen ?? (here(world, sc.id) || kids.some((k) => set.id === k.id)));
    items.push({ key: `${world}:${sc.id}`, label: sc.name, on: here(world, sc.id), pick: go(world, sc.id),
      folder: kids.length ? { open, toggle: () => { folderOpen = !open; drawPicks(); } } : null });
    if (open) {
      for (const k of kids) {
        items.push({ key: `${k.id}:${k.under.as}`, label: k.label ?? k.name, level: 1, on: here(k.id, k.under.as), pick: go(k.id, k.under.as),
          ...unavail(k.id, k.label ?? k.name) });
      }
    }
  }
  return items;
}
// The column's title: the region, or the set's name where it sits under
// World's ("United States").
const placeName = () => (g.set.id === SETS[0].id ? scopeName(g.state.scope)
  : SETS.find((s) => s.id === g.set.id)?.label ?? scopeName(g.state.scope));

// Where a quiz this set lacks can be seen: the set this one sits under
// (World's North America, for the United States), or one under this one.
function elsewhere(layer) {
  const set = g.set, me = SETS.find((s) => s.id === set.id);
  const other = SETS.find((s) => s.id !== set.id && g.setHas(s.id, layer));
  if (!other) return null;
  const scope = me?.under?.set === other.id ? me.under.scope : other.under?.set === set.id ? other.under.as : null;
  return { set: other, scope, label: other.label ?? other.name };
}

function drawPicks() {
  const st = g.state, set = g.set;
  // What: every quiz this set or another has; Flags can't be picked yet. A
  // quiz this set lacks (Cities on the US states) is greyed, and a click
  // goes to a region that has it (Tyler, 2026-11-27).
  setTrigger('what', quizOf(st.layer).label(set.noun));
  fillList('what', LAYERS.filter((id) => quizOf(id).has(set) || SETS.some((s) => g.setHas(s.id, id))).map((id) => {
    const counted = g.layers.includes(id), here = quizOf(id).has(set);
    const there = counted && !here ? elsewhere(id) : null;
    return {
      key: id, label: quizOf(id).label(set.noun), on: id === st.layer, disabled: !counted || (!here && !there), unavail: Boolean(there),
      title: !counted ? 'Not on the stats page yet' : there ? `Not for ${placeName()}: opens ${there.label}${there.scope ? ', ' + (g.worldScopes.find((sc) => sc.id === there.scope)?.name ?? there.scope) : ''}` : null,
      pick: () => { if (here) g.setLayer(id); else if (there) g.openSet(there.set.id, there.scope, id); },
    };
  }));
  const view = g.views.find((v) => v.id === st.view) ?? g.views[0];
  setTrigger('view', view.label);
  fillList('view', g.views.map((v) => ({ key: v.id, label: v.label, on: v.id === st.view, pick: () => { if (v.id !== st.view) g.setView(v.id); } })));
  sec('col-title').textContent = placeName();
  fillList('region', regionItems());
  fillList('time', [
    ...(st.day ? [{ key: 'day', label: `Only ${dayLabel(st.day)}`, on: true, title: 'Picked on the calendar; pick a time to see every day', pick: () => {} }] : []),
    ...g.ranges.map((r) => ({ key: 'range-' + r.id, label: RANGE_WORDS[r.id] ?? r.label, on: !st.day && r.id === st.range,
      pick: () => { if (st.day || r.id !== st.range) g.setRange(r.id); } })),
  ]);
  // Capitals have no Click | Type: each mode is one of them (Easy clicks the
  // country, Normal and Hard type the capital), so the modes say it.
  fillList('filter', [
    ...(st.layer === 'capital' ? [] : [{ caption: 'Question' },
      ...Object.entries(QTYPE_LABEL).map(([q, label]) => ({ key: 'q-' + q, label, on: st.qtypes.includes(q), tick: true,
        title: st.qtypes.length === 1 && st.qtypes[0] === q ? 'At least one stays on' : null, pick: () => g.toggleQtype(q) }))]),
    { caption: 'Modes' },
    ...g.modes.map(([m, label]) => ({ key: 'mode-' + m, label, on: st.modes.includes(m), tick: true,
      title: st.modes.length === 1 && st.modes[0] === m ? 'At least one mode stays on' : null, pick: () => g.toggleMode(m) })),
  ], { stay: true });
  filterLine();
}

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
function isMixAsk(a, keys) { return a.wrong.some((c) => c && keys.has(keyOf(g.mixIdOf(a.target), c))); }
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
  const all = S.mixUps(g.mixAsks, { min: 1 }).bothWays.filter((p) => g.inMixScope(p.a) && g.inMixScope(p.b));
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
  const pts = ids.map((id) => g.anchorOf(id)).filter(Boolean).map((at) => m.baseXY(at)).filter(Boolean);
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
  for (const a of g.cur.asks) { const r = g.regionOf(a.target); if (!m.has(r)) m.set(r, []); m.get(r).push(a); }
  return m;
}
const regionScopes = () => g.set.scopes.filter((s) => s.regions?.length === 1);

// ----- the column -----

function column() {
  const scope = g.state.scope, view = g.state.view;
  drawPicks();
  const place = g.selected;
  sec('col-back').replaceChildren(...(place ? [el('button', { class: 'back', onclick: () => g.pick(null) }, `‹ Back to ${placeName()}`)] : []));
  const level = sec('level');
  level.hidden = Boolean(place);
  if (place) return;
  const s = S.summary(g.cur.asks, g.cur.rounds, g.today);
  const n = g.cur.asks.length;
  const head = el('p', { class: 'big' }, n ? `${num(n)} asks · Recall ${pct(s.total.rate)}` : 'Nothing asked here yet.');
  level.replaceChildren(head, choiceLine(), ...(n ? mapColumn(scope, view) : []));
}

// The blue line under it (Tyler, 2026-11-27): what's shown, always Click /
// Type and the modes ("Click/Type · Easy/Normal"), and the time when it isn't
// all time. Each part opens its list (the filters, or the clock's).
function choiceLine() {
  const st = g.state;
  const part = (text, list) => el('button', { class: 'linkish', title: list === 'time' ? 'Change the time' : 'Change the filters',
    onclick: () => setPop(list, { focus: true }) }, text);
  const parts = [
    ...(st.layer === 'capital' ? [] : [part(QTYPE_KEYS.filter((q) => st.qtypes.includes(q)).map((q) => QTYPE_LABEL[q]).join('/'), 'filter')]),
    part(Object.keys(MODE_NAMES).filter((m) => st.modes.includes(m)).map((m) => MODE_NAMES[m]).join('/'), 'filter'),
  ];
  if (st.day) parts.push(part(`Only ${dayLabel(st.day)}`, 'time'));
  else if (st.range !== 'all') parts.push(part(RANGE_WORDS[st.range] ?? st.range, 'time'));
  return el('p', { id: 'col-on' }, parts.flatMap((p, i) => (i ? [' · ', p] : [p])));
}
const QTYPE_KEYS = Object.keys(QTYPE_LABEL);

// By mode, in every view (round 5: the one part of the old Time column
// worth keeping, so it moved here); above the regions and places, under
// Over time (Tyler, 2026-11-27).
function modeRows(view) {
  const keys = mixKeys();
  const modes = Object.keys(MODE_NAMES).map((m) => ({ m, asks: g.cur.asks.filter((a) => a.mode === m) })).filter((x) => x.asks.length)
    .map((x) => ({ label: MODE_NAMES[x.m], v: measure(view, x.asks, keys), title: `${num(x.asks.length)} asks` }));
  for (const x of modes) x.val = fmtView(view, x.v);
  return part('By mode', view === 'rate' ? rows(modes.map((x) => ({ ...x, frac: x.v }))) : rows(ofMax(modes)));
}

function mapColumn(scope, view) {
  // The whole set, when it has regions to list (World: yes; US states: one scope, no).
  const world = isWhole(g.set.scopes.find((s) => s.id === scope)) && regionScopes().length > 0;
  const ps = [...g.placeStats.values()];
  const out = [];
  const regionRows = (fn) => {
    const byR = asksByRegion();
    return regionScopes().map((sc) => ({ label: sc.name, click: () => g.setScope(sc.id), ...fn(sc.regions[0], byR.get(sc.regions[0]) ?? [], sc) }));
  };
  const placeRow = (p, v, val) => ({ label: p.name, v, val, on: g.selected === p.id, click: () => g.pick(p.id) });
  if (view === 'rate') {
    out.push(...part('Over time', spark(rollingRecall(g.cur.asks), { view })), ...modeRows(view));
    if (world) out.push(...part('Regions', rows(regionRows((r, asks) => { const v = measure('rate', asks); return { v, frac: v, val: pct(v) }; }))));
    const list = ps.slice().sort((a, b2) => (a.asked ? 0 : 1) - (b2.asked ? 0 : 1) || S.troubleOrder(a, b2));
    out.push(...part(world ? 'Worst places' : placesWord(), rows((world ? list.slice(0, 8) : list).map((p) => ({ ...placeRow(p, p.rate, p.asked ? `${p.first} of ${p.asked}` : 'not asked'), frac: p.rate })))));
  } else if (view === 'speed') {
    out.push(...part('Over time', spark(rollingMedian(g.cur.asks), { view })), ...modeRows(view));
    if (world) out.push(...part('Regions', rows(ofMax(regionRows((r, asks) => { const v = measure('speed', asks); return { v, val: secs(v) }; })))));
    const list = ps.slice().sort((a, b2) => (b2.medianMs ?? -1) - (a.medianMs ?? -1));
    out.push(...part(world ? 'Slowest places' : placesWord(), rows(ofMax((world ? list.slice(0, 8) : list).map((p) => placeRow(p, p.medianMs, p.medianMs === null ? 'not asked' : secs(p.medianMs)))))));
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
        const v = pairs.reduce((s, p) => s + (g.regionOf(p.a) === r || g.regionOf(p.b) === r ? p.n : 0), 0);
        return { v, val: num(v) };
      })))));
    } else {
      const list = ps.map((p) => ({ p, v: mixCountOf(p.id) })).filter((x) => x.v).sort((a, b2) => b2.v - a.v);
      out.push(...part(placesWord(), rows(ofMax(list.map(({ p, v }) => placeRow(p, v, num(v)))))));
    }
  } else {
    if (world) out.push(...part('Regions', rows(ofMax(regionRows((r, asks, sc) => {
      const count = ps.filter((p) => p.region === r).length;
      return { v: asks.length, val: num(asks.length), title: `${(asks.length / (count || 1)).toFixed(1)} asks per ${g.unit().one}` };
    })))));
    const list = ps.slice().sort((a, b2) => b2.asked - a.asked);
    out.push(...part(world ? 'Most asked' : placesWord(), rows(ofMax((world ? list.slice(0, 8) : list).map((p) => placeRow(p, p.asked, num(p.asked)))))));
  }
  if (view !== 'rate' && view !== 'speed') out.unshift(...modeRows(view));  // first, above the lists (Tyler, 2026-11-27)
  return out;
}

// Rolling Recall and rolling median time, ask by ask (the stats page's
// rule, stats.js rolling: the last 200, growing from the 5th ask). `w` is
// how many the last point is over.
const ROLL_ALL = 200;
function rollingRecall(asks) {
  const pts = S.rolling(asks, ROLL_ALL).map((p) => ({ k: p.k, v: p.v, day: asks[p.k].day }));
  return { w: Math.min(ROLL_ALL, asks.length), pts };
}
function rollingMedian(asks) {
  const pts = S.rollingMedian(asks, ROLL_ALL).map((p) => ({ k: p.k, v: p.v, c: p.c, day: asks[p.k].day }));
  return { w: pts.length ? pts[pts.length - 1].c : 0, pts };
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
  // Time: whole seconds only (Tyler, 2026-11-27), up to the one over the highest value.
  const top = Math.ceil(Math.max(...vs) * 1.1 / 1000) * 1000;
  const y = d3.scaleLinear().domain(rate ? [Math.max(0, Math.floor(Math.min(...vs) * 10 - 0.5) / 10), 1] : [0, top]).range([H - m.b, m.t]);
  if (rate) y.nice(3);
  const tickVals = rate ? y.ticks(3) : d3.range(0, top + 1, Math.max(1, Math.ceil(top / 1000 / 3)) * 1000);
  const x = d3.scaleLinear().domain([pts[0].k, pts[pts.length - 1].k || 1]).range([m.l, W - m.r]);
  const holder = document.createElement('div');
  const svg = d3.select(holder).append('svg').attr('class', 'spark').attr('viewBox', `0 0 ${W} ${H}`);
  const fmt = rate ? d3.format('.0%') : (v) => Math.round(v / 1000) + ' s';
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(tickVals).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(tickVals).tickFormat(fmt).tickSizeOuter(0)).call((gg) => gg.select('.domain').remove());
  // A tick at the first ask of each day; the first and last days named.
  const firsts = pts.filter((p, i) => !i || p.day !== pts[i - 1].day);
  for (const p of firsts) svg.append('line').attr('class', 'grid-tick').attr('x1', x(p.k)).attr('x2', x(p.k)).attr('y1', H - m.b).attr('y2', H - m.b + 3);
  svg.append('text').attr('class', 'cal-label').attr('x', m.l).attr('y', H - 4).text(dayLabel(pts[0].day));
  if (pts[pts.length - 1].day !== pts[0].day) svg.append('text').attr('class', 'cal-label').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text(dayLabel(pts[pts.length - 1].day));
  svg.append('path').attr('class', 'spark-line').attr('d', d3.line().x((p) => x(p.k)).y((p) => y(p.v))(pts));
  const last = pts[pts.length - 1];
  svg.append('circle').attr('class', 'spark-dot').attr('cx', x(last.k)).attr('cy', y(last.v)).attr('r', 3);
  const what = rate ? `Rolling Recall over ${w} asks` : `Rolling median over ${w} right answers`;
  return el('figure', { class: 'spark-box' }, holder.firstChild,
    el('figcaption', { class: 'muted' }, `${what}: `, el('b', {}, fmtView(view, last.v))));
}

// ----- the Time screen: a calendar coloured by the view, and a chart under it -----

const calTitle = (view) => ({ rate: 'Recall by day', speed: `Median time to the ${g.words().right}, by day`, asked: 'Asks by day', mixups: 'Mix-ups by day' })[view];

function timeScreen() {
  const view = g.state.view;
  drawCalendar(view);
  // Recall and Speed: the rolling chart (stats-page.js draws it for the view).
  const want = view === 'rate' || view === 'speed' ? 'c-rolling' : view === 'asked' ? 'c-days' : 't-trend';
  for (const id of ['c-rolling', 'c-days', 't-trend']) sec(id).hidden = id !== want;
  if (want === 't-trend') drawTrend(view);
  else if (trendShown !== want + view) g.renderCharts();  // drawn at no width while hidden
  trendShown = want + view;
  const n = view === 'speed' ? g.cur.asks.filter((a) => S.correctMs(a) !== null).length : g.cur.asks.length;
  sec('c-rolling-note').textContent = `Over your last ${Math.min(ROLL_ALL, n)} ${view === 'speed' ? 'right answers' : 'asks'}; the faint lines over their last 40. Each starts at its ${S.ROLL_FROM}th, over all so far. Hover a name to see its line; click a line to follow it.`;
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
// page's); a click on a day shows only that day everywhere. A day played
// only in modes, question types or quizzes the filters hide is grey, so it
// doesn't look unplayed (Tyler, 2026-11-27).
function drawCalendar(view) {
  const box = sec('t-cal'), plot = $('.plot', box);
  $('h2', box).textContent = calTitle(view);
  const args = g.filterArgs({ withTime: false });
  const all = S.applyFilter(g.history, g.set, args);
  const keys = mixKeys();
  const byDay = new Map();
  for (const a of all.asks) { if (!byDay.has(a.day)) byDay.set(a.day, []); byDay.get(a.day).push(a); }
  const shownAsks = new Set(all.asks);
  const hiddenByDay = new Map();
  for (const a of S.applyFilter(g.history, g.set, { ...args, modes: null, qtype: null, layer: null }).asks) {
    if (!shownAsks.has(a)) hiddenByDay.set(a.day, (hiddenByDay.get(a.day) ?? 0) + 1);
  }
  const tNum = dayNumber(g.today), monday = tNum - ((tNum + 3) % 7), weeks = 53, start = monday - (weeks - 1) * 7;
  const left = 30, top = 18, gap = 3;
  const W = Math.max(plot.clientWidth, 400);
  const cell = Math.max(8, Math.min(26, Math.floor((W - left) / weeks) - gap));
  const days = [];
  for (let n = start; n < start + weeks * 7; n++) {
    const day = dayFromNumber(n), asks = byDay.get(day) ?? [];
    days.push({ n, day, asks, hidden: hiddenByDay.get(day) ?? 0, v: n > tNum || !asks.length ? null : measure(view, asks, keys) });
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
    else if (d.hidden) cls += ' played-hidden';  // played only in what the filters hide: a lighter grey
    if (g.state.day === d.day) cls += ' picked';
    if (d.n === tNum) cls += ' today';
    svg.append('rect').attr('class', cls).style('--a', a === null ? null : a.toFixed(3))
      .attr('x', left + w * (cell + gap)).attr('y', top + row * (cell + gap)).attr('width', cell).attr('height', cell).attr('rx', 2)
      .on('mousemove', (e) => showTip(e, new Date(d.day + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
        d.asks.length ? `${calTitle(view).split(',')[0].replace(' by day', '')}: ${fmtView(view, d.v)}` : d.hidden ? 'nothing in these filters' : 'not played',
        [d.asks.length ? `${num(d.asks.length)} asks` : '', d.hidden ? `${num(d.hidden)} more in quizzes, modes or answers not shown` : ''].filter(Boolean).join(' · ')))
      .on('mouseleave', hideTip)
      .on('click', () => { if (d.asks.length) g.setDay(g.state.day === d.day ? null : d.day); });
  });
  $('.note', box).textContent = 'The past year. Click a day to see only that day.';
}

// Under the calendar for Mix-ups (per day).
function drawTrend(view) {
  const box = sec('t-trend'), plot = $('.plot', box), d3 = window.d3;
  plot.replaceChildren();
  const W = Math.max(plot.clientWidth, 400), H = 240, m = { t: 10, r: 16, b: 24, l: 48 };
  const svg = d3.select(plot).append('svg').attr('width', W).attr('height', H);
  const yAxis = (y, fmt) => {
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(fmt).tickSizeOuter(0)).call((gg) => gg.select('.domain').remove());
  };
  {  // Mix-ups (Recall and Speed have the rolling chart)
    const keys = mixKeys();
    const by = new Map();
    for (const a of g.cur.asks) if (isMixAsk(a, keys)) by.set(a.day, (by.get(a.day) ?? 0) + 1);
    const daysAll = [...new Set(g.cur.asks.map((a) => a.day))].sort();
    $('h2', box).textContent = 'Mix-ups per day';
    const w = g.words();
    $('.note', box).textContent = `Questions where ${w.went} a place that has been ${w.did} for the asked place, or the other way round, 3 or more times.`;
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

// ----- start -----

buildC();
g = await (await import('./stats-page.js')).ready;
function onChange() {
  column();
  if (cScreen === 'time') timeScreen();
}
if (g) {  // null: the map set couldn't be loaded (the page says so)
  g.onChange(onChange);
  onChange();
}
