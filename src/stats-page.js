// The stats page (stats.html): reads the click log through history.js,
// counts with stats.js, and draws the map views and the charts. Writes
// nothing to the log. Opened from the main menu; the Menu button goes back.
//
// No keys (like the menu): Tab / Shift+Tab, Enter or Space. Layout, words,
// colours and the thresholds below are placeholders (Tyler's call).

import { createMap } from './map.js';
import { createPanels } from './panels.js';
import { createStore } from './store.js';
import { loadSet, placesInScope } from './sets.js';
import { loadSettings, applySettings } from './settings.js';
import { viewOf } from './layout.js';
import { readLog, localParts, dayNumber, dayFromNumber } from './history.js';
import * as S from './stats.js';

const d3 = window.d3;
const $ = (sel, root = document) => root.querySelector(sel);
const params = new URLSearchParams(location.search);
const SET_NAME = params.get('set') || 'world';
const STATE_KEY = 'geo-trainer.stats';
applySettings(loadSettings());

const RANGES = [
  { id: 'all', label: 'All', days: null },
  { id: 'year', label: 'Year', days: 365 },
  { id: '3m', label: '3 months', days: 91 },
  { id: 'month', label: 'Month', days: 30 },
  { id: 'week', label: 'Week', days: 7 },
  { id: 'today', label: 'Today', days: 1 },
];
const MODES = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
const FEW = 3;  // a place asked fewer times than this is drawn fainter

// The map's views, in one list. Stage 3 adds "strength" here (docs/decisions.md,
// "Notes for later"). value(place stats) -> number or null (not coloured);
// step(value) -> 1..5; keys: the legend's five labels.
const VIEWS = [
  { id: 'rate', label: 'First try', scale: 'rate', faintFew: true,
    note: 'Share of asks got on the first click.',
    value: (p) => (p.asked ? p.rate : null),
    step: (r) => (r < 0.5 ? 1 : r < 0.7 ? 2 : r < 0.85 ? 3 : r < 0.95 ? 4 : 5),
    keys: ['under 50%', '50–70%', '70–85%', '85–95%', '95% +'] },
  { id: 'asked', label: 'Times asked', scale: 'amount',
    note: 'How often each place was asked.',
    value: (p) => p.asked || null,
    step: (n) => (n < 2 ? 1 : n < 4 ? 2 : n < 8 ? 3 : n < 16 ? 4 : 5),
    keys: ['1', '2–3', '4–7', '8–15', '16 +'] },
  { id: 'speed', label: 'Speed', scale: 'amount', faintFew: true,
    note: 'Median time to a first-try answer; darker is slower.',
    value: (p) => p.medianMs,
    step: (ms) => (ms < 2000 ? 1 : ms < 3000 ? 2 : ms < 5000 ? 3 : ms < 8000 ? 4 : 5),
    keys: ['under 2 s', '2–3 s', '3–5 s', '5–8 s', '8 s +'] },
  { id: 'since', label: 'Last asked', scale: 'amount',
    note: 'Days since each place was last asked; darker is longer ago.',
    value: (p) => (p.lastDay ? dayNumber(today) - dayNumber(p.lastDay) : null),
    step: (d) => (d < 1 ? 1 : d < 3 ? 2 : d < 7 ? 3 : d < 30 ? 4 : 5),
    keys: ['today', '1–2 days', '3–6 days', '7–29 days', '30 days +'] },
  { id: 'mixups', label: 'Mix-ups', scale: 'amount', lines: true,
    note: 'Lines join places clicked for each other (within the region); thicker is more often. Places shaded by how many mix-ups they are in.',
    value: (p) => mixCount.get(p.id) || null,
    step: (n) => (n < 2 ? 1 : n < 3 ? 2 : n < 5 ? 3 : n < 9 ? 4 : 5),
    keys: ['1', '2', '3–4', '5–8', '9 +'] },
];

// ----- state -----

const DEFAULT_STATE = { scope: 'world', range: 'all', modes: MODES.map(([m]) => m), firstOfDay: false,
                        view: 'rate', unit: 'asks', day: null };
function loadState() {
  try { return { ...DEFAULT_STATE, ...JSON.parse(localStorage.getItem(STATE_KEY)), day: null }; }
  catch { return { ...DEFAULT_STATE }; }
}
function saveState() {
  try { const { day, ...keep } = state; localStorage.setItem(STATE_KEY, JSON.stringify(keep)); } catch { /* not remembered */ }
}

let state = loadState();
let set, map, panels, history, today;
let cur = { asks: [], rounds: [] };   // filtered
let placeStats = new Map();
let mixCount = new Map();
let mixPairs = [];
let selected = null;   // a place id
let pair = null;       // { a, b } picked in the mix-ups list
const shown = { places: 25, mixups: 12, rounds: 12 };
let placeSort = { key: 'trouble', dir: 1 };

// ----- small helpers -----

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
const nameOf = (id) => set.byId.get(id)?.name ?? id;
const pct = (r) => (r === null || r === undefined ? '–' : Math.round(r * 100) + '%');
const secs = (ms) => (ms === null || ms === undefined ? '–' : (ms / 1000).toFixed(1) + ' s');
const num = (n) => n.toLocaleString();
function mins(ms) {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
function dayLabel(day, { weekday = false } = {}) {
  const d = new Date(day + 'T12:00:00Z');
  const opts = { day: 'numeric', month: 'short', timeZone: 'UTC' };
  if (weekday) opts.weekday = 'short';
  if (day.slice(0, 4) !== today.slice(0, 4)) opts.year = 'numeric';
  return d.toLocaleDateString(undefined, opts);
}
function clock(time, tz) {
  const d = tz === null || tz === undefined ? new Date(time) : new Date(time + tz * 60000);
  const [h, m] = tz === null || tz === undefined ? [d.getHours(), d.getMinutes()] : [d.getUTCHours(), d.getUTCMinutes()];
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
const RESULT_TEXT = { 1: 'first try', 2: '2nd try', 3: '3rd try', miss: 'missed', idk: "didn't know", guess: 'a guess', left: 'left unanswered' };
function resultText(a) {
  return a.result === 1 && !a.firstTry ? 'first try, mixed up' : RESULT_TEXT[a.result];
}
function regionName(region) {
  const s = set.scopes.find((x) => x.regions && x.regions.length === 1 && x.regions[0] === region);
  return s ? s.name : region;
}
const scopeName = (id) => set.scopes.find((s) => s.id === id)?.name ?? id;
const modeName = (m) => MODES.find(([id]) => id === m)?.[1] ?? m;

// ----- the tip that follows the mouse -----

const tip = $('#tip');
function showTip(e, ...lines) {
  tip.replaceChildren(...lines.map((l, i) => el('div', i ? {} : {}, l)));
  tip.hidden = false;
  const gap = 14, w = tip.offsetWidth, h = tip.offsetHeight;
  let x = e.clientX + gap, y = e.clientY + gap;
  if (x + w > innerWidth - 4) x = e.clientX - gap - w;
  if (y + h > innerHeight - 4) y = e.clientY - gap - h;
  tip.style.transform = `translate(${x}px, ${y}px)`;
}
const hideTip = () => { tip.hidden = true; };
const b = (t) => el('b', {}, t);
const muted = (t) => el('span', { class: 'muted' }, t);

// ----- filters -----

function filterArgs({ withTime = true } = {}) {
  let since = null, until = null;
  if (withTime) {
    if (state.day) since = until = state.day;
    else {
      const r = RANGES.find((x) => x.id === state.range);
      if (r?.days) since = dayFromNumber(dayNumber(today) - r.days + 1);
    }
  }
  return { scope: state.scope, since, until, modes: state.modes.length === MODES.length ? null : state.modes,
           firstOfDay: state.firstOfDay };
}

function seg(container, items, isOn, onPick) {
  container.replaceChildren(...items.map(([id, label]) => el('button', {
    'aria-pressed': String(isOn(id)), onclick: () => onPick(id),
  }, label)));
}

function buildFilters() {
  seg($('#f-scope'), set.scopes.map((s) => [s.id, s.name]), (id) => id === state.scope, (id) => {
    state.scope = id; selected = null; pair = null; setMapView(); update();
  });
  seg($('#f-range'), RANGES.map((r) => [r.id, r.label]), (id) => id === state.range && !state.day, (id) => {
    state.range = id; state.day = null; update();
  });
  seg($('#f-modes'), MODES, (id) => state.modes.includes(id), (id) => {
    const on = state.modes.includes(id);
    if (on && state.modes.length === 1) return;  // keep at least one
    state.modes = on ? state.modes.filter((m) => m !== id) : MODES.map(([m]) => m).filter((m) => m === id || state.modes.includes(m));
    update();
  });
  $('#f-first').setAttribute('aria-pressed', String(state.firstOfDay));
  $('#f-day-wrap').hidden = !state.day;
  if (state.day) $('#f-day').textContent = dayLabel(state.day, { weekday: true }) + '  ×';
  seg($('#views'), VIEWS.map((v) => [v.id, v.label]), (id) => id === state.view, (id) => {
    state.view = id; saveState(); buildFilters(); renderMap();
  });
  for (const btn of document.querySelectorAll('#days-unit button')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.unit === state.unit));
  }
}

// ----- the map -----

function setMapView() {
  const scope = set.scopes.find((s) => s.id === state.scope) ?? set.scopes[0];
  map.setView(viewOf(set, scope, placesInScope(set, scope.id).map((p) => p.id)));
  map.setZoomable(true);
  panels.show(scope.id, panels.has(scope.id));
}

function renderMap() {
  const view = VIEWS.find((v) => v.id === state.view) ?? VIEWS[0];
  $('#mapwrap').dataset.scale = view.scale;
  $('#view-note').textContent = view.note;
  map.clearMarks();
  for (const p of placeStats.values()) {
    const v = view.value(p);
    if (v === null || v === undefined) continue;
    map.mark(p.id, 'step-' + view.step(v));
    if (view.faintFew && p.asked < FEW) map.mark(p.id, 'few');
  }
  if (selected) {
    map.mark(selected, 'selected');
    for (const { id } of [...(placeStats.get(selected)?.clickedInstead ?? []), ...(placeStats.get(selected)?.clickedFor ?? [])].slice(0, 6)) map.mark(id, 'partner');
  }
  if (pair) { map.mark(pair.a, 'selected'); map.mark(pair.b, 'selected'); }
  const legend = $('#legend');
  legend.replaceChildren(
    ...view.keys.map((k, i) => el('span', { class: 'key' },
      el('span', { class: 'swatch', style: `background: var(--${view.scale}-${i + 1})` }), k)),
    el('span', { class: 'key muted' }, el('span', { class: 'swatch', style: 'background: var(--map-land); outline: 1px solid var(--rule)' }), 'not asked'),
    view.faintFew ? el('span', { class: 'key muted' }, `fainter: asked under ${FEW} times`) : null,
  );
  drawMixLines();
}

function drawMixLines() {
  const svg = d3.select('#mix-lines');
  svg.selectAll('*').remove();
  const view = VIEWS.find((v) => v.id === state.view);
  if (!view?.lines) return;
  // On a region's map, only pairs inside the region (the list below has all).
  const regional = set.scopes.find((s) => s.id === state.scope)?.regions;
  const top = mixPairs.filter((p) => !regional || (placeStats.has(p.a) && placeStats.has(p.b))).slice(0, 60);
  const max = d3.max(top, (p) => p.n) || 1;
  for (const p of top) {
    const A = set.byId.get(p.a), B = set.byId.get(p.b);
    const pa = A && map.project(A.anchor), pb = B && map.project(B.anchor);
    if (!pa || !pb) continue;
    const [mx, my] = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
    const [dx, dy] = [pb[0] - pa[0], pb[1] - pa[1]];
    const c = [mx - dy * 0.18, my + dx * 0.18];
    const on = pair && pair.a === p.a && pair.b === p.b;
    svg.append('path')
      .attr('d', `M${pa[0]},${pa[1]} Q${c[0]},${c[1]} ${pb[0]},${pb[1]}`)
      .attr('class', on ? 'on' : null)
      .attr('stroke-width', 1.2 + 4 * Math.sqrt(p.n / max))
      .on('mousemove', (e) => showTip(e, el('span', {}, b(p.n + ' '), `${nameOf(p.a)} ↔ ${nameOf(p.b)}`),
        muted(`asked ${nameOf(p.a)}, clicked ${nameOf(p.b)}: ${p.ab} · the other way: ${p.ba}`)))
      .on('mouseleave', hideTip)
      .on('click', () => pickPair(p));
  }
}

function placeLine(id) {
  const p = placeStats.get(id);
  const place = set.byId.get(id);
  if (!place) return null;
  if (!place.askable) return [b(place.name), muted('not asked (a territory)')];
  if (!p) return [b(place.name), muted('outside this region')];
  if (!p.asked) return [b(place.name), muted('not asked yet')];
  return [b(place.name), `asked ${p.asked}, ${p.first} first try (${pct(p.rate)})`,
          muted(`median ${secs(p.medianMs)} · last ${dayLabel(p.lastDay)}`)];
}

function onMapMove(e) {
  if (e.target.closest('#mix-lines path')) return;
  const hit = e.target.closest('[data-id]');
  const lines = hit && placeLine(hit.getAttribute('data-id'));
  if (lines) showTip(e, ...lines); else hideTip();
}

function pick(id) {
  selected = id && set.byId.get(id)?.askable ? id : null;
  pair = null;
  renderMap();
  renderDetail();
  renderPlaces();
  renderMixups();
}

function pickPair(p) {
  pair = pair && pair.a === p.a && pair.b === p.b ? null : { a: p.a, b: p.b };
  selected = null;
  if (pair && state.view !== 'mixups') { state.view = 'mixups'; buildFilters(); }
  renderMap();
  renderDetail();
  renderMixups();
}

function renderDetail() {
  const box = $('#detail');
  if (!selected) { box.hidden = true; return; }
  const p = placeStats.get(selected);
  const place = set.byId.get(selected);
  const hist = S.placeHistory(cur.asks, selected);
  const list = (items) => items.length
    ? items.slice(0, 6).map(({ id, n }) => `${nameOf(id)} ×${n}`).join(', ') : 'none';
  box.replaceChildren(
    el('button', { class: 'close', title: 'Close', onclick: () => pick(null) }, '×'),
    el('h2', {}, place.name),
    el('div', { class: 'muted' }, regionName(place.region)),
    p && p.asked ? el('p', {}, `Asked ${p.asked} · first try ${p.first} (${pct(p.rate)}) · median ${secs(p.medianMs)}`)
      : el('p', { class: 'muted' }, 'Not asked in this selection.'),
    p && p.asked ? el('p', {}, 'Last five: ', dots5(p.last5), '  ', muted('last asked ' + dayLabel(p.lastDay))) : null,
    el('h3', {}, 'Clicked instead'), el('p', {}, list(p?.clickedInstead ?? [])),
    el('h3', {}, 'Clicked when another was asked'), el('p', {}, list(p?.clickedFor ?? [])),
    el('h3', {}, 'Every ask'),
    el('ul', {}, hist.slice(0, 200).map((a) => el('li', {},
      el('span', { class: 'when' }, `${dayLabel(a.day)} ${clock(a.time, a.tz)}`),
      el('span', {}, dots5([a.outcome]), ' ', resultText(a),
        a.wrong.length ? muted(' · ' + a.wrong.map((w) => (w ? nameOf(w) : '?')).join(', ')) : null,
        muted(` · ${modeName(a.mode)}${a.scope !== 'world' ? '' : ', World'}`))))),
  );
  box.hidden = false;
}

function dots5(outcomes) {
  return el('span', { class: 'dots5' }, outcomes.map((o) => el('i', { class: 'o-' + o, title: o })));
}

// ----- summary -----

function renderSummary() {
  const s = S.summary(cur.asks, cur.rounds, today);
  const tile = (label, value, sub) => el('div', { class: 'tile' },
    el('div', { class: 'label' }, label), el('div', { class: 'value' }, value), sub ? el('div', { class: 'sub' }, sub) : null);
  $('#summary').replaceChildren(
    tile('Today', `${num(s.today.asks)} asks`, s.today.asks ? `${pct(s.today.rate)} first try · ${mins(s.today.ms)} · ${s.today.rounds} rounds` : 'not played yet'),
    tile('Streak', `${s.streak.current} day${s.streak.current === 1 ? '' : 's'}`, `longest ${s.streak.longest}`),
    tile('Days played', num(s.daysPlayed), s.firstDay ? `since ${dayLabel(s.firstDay)}` : ''),
    tile('Asks', num(s.total.asks), `${Math.round(s.dailyAverage)} a day on days played`),
    tile('First try', pct(s.total.rate), `${num(s.total.first)} of ${num(s.total.asks)}`),
    tile('Time played', mins(s.total.ms), `${num(s.total.rounds)} rounds`),
  );
}

// ----- charts -----

function emptyNote(plot, text = 'Nothing played in this selection yet.') {
  plot.replaceChildren(el('div', { class: 'empty' }, text));
}

function roundedTop(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

// Columns from one baseline, stacked when `keys` is given ([key, class]).
// items: [{ label, ...values }]; tip(item) -> lines; after(svg, x, y, m).
function columns(plot, items, { keys = null, value = null, height = 170, tipOf, every = null, after, yFormat = d3.format(',~d') }) {
  plot.replaceChildren();
  const W = Math.max(plot.clientWidth, 260), H = height, m = { t: 8, r: 6, b: 22, l: 40 };
  const svg = d3.select(plot).append('svg').attr('width', W).attr('height', H);
  const total = (d) => (keys ? d3.sum(keys, ([k]) => d[k]) : value(d));
  const x = d3.scaleBand().domain(d3.range(items.length)).range([m.l, W - m.r]).paddingInner(items.length > 60 ? 0.12 : 0.25);
  const y = d3.scaleLinear().domain([0, d3.max(items, total) || 1]).nice(4).range([H - m.b, m.t]);
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSizeOuter(0).tickFormat(yFormat)).call((g) => g.select('.domain').remove());
  const bw = Math.max(1, Math.min(24, x.bandwidth())), off = (x.bandwidth() - bw) / 2;
  const step = every ?? Math.max(1, Math.ceil(items.length / Math.max(2, Math.floor((W - m.l) / 70))));
  items.forEach((d, i) => {
    const g = svg.append('g').attr('class', 'col');
    const x0 = x(i) + off;
    let base = y(0);
    const parts = keys ? keys.map(([k, cls]) => [d[k], cls]) : [[value(d), 'bar']];
    const lastOn = parts.map(([v]) => v > 0).lastIndexOf(true);
    parts.forEach(([v, cls], j) => {
      if (!(v > 0)) return;
      const h = y(0) - y(v);
      const gap = base < y(0) ? 2 : 0;
      const top = base - h, hh = Math.max(0.5, h - gap);
      if (j === lastOn) g.append('path').attr('class', cls).attr('d', roundedTop(x0, top, bw, hh, 4));
      else g.append('rect').attr('class', cls).attr('x', x0).attr('y', top).attr('width', bw).attr('height', hh);
      base = top;
    });
    g.append('rect').attr('class', 'hit').attr('x', x(i)).attr('y', m.t).attr('width', x.bandwidth()).attr('height', H - m.t - m.b)
      .on('mousemove', (e) => showTip(e, ...tipOf(d))).on('mouseleave', hideTip);
    if (i % step === 0) {
      svg.append('text').attr('class', 'cal-label').attr('x', x(i) + x.bandwidth() / 2).attr('y', H - 6)
        .attr('text-anchor', 'middle').text(d.label);
    }
  });
  if (after) after(svg, x, y, m, W, H);
}

function legendRow(container, keys) {
  container.replaceChildren(...keys.map(([label, cls]) => el('span', { class: 'key' }, el('span', { class: 'swatch ' + cls.replace('seg-', 'o-') }), label)));
}

const OUTCOME_KEYS = [['first', 'seg-first'], ['later', 'seg-later'], ['failed', 'seg-failed']];
const OUTCOME_WORDS = { first: 'First try', later: '2nd or 3rd try, or mixed up', failed: "Missed, didn't know, or a guess" };

function dayRange() {
  const days = [...cur.asks.map((a) => a.day), ...cur.rounds.map((r) => r.day)].sort();
  if (!days.length) return null;
  const a = filterArgs();
  return [a.since ?? days[0], a.until ?? today];
}

// The calendar ignores the time filter: always the last year, a click on a
// day filters everything to it.
function renderCalendar() {
  const box = $('#c-calendar'), plot = $('.plot', box);
  const all = S.applyFilter(history, set, filterArgs({ withTime: false }));
  plot.replaceChildren();
  const cell = 12, gap = 2, top = 16, left = 28;
  const W = Math.max(plot.clientWidth, 300);
  const weeks = Math.max(8, Math.min(53, Math.floor((W - left) / (cell + gap))));
  const tNum = dayNumber(today);
  const monday = tNum - ((tNum + 3) % 7);
  const start = monday - (weeks - 1) * 7;
  const days = S.byDay(all.asks, all.rounds, dayFromNumber(start), today);
  const max = d3.max(days, (d) => d.asks) || 1;
  const svg = d3.select(plot).append('svg').attr('width', left + weeks * (cell + gap)).attr('height', top + 7 * (cell + gap));
  ['Mon', '', 'Wed', '', 'Fri', '', ''].forEach((t, i) => t && svg.append('text').attr('class', 'cal-label')
    .attr('x', 0).attr('y', top + i * (cell + gap) + cell - 2).text(t));
  let lastMonth = null, lastLabelW = -9;
  days.forEach((d, i) => {
    const n = start + i, w = Math.floor(i / 7), row = i % 7;
    const month = d.day.slice(5, 7);
    // A month's name over its first week, if there's room (none for a
    // month already half over in the first column).
    const room = w - lastLabelW >= 3 && w <= weeks - 2 && !(w === 0 && Number(d.day.slice(8)) > 14);
    if (row === 0 && month !== lastMonth && (lastMonth = month) && room) {
      lastLabelW = w;
      svg.append('text').attr('class', 'cal-label').attr('x', left + w * (cell + gap)).attr('y', 10)
        .text(new Date(d.day + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }));
    }
    const step = d.asks ? Math.max(1, Math.ceil((5 * d.asks) / max)) : 0;
    svg.append('rect')
      .attr('class', `cal-day${step ? ' step-' + step : ''}${n > tNum ? ' future' : ''}${state.day === d.day ? ' picked' : ''}`)
      .attr('x', left + w * (cell + gap)).attr('y', top + row * (cell + gap)).attr('width', cell).attr('height', cell).attr('rx', 2)
      .on('mousemove', (e) => showTip(e, b(dayLabel(d.day, { weekday: true })),
        d.asks ? `${num(d.asks)} asks · ${pct(d.rate)} first try` : 'not played',
        d.rounds ? muted(`${d.rounds} rounds · ${mins(d.ms)}`) : ''))
      .on('mouseleave', hideTip)
      .on('click', () => { if (!d.asks) return; state.day = state.day === d.day ? null : d.day; update(); });
  });
  const s = S.summary(all.asks, all.rounds, today);
  $('.note', box).textContent = s.daysPlayed
    ? `Streak ${s.streak.current} · longest ${s.streak.longest} · ${s.daysPlayed} days played since ${dayLabel(s.firstDay)} · ${Math.round(s.dailyAverage)} asks a day on days played. Click a day to see only that day.`
    : '';
}

function renderDays() {
  const box = $('#c-days'), plot = $('.plot', box);
  const range = dayRange();
  if (!range) { emptyNote(plot); $('.legend-row', box).replaceChildren(); return; }
  let items = S.byDay(cur.asks, cur.rounds, range[0], range[1]).map((d) => ({ ...d, label: dayLabel(d.day) }));
  if (items.length > 120) {  // long ranges: one column a week
    const weeks = new Map();
    for (const d of items) {
      const n = dayNumber(d.day), k = dayFromNumber(n - ((n + 3) % 7));
      if (!weeks.has(k)) weeks.set(k, { day: k, label: dayLabel(k), week: true, asks: 0, first: 0, later: 0, failed: 0, ms: 0, rounds: 0 });
      const w = weeks.get(k);
      for (const f of ['asks', 'first', 'later', 'failed', 'ms', 'rounds']) w[f] += d[f];
    }
    items = [...weeks.values()].map((w) => ({ ...w, rate: w.asks ? w.first / w.asks : null }));
  }
  const when = (d) => (d.week ? 'Week of ' + dayLabel(d.day) : dayLabel(d.day, { weekday: true }));
  if (state.unit === 'minutes') {
    legendRow($('.legend-row', box), []);
    columns(plot, items, { value: (d) => d.ms / 60000, tipOf: (d) => [b(when(d)), `${mins(d.ms)} · ${d.rounds} rounds`] });
  } else {
    legendRow($('.legend-row', box), OUTCOME_KEYS.map(([k, c]) => [OUTCOME_WORDS[k], c]));
    columns(plot, items, { keys: OUTCOME_KEYS, tipOf: (d) => [b(when(d)), `${num(d.asks)} asks · ${pct(d.rate)} first try`,
      muted(`first ${d.first} · later ${d.later} · failed ${d.failed}`)] });
  }
}

function renderRate() {
  const plot = $('#c-rate .plot');
  const range = dayRange();
  if (!range) return emptyNote(plot);
  const span = dayNumber(range[1]) - dayNumber(range[0]) + 1;
  const pts = span > 35
    ? S.byWeek(cur.asks).map((w) => ({ label: dayLabel(w.week), when: 'Week of ' + dayLabel(w.week), rate: w.rate, n: w.asks }))
    : S.byDay(cur.asks, cur.rounds, range[0], range[1]).map((d) => ({ label: dayLabel(d.day), when: dayLabel(d.day, { weekday: true }), rate: d.rate, n: d.asks }));
  plot.replaceChildren();
  const W = Math.max(plot.clientWidth, 260), H = 170, m = { t: 10, r: 10, b: 22, l: 40 };
  const svg = d3.select(plot).append('svg').attr('width', W).attr('height', H);
  const x = d3.scalePoint().domain(d3.range(pts.length)).range([m.l + 8, W - m.r - 8]).padding(pts.length === 1 ? 0.5 : 0);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('.0%')).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  const line = d3.line().defined((p) => p.rate !== null).x((p, i) => x(i)).y((p) => y(p.rate));
  svg.append('path').attr('class', 'rate-line').attr('d', line(pts));
  const step = Math.max(1, Math.ceil(pts.length / Math.floor((W - m.l) / 70)));
  pts.forEach((p, i) => {
    if (i % step === 0) svg.append('text').attr('class', 'cal-label').attr('x', x(i)).attr('y', H - 6).attr('text-anchor', 'middle').text(p.label);
    if (p.rate === null) return;
    svg.append('circle').attr('class', 'rate-dot').attr('cx', x(i)).attr('cy', y(p.rate)).attr('r', 4);
    svg.append('circle').attr('class', 'hit').attr('cx', x(i)).attr('cy', y(p.rate)).attr('r', 12)
      .on('mousemove', (e) => showTip(e, b(pct(p.rate)), `${p.when}`, muted(`${num(p.n)} asks`))).on('mouseleave', hideTip);
  });
}

function renderModes() {
  const plot = $('#c-modes .plot');
  const rows = S.byMode(cur.asks).filter((r) => r.asks);
  if (!rows.length) return emptyNote(plot);
  const PART = [['1', 'first try', 'first'], ['mixed', 'mixed up', 'later'], ['2', '2nd try', 'later'], ['3', '3rd try', 'later'],
                ['miss', 'missed', 'failed'], ['idk', "didn't know", 'failed'], ['guess', 'guess', 'failed'], ['left', 'left', 'failed']];
  plot.replaceChildren(...rows.map((r) => {
    const groups = OUTCOME_KEYS.map(([o]) => [o, d3.sum(PART.filter((p) => p[2] === o), (p) => r.results[p[0]])]).filter(([, n]) => n);
    return el('div', { class: 'mode-row' },
      el('div', { class: 'head' }, el('span', {}, b(modeName(r.mode))), el('span', { class: 'muted' }, `${num(r.asks)} asks · ${pct(r.rate)} first try`)),
      el('div', { class: 'split', role: 'img', 'aria-label': groups.map(([o, n]) => `${OUTCOME_WORDS[o]} ${pct(n / r.asks)}`).join(', ') },
        groups.map(([o, n]) => {
          const i = el('i', { class: 'o-' + o, style: `flex: ${n} 0 0` });
          i.addEventListener('mousemove', (e) => showTip(e, b(pct(n / r.asks)), OUTCOME_WORDS[o], muted(`${num(n)} of ${num(r.asks)}`)));
          i.addEventListener('mouseleave', hideTip);
          return i;
        })),
      el('div', { class: 'parts' }, PART.filter((p) => r.results[p[0]]).map((p) => `${p[1]} ${pct(r.results[p[0]] / r.asks)}`).join(' · ')));
  }));
}

function renderRegions() {
  const plot = $('#c-regions .plot');
  const places = S.scopePlaces(set, state.scope);
  const rows = S.byRegion(cur.asks, places, placeStats);
  if (!cur.asks.length) return emptyNote(plot);
  plot.replaceChildren(el('table', { class: 'data' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Region'), el('th', { class: 'num' }, 'Places asked'), el('th', { class: 'num' }, 'Asks'),
      el('th', {}, 'First try'), el('th', { class: 'num' }, 'Median time'), el('th', {}, 'Last played'))),
    el('tbody', {}, rows.map((r) => el('tr', {},
      el('td', {}, regionName(r.region)),
      el('td', { class: 'num' }, `${r.asked} of ${r.places}`),
      el('td', { class: 'num' }, num(r.asks)),
      el('td', {}, el('span', { class: 'ratebar' }, el('i', { style: `width: ${Math.round((r.rate ?? 0) * 100)}%` })), pct(r.rate)),
      el('td', { class: 'num' }, secs(r.medianMs)),
      el('td', {}, r.lastDay ? dayLabel(r.lastDay) : '–'))))));
}

function renderHours() {
  const plot = $('#c-hours .plot');
  if (!cur.asks.length) return emptyNote(plot);
  const items = S.byHour(cur.asks).map((h) => ({ ...h, label: String(h.hour) }));
  columns(plot, items, { value: (d) => d.asks, every: 3, height: 150,
    tipOf: (d) => [b(`${String(d.hour).padStart(2, '0')}:00–${String(d.hour).padStart(2, '0')}:59`), `${num(d.asks)} asks`, d.asks ? muted(`${pct(d.rate)} first try`) : ''] });
}

function renderSpeed() {
  const plot = $('#c-speed .plot');
  const sp = S.speed(cur.asks);
  if (!sp.values.length) return emptyNote(plot);
  const BIN = 500, LAST = 15000;
  const bins = d3.range(0, LAST, BIN).map((lo) => ({ lo, hi: lo + BIN, n: 0 }));
  bins.push({ lo: LAST, hi: Infinity, n: 0 });
  for (const v of sp.values) bins[Math.min(bins.length - 1, Math.floor(v / BIN))].n += 1;
  const items = bins.map((x) => ({ ...x, label: x.hi === Infinity ? '15 s +' : x.lo % 5000 === 0 ? `${x.lo / 1000} s` : '' }));
  columns(plot, items, { value: (d) => d.n, every: 1, height: 150,
    tipOf: (d) => [b(num(d.n)), d.hi === Infinity ? '15 s or more' : `${(d.lo / 1000).toFixed(1)}–${(d.hi / 1000).toFixed(1)} s`,
                   muted(`${pct(d.n / sp.values.length)} of first-try answers`)],
    after: (svg, x, y, m, W, H) => {
      const i = Math.min(bins.length - 1, Math.floor(sp.median / BIN));
      const mx = x(i) + x.bandwidth() * ((sp.median % BIN) / BIN);
      svg.append('line').attr('class', 'median-line').attr('x1', mx).attr('x2', mx).attr('y1', m.t).attr('y2', H - m.b);
      svg.append('text').attr('class', 'median-text').attr('x', mx + 4).attr('y', m.t + 8).text(`median ${secs(sp.median)}`);
    } });
}

const PLACE_COLS = [
  { key: 'name', label: 'Place', get: (p) => p.name, cmp: (a, b) => a.name.localeCompare(b.name) },
  { key: 'region', label: 'Region', get: (p) => regionName(p.region), cmp: (a, b) => a.region.localeCompare(b.region) },
  { key: 'asked', label: 'Asked', num: true, get: (p) => p.asked, cmp: (a, b) => b.asked - a.asked },
  { key: 'rate', label: 'First try', get: (p) => p.rate, cmp: (a, b) => (a.rate ?? 2) - (b.rate ?? 2) },
  { key: 'last5', label: 'Last five', get: (p) => p.last5 },
  { key: 'ms', label: 'Median time', num: true, get: (p) => p.medianMs, cmp: (a, b) => (b.medianMs ?? -1) - (a.medianMs ?? -1) },
  { key: 'last', label: 'Last asked', get: (p) => p.lastDay, cmp: (a, b) => (a.lastDay ?? '').localeCompare(b.lastDay ?? '') },
];

function renderPlaces() {
  const plot = $('#c-places .plot');
  const rows = [...placeStats.values()];
  const col = PLACE_COLS.find((c) => c.key === placeSort.key);
  rows.sort(col ? (a, b) => placeSort.dir * col.cmp(a, b) || S.troubleOrder(a, b) : S.troubleOrder);
  const shownRows = rows.slice(0, shown.places);
  const head = (c) => {
    const sortable = Boolean(c.cmp);
    const label = sortable ? el('button', {
      'aria-sort': placeSort.key === c.key ? (placeSort.dir === 1 ? 'descending' : 'ascending') : null,
      title: 'Sort', onclick: () => { placeSort = { key: c.key, dir: placeSort.key === c.key ? -placeSort.dir : 1 }; renderPlaces(); },
    }, c.label) : c.label;
    return el('th', { class: c.num ? 'num' : null }, label);
  };
  plot.replaceChildren(
    el('p', { class: 'note muted' }, `Sorted by ${col ? col.label.toLowerCase() : 'trouble: most failures first'}. Click a place to see it on the map. `,
      placeSort.key !== 'trouble' ? el('button', { class: 'more', onclick: () => { placeSort = { key: 'trouble', dir: 1 }; renderPlaces(); } }, 'Trouble first') : null),
    el('table', { class: 'data' },
      el('thead', {}, el('tr', {}, PLACE_COLS.map(head))),
      el('tbody', {}, shownRows.map((p) => el('tr', {
        class: 'pick' + (p.id === selected ? ' on' : ''), tabindex: '0',
        onclick: () => { pick(p.id); $('#map-section').scrollIntoView({ behavior: 'smooth' }); },
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(p.id); } },
      },
        el('td', {}, p.name), el('td', {}, regionName(p.region)), el('td', { class: 'num' }, p.asked || '–'),
        el('td', {}, p.asked ? [el('span', { class: 'ratebar' }, el('i', { style: `width: ${Math.round(p.rate * 100)}%` })), pct(p.rate)] : '–'),
        el('td', {}, dots5(p.last5)), el('td', { class: 'num' }, secs(p.medianMs)),
        el('td', {}, p.lastDay ? dayLabel(p.lastDay) : 'never'))))),
    rows.length > shown.places ? el('button', { class: 'more', onclick: () => { shown.places = rows.length; renderPlaces(); } }, `Show all ${rows.length}`) : null,
  );
}

function renderMixups() {
  const plot = $('#c-mixups .plot');
  if (!mixPairs.length) return emptyNote(plot, 'No mix-ups in this selection.');
  const items = mixPairs.slice(0, shown.mixups);
  plot.replaceChildren(
    el('ul', { class: 'pairs' }, items.map((p) => el('li', {
      class: pair && pair.a === p.a && pair.b === p.b ? 'on' : null, tabindex: '0',
      onclick: () => { pickPair(p); $('#map-section').scrollIntoView({ behavior: 'smooth' }); },
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickPair(p); } },
    }, el('span', { class: 'n' }, p.n), el('span', {}, `${nameOf(p.a)} ↔ ${nameOf(p.b)}`),
       muted(`${p.ab} / ${p.ba} · ${dayLabel(p.lastDay)}`)))),
    mixPairs.length > shown.mixups ? el('button', { class: 'more', onclick: () => { shown.mixups += 24; renderMixups(); } }, 'Show more') : null,
    el('p', { class: 'note muted' }, 'Count, then how often each way round (asked the first, clicked the second / the other way). Click a pair to see it on the map.'),
  );
}

function renderRounds() {
  const plot = $('#c-rounds .plot');
  const list = S.roundList(cur.rounds);
  if (!list.length) return emptyNote(plot);
  plot.replaceChildren();
  // Scores over time, oldest on the left.
  const pts = list.slice().reverse();
  const W = Math.max(plot.clientWidth, 260), H = 120, m = { t: 8, r: 10, b: 8, l: 40 };
  const svg = d3.select(plot).append('svg').attr('width', W).attr('height', H);
  const x = d3.scalePoint().domain(d3.range(pts.length)).range([m.l + 6, W - m.r - 6]).padding(pts.length === 1 ? 0.5 : 0);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(2).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(2).tickFormat(d3.format('.0%')).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  pts.forEach((r, i) => {
    if (r.rate === null) return;
    svg.append('circle').attr('class', 'rate-dot').attr('cx', x(i)).attr('cy', y(r.rate)).attr('r', 4);
    svg.append('circle').attr('class', 'hit').attr('cx', x(i)).attr('cy', y(r.rate)).attr('r', 10)
      .on('mousemove', (e) => showTip(e, b(pct(r.rate)), `${scopeName(r.scope)} · ${modeName(r.mode)}${r.replay ? ' · replay' : ''}`,
        muted(`${dayLabel(r.day)} · ${r.first} of ${r.asked} · ${mins(r.playMs)}`))).on('mouseleave', hideTip);
  });
  const rows = list.slice(0, shown.rounds);
  plot.append(el('table', { class: 'data' },
    el('thead', {}, el('tr', {}, el('th', {}, 'When'), el('th', {}, 'Region'), el('th', {}, 'Mode'),
      el('th', { class: 'num' }, 'Asked'), el('th', {}, 'First try'), el('th', { class: 'num' }, 'Time'))),
    el('tbody', {}, rows.map((r) => el('tr', {},
      el('td', {}, `${dayLabel(r.day)} ${clock(r.time, cur.rounds.find((x) => x.key === r.key)?.asks[0]?.tz ?? null)}`),
      el('td', {}, scopeName(r.scope), r.replay ? muted(' · replay') : null),
      el('td', {}, modeName(r.mode)),
      el('td', { class: 'num' }, r.size && r.size !== r.asked ? `${r.asked} of ${r.size}` : r.asked),
      el('td', {}, `${pct(r.rate)}`, r.finished ? null : muted(' · stopped early')),
      el('td', { class: 'num' }, mins(r.playMs)))))));
  if (list.length > shown.rounds) plot.append(el('button', { class: 'more', onclick: () => { shown.rounds += 30; renderRounds(); } }, 'Show more'));
}

function renderCharts() {
  renderCalendar();
  renderDays();
  renderRate();
  renderModes();
  renderRegions();
  renderHours();
  renderSpeed();
  renderPlaces();
  renderMixups();
  renderRounds();
}

// ----- everything -----

function update() {
  saveState();
  today = localParts(Date.now()).day;
  buildFilters();
  cur = S.applyFilter(history, set, filterArgs());
  placeStats = S.byPlace(cur.asks, S.scopePlaces(set, state.scope));
  mixPairs = S.mixUps(cur.asks).bothWays;
  mixCount = new Map();
  for (const p of mixPairs) for (const id of [p.a, p.b]) mixCount.set(id, (mixCount.get(id) ?? 0) + p.n);
  if (selected && !placeStats.has(selected)) selected = null;
  renderMap();
  renderDetail();
  renderSummary();
  renderCharts();
}

async function boot() {
  $('#back').onclick = () => { location.href = 'index.html' + location.search; };
  $('#f-first').onclick = () => { state.firstOfDay = !state.firstOfDay; update(); };
  $('#f-day').onclick = () => { state.day = null; update(); };
  for (const btn of document.querySelectorAll('#days-unit button')) {
    btn.onclick = () => { state.unit = btn.dataset.unit; saveState(); buildFilters(); renderDays(); };
  }
  try {
    set = await loadSet(SET_NAME);
  } catch (err) {
    $('main').replaceChildren(el('p', { class: 'error' }, err.message));
    return;
  }
  if (!set.scopes.some((s) => s.id === state.scope)) state.scope = set.scopes[0].id;
  map = createMap($('#map'), { places: set.places, shapes: set.shapes });
  map.onClick((id) => pick(id));
  map.onZoom(drawMixLines);
  panels = createPanels({ main: map, set, container: $('#panels'), areas: $('#panel-areas'), onClick: (id) => pick(id) });
  $('#mapwrap').addEventListener('mousemove', onMapMove);
  $('#mapwrap').addEventListener('mouseleave', hideTip);

  let lines = [];
  try {
    lines = await createStore().loadEvents();
  } catch (err) {
    $('#loaded').textContent = "Couldn't read the log: " + err.message;
  }
  const sizes = Object.fromEntries(set.scopes.map((s) => [s.id, placesInScope(set, s.id).length]));
  history = readLog(lines, { scopeSizes: sizes });
  const c = history.counts;
  if (lines.length) {
    $('#loaded').textContent = `${num(c.lines)} log lines` + (c.repeats ? ` · ${c.repeats} repeats left out` : '')
      + (c.undone ? ` · ${c.undone} undone` : '') + ` · read ${clock(Date.now(), null)}`;
  }
  today = localParts(Date.now()).day;
  setMapView();
  update();
  $('#views button[aria-pressed="true"]')?.focus({ preventScroll: true });

  let lastW = innerWidth;
  new ResizeObserver(() => {
    if (Math.abs(innerWidth - lastW) < 8) return;
    lastW = innerWidth;
    clearTimeout(boot.t);
    boot.t = setTimeout(renderCharts, 150);
  }).observe(document.body);

  window.geoStats = { set, map, get history() { return history; }, get cur() { return cur; }, get placeStats() { return placeStats; }, state };
}

boot();
