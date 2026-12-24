// The stats page (stats.html): reads the click log through history.js,
// counts with stats.js, and draws the map views and the charts. Writes
// nothing to the log. Opened from the main menu; the Menu button goes back.
//
// No keys (like the menu): Tab / Shift+Tab, Enter or Space. Layout, words,
// colours and the thresholds below are placeholders (Tyler's call).

import { toCsv, toJsonLines, saveFile } from './export.js';
import './storage.js';  // moves the old storage keys first
import { createMap } from './map.js';
import { createPanels } from './panels.js';
import { createStore } from './store.js';
import { loadSet, placesInScope, isWhole, SETS, LAYER_FILES, capitalOf, capitalsOf, fetchJson } from './sets.js';
import { loadSettings, applySettings } from './settings.js';
import { viewOf, mainShapes, drawnElsewhere } from './layout.js';
import { readLog, localParts, dayNumber, dayFromNumber, answerOf as answerOfLayer } from './history.js';
import * as S from './stats.js';
import { el, pct, secs, num, capitalise, setRoundLook } from './ui.js';
import { quizOf } from './quizzes.js';
import { fakeLog } from './fake-log.js';

const d3 = window.d3;
const $ = (sel, root = document) => root.querySelector(sel);
// The map set: World, unless the address asks for another (Tyler,
// 2026-11-27: the US states' stats are reached only from the region list,
// under North America; the set the menu last played doesn't count here).
const PARAMS = new URLSearchParams(location.search);
const asked = PARAMS.get('set');
const SET_NAME = SETS.some((s) => s.id === asked) ? asked : SETS[0].id;
// The playground (sketch/playground.html, 2026-11-27): ?fake shows made-up
// play (fake-log.js; ?seed, ?days, ?skill) instead of the log, which isn't
// read at all, and remembers its picks apart from the real page's.
const FAKE = PARAMS.has('fake');
const fakeOptions = () => ({ seed: Number(PARAMS.get('seed')) || 1, days: Number(PARAMS.get('days')) || 90,
                             skill: Number(PARAMS.get('skill')) || 0.55 });
// What the page shows is remembered per map set (World's under the old key).
const stateKey = (id) => (id === 'world' ? 'atlas-cognita.stats' : `atlas-cognita.stats.${id}`) + (FAKE ? '.fake' : '');
const STATE_KEY = stateKey(SET_NAME);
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
// What the page can show (the What dropdown): Countries (layer 'location'),
// clicked or typed; Capitals and Cities (2026-11-27). Flags are on the
// dropdown but not counted yet (no map to show them on).
export const STATS_LAYERS = ['location', 'capital', 'city'];
const QTYPES = ['locate', 'name'];
// The words that differ between Click and Type answers, and both pooled
// (placeholders).
const WORDS = {
  locate: { right: 'right click', did: 'clicked', Did: 'Clicked', wrongs: 'wrong clicks', first: 'first click', went: 'a wrong click went to' },
  name: { right: 'right answer', did: 'typed', Did: 'Typed', wrongs: 'wrong answers', first: 'first try', went: 'a wrong answer named' },
  both: { right: 'right answer', did: 'clicked or typed', Did: 'Clicked or typed', wrongs: 'wrong answers', first: 'first try', went: 'a wrong answer named' },
};
// Capitals pool both (the mode decides: Easy clicks, Normal and Hard type).
const words = () => (isCap() || state.qtypes.length > 1 ? WORDS.both : WORDS[state.qtypes[0]] ?? WORDS.locate);
const MIX_MIN = 3;  // a mix-up counts as a pattern from this many questions (Tyler, 2026-11-19)

// The map's views, in one list. Stage 3 adds "strength" here (docs/decisions.md,
// "Notes for later"). value(place stats) -> number, or null for no data
// (grey, like a territory). Colours are smooth, from the lowest value in
// view to the highest (Tyler, 2026-11-19): scale picks the colours
// (stats.css), rank colours by rank instead of value (equal values share a
// colour), rankable offers the switch. Mix-ups: Recall colours, shown
// stronger the more a place is mixed up (strength).
const VIEWS = [
  { id: 'rate', label: 'Recall', scale: 'recall', rankable: true, ends: ['worst', 'best'],
    note: () => `Share of asks got on the ${words().first}, from your worst place to your best.`,
    value: (p) => (p.asked ? p.rate : null) },
  { id: 'speed', label: 'Speed', scale: 'recall', invert: true, rankable: true, ends: ['slowest', 'fastest'],
    note: () => `Median time until the ${words().right}, from your slowest place (red) to your fastest (green).`,
    value: (p) => p.medianMs },
  { id: 'mixups', label: 'Mix-ups', scale: 'mix', lines: true, rankFrom: 'rate', ends: ['worst', 'best'],
    note: () => `Lines join places ${words().did} for each other at least ${MIX_MIN} times (within the region); thicker is more often. Recall colours, fainter the fewer mix-ups a place has.`,
    value: (p) => (p.asked ? p.rate : null),
    strength: (id) => mixCount.get(id) || 0 },
  { id: 'asked', label: 'Times asked', scale: 'amount', rank: true, ends: ['least', 'most'],
    note: () => 'Ranked from least asked to most; equal counts share a colour.',
    value: (p) => p.asked || null },
];

// ----- state -----

// A fresh start (Tyler, 2026-11-27): Recall, the whole map, all time, click
// and typed answers, Easy and Normal (not Hard).
const DEFAULT_STATE = { layer: 'location', qtypes: ['locate', 'name'], scope: 'world', range: 'all', modes: ['easy', 'normal'],
                        view: 'rate', unit: 'asks', day: null, rank: {} };
function loadState() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(STATE_KEY)); } catch { /* not remembered */ }
  return cleanState({ ...raw, ...fromRound() });
}
// Opened from a round's end screen (Tyler, 2026-12-23): its quiz, region,
// question type and mode, over all time. Taken out of the address, so a
// reload doesn't undo a filter changed since.
function fromRound() {
  if (!PARAMS.has('mode')) return {};
  const p = Object.fromEntries(['layer', 'qtype', 'scope', 'mode'].map((k) => [k, PARAMS.get(k)]));
  window.history.replaceState(null, '', `stats.html${SET_NAME === SETS[0].id ? '' : `?set=${SET_NAME}`}`);
  return { layer: p.layer, scope: p.scope, qtypes: [p.qtype], modes: [p.mode], range: 'all' };
}
// What was remembered, each field checked: anything missing, damaged or
// since removed (a view, a mode) falls back to its default, so an old entry
// can't break the page. The scope is checked against the set once it's loaded.
function cleanState(raw) {
  const s = { ...DEFAULT_STATE, modes: DEFAULT_STATE.modes.slice(), qtypes: DEFAULT_STATE.qtypes.slice(), rank: {} };
  if (!raw || typeof raw !== 'object') return s;
  if (typeof raw.scope === 'string') s.scope = raw.scope;
  if (RANGES.some((r) => r.id === raw.range)) s.range = raw.range;
  if (Array.isArray(raw.modes)) {
    const modes = MODES.map(([m]) => m).filter((m) => raw.modes.includes(m));
    if (modes.length) s.modes = modes;
  }
  if (STATS_LAYERS.includes(raw.layer)) s.layer = raw.layer;
  // Click, Type or both (2026-11-27: one at first, `qtype`).
  const qs = Array.isArray(raw.qtypes) ? raw.qtypes : [raw.qtype];
  if (QTYPES.some((q) => qs.includes(q))) s.qtypes = QTYPES.filter((q) => qs.includes(q));
  if (VIEWS.some((v) => v.id === raw.view)) s.view = raw.view;
  if (raw.unit === 'asks' || raw.unit === 'minutes') s.unit = raw.unit;
  if (raw.rank && typeof raw.rank === 'object') {
    for (const v of VIEWS) if (typeof raw.rank[v.id] === 'boolean') s.rank[v.id] = raw.rank[v.id];
  }
  return s;
}
function saveState() {
  try { const { day, ...keep } = state; localStorage.setItem(STATE_KEY, JSON.stringify(keep)); } catch { /* not remembered */ }
}

let state = loadState();
let worldScopes = [];  // World's scopes, for the region list's tree
let set, map, panels, history, today;
let rawLines = [];     // the log as read, for Export
let cur = { asks: [], rounds: [] };   // filtered
let placeStats = new Map();   // per target of the quiz shown (a place, a capital, a city)
let countryStats = new Map(); // capitals: per country, its capitals pooled (the country's fill)
let mixCount = new Map();
let mixPairs = [];
let mixAsks = [];             // cur.asks as mix-ups see them (capitals: by country)
let mixScope = new Set();     // the ids mix-ups may join in this region
let layersOf = {};            // set id -> the quizzes it has (the What list, the region tree)
let selected = null;   // a target id
let pair = null;       // { a, b } picked in the mix-ups list; the layout sketch adds ids (a group of 3+)
const shown = { places: 25, mixups: 12, rounds: 12 };
let placeSort = { key: 'trouble', dir: 1 };
// Told after every map redraw (new numbers, a pick, another view). Only
// sketch/stats-layout.js listens (2026-11-20); the page itself doesn't.
const listeners = [];

// ----- the quiz shown (Countries, Capitals, Cities; 2026-11-27) -----
// Countries are the model. Capitals: each capital is a target (sets.js
// capitalTargets: the country's id, or "ZAF~cape-town" for another of
// several), answered by its country. The map fills each country with its
// capitals pooled and colours each capital's dot by its own numbers (Tyler,
// 2026-11-27); a mix-up is between countries, drawn capital to capital.
// Cities: dots of their own on plain land; mix-ups are city to city.

const isCap = () => state.layer === 'capital';
const isCity = () => state.layer === 'city';
const PT = 'pt:';  // capitals' dots have ids of their own, so a dot and its country colour apart
let targetById = new Map();  // the quiz's targets over the whole set: { id, name, aside, region, answer, at }

function rowOf(q, t) {
  const e = q.entry(set, t);
  return { id: t.id, name: e.name, aside: e.aside, region: t.region, answer: t.answer ?? t.id,
           at: t.capital?.at ?? t.at ?? t.anchor };
}
function indexTargets() {
  const q = quizOf(state.layer);
  const whole = set.scopes.find(isWhole) ?? set.scopes[0];
  targetById = new Map(q.targets(set, whole.id).map((t) => [t.id, rowOf(q, t)]));
}
// What the quiz asks in a scope, as rows for stats.byPlace.
const targetsIn = (scopeId) => quizOf(state.layer).targets(set, scopeId).map((t) => targetById.get(t.id) ?? rowOf(quizOf(state.layer), t));
const answerOfT = (id) => answerOfLayer(state.layer, id);
const mixIdOf = (id) => (isCap() ? answerOfT(id) : id);  // a target's id in mix-ups
const UNIT = { capital: { one: 'capital', many: 'capitals' }, city: { one: 'city', many: 'cities' } };
const unitWord = () => UNIT[state.layer] ?? set.noun;          // what the numbers are about
const mixUnit = () => (isCap() ? set.noun : unitWord());       // what mix-ups join
// The dots a quiz draws: every capital, or every city, of the set.
function pointsOf() {
  if (isCap()) return [...targetById.values()].map((t) => ({ id: PT + t.id, lonLat: t.at }));
  if (isCity()) return [...targetById.values()].map((t) => ({ id: t.id, lonLat: t.at }));
  return [];
}
// The map's ids that show a target: its country and its dot (capitals), else its own.
const mapIdsOf = (id) => (isCap() ? [answerOfT(id), PT + id] : [id]);
// The target a map id (a click, a hover) stands for: a dot's, a country's
// own (Countries), a capital's country's first capital.
function targetAt(id) {
  if (!id) return null;
  if (id.startsWith(PT)) return id.slice(PT.length);
  if (targetById.has(id)) return id;
  return isCap() ? [...targetById.values()].find((t) => t.answer === id)?.id ?? null : null;
}
// Something clicked or typed instead, or a side of a mix-up: a place or a
// city; for capitals a country, named by its capital ("Kampala", or with
// `long` "Kampala (Uganda)"), or by itself when it has several.
function otherName(id, { long = false } = {}) {
  if (!id) return '?';
  if (isCap()) {
    const country = set.byId.get(id)?.name ?? id;
    const caps = capitalsOf(set, id);
    if (caps.length !== 1) return country;
    return long ? `${caps[0].name} (${country})` : caps[0].name;
  }
  if (isCity()) return set.cityById.get(id)?.name ?? id;
  return set.byId.get(id)?.name ?? id;
}
// Where a side of a mix-up is (its line's end): a place's middle, a capital, a city.
function anchorOf(id) {
  if (isCap()) return capitalOf(set, id)?.at ?? set.byId.get(id)?.anchor ?? null;
  if (isCity()) return set.cityById.get(id)?.at ?? null;
  return set.byId.get(id)?.anchor ?? null;
}
const regionOfId = (id) => targetById.get(id)?.region ?? set.byId.get(id)?.region ?? set.cityById?.get(id)?.region;
const inMixScope = (id) => mixScope.has(id);
const kmOff = (a, b2) => `${num(Math.round(d3.geoDistance(a, b2) * 6371))} km`;

// The page drawn for the quiz: the round look (app.css: capitals hide the
// countries' own dots, cities turn the land's clicks off), its dots, the
// panels it has (layout.js).
function applyLayer() {
  if (!quizOf(state.layer).has(set) || !STATS_LAYERS.includes(state.layer)) state.layer = 'location';
  setRoundLook({ layer: state.layer });
  indexTargets();
  const pts = pointsOf();
  map.setPoints(pts);
  map.setPointHitRadius(isCap() ? 6 : isCity() ? 12 : null);
  map.setPointSpread(isCity() ? 5 : null);   // cities' dots are drawn bigger here (stats.css)
  panels.setPoints(pts);
  setMapView();
}

// ----- small helpers (el, pct, secs, num: ui.js) -----

const nameOf = (id) => targetById.get(id)?.name ?? set.byId.get(id)?.name ?? id;  // a target
const labelOf = (id) => { const t = targetById.get(id); return t?.aside ? `${t.name}, ${t.aside}` : nameOf(id); };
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
  return s ? s.name : set.regionNames[region] ?? region;
}
const scopeName = (id) => set.scopes.find((s) => s.id === id)?.name ?? id;
const modeName = (m) => MODES.find(([id]) => id === m)?.[1] ?? m;

// ----- the tip that follows the mouse -----

const tip = $('#tip');
function showTip(e, ...lines) {
  tip.replaceChildren(...lines.map((l) => el('div', {}, l)));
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
  return { layer: state.layer, qtype: isCap() ? null : state.qtypes, scope: state.scope, since, until,
           modes: state.modes.length === MODES.length ? null : state.modes };
}

function seg(container, items, isOn, onPick) {
  container.replaceChildren(...items.map(([id, label]) => el('button', {
    'aria-pressed': String(isOn(id)), onclick: () => onPick(id),
  }, label)));
}

// The page's own switches: By value / By rank over the map, Asks | Minutes.
// What, the view, the region and the filters are the column's dropdowns
// (stats-layout.js), which call the setters on window.geoStats.
function buildFilters() {
  const view = VIEWS.find((v) => v.id === state.view);
  $('#view-rank').hidden = !view?.rankable;
  seg($('#view-rank'), [['value', 'By value'], ['rank', 'By rank']], (id) => (id === 'rank') === Boolean(state.rank[view.id]), (id) => {
    state.rank = { ...state.rank, [view.id]: id === 'rank' }; saveState(); buildFilters(); renderMap();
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
  panels.show(scope.id, true, state.layer);  // island panels and insets (none for cities)
}

// The view's colours on every place, in one batch (map.batch).
// What gets a colour: each target where it shows (a country, a capital's
// dot, a city's dot); for capitals each country too, its capitals pooled.
// One scale over all of them.
function paintMap(view) {
  map.clearMarks();
  map.clearStyles();
  const fills = [...placeStats.values()].map((p) => ({ p, id: isCap() ? PT + p.id : p.id, mix: mixIdOf(p.id) }));
  for (const p of countryStats.values()) fills.push({ p, id: p.id, mix: p.id });
  const values = fills.map((f) => view.value(f.p)).filter((v) => v !== null && v !== undefined);
  const byRank = view.rank || (view.rankable && state.rank[view.id]) || (view.rankFrom && state.rank[view.rankFrom]);
  const ranks = S.denseRank(values), range = S.stretch(values);
  const at = byRank ? (v) => ranks.get(v) : range.at;
  const strength = view.strength && S.stretch(fills.map((f) => view.strength(f.mix)));
  for (const { p, id, mix } of fills) {
    const v = view.value(p);
    if (v === null || v === undefined) { map.mark(id, 'nodata'); continue; }
    let a = at(v);
    if (view.invert) a = 1 - a;  // lower is better (speed): best is green
    map.mark(id, 'v');
    if (view.scale === 'recall' || view.scale === 'mix') {  // red→yellow, then yellow→green
      map.mark(id, a >= 0.5 ? 'half-hi' : 'half-lo');
      a = a >= 0.5 ? (a - 0.5) * 2 : a * 2;
    }
    map.setStyle(id, '--a', a.toFixed(3));
    if (strength) map.setStyle(id, '--s', (0.25 + 0.75 * (strength.hi > 0 ? view.strength(mix) / strength.hi : 0)).toFixed(3));
  }
  if (selected) {
    for (const id of mapIdsOf(selected)) map.mark(id, 'selected');
    const p = placeStats.get(selected);
    const partners = [...(p?.clickedInstead ?? []).map(({ id }) => [id]), ...(p?.clickedFor ?? []).map(({ id }) => mapIdsOf(id))].slice(0, 6);
    for (const ids of partners) for (const id of ids) map.mark(id, 'partner');
  }
  if (pair) for (const id of pair.ids ?? [pair.a, pair.b]) map.mark(id, 'selected');
}

function renderMap() {
  const view = VIEWS.find((v) => v.id === state.view) ?? VIEWS[0];
  $('#mapwrap').dataset.scale = view.scale;
  $('#view-note').textContent = view.note();
  map.batch(() => paintMap(view));
  const legend = $('#legend');
  // The key: words at the ends only (Tyler). Mix-ups show the Recall bar.
  legend.replaceChildren(el('span', { class: 'key' }, view.ends[0],
    el('span', { class: 'ramp ' + (view.scale === 'mix' ? 'recall' : view.scale) }), view.ends[1]));
  drawMixLines();
  for (const f of listeners) f();
}

function drawMixLines() {
  const svg = d3.select('#mix-lines');
  svg.selectAll('*').remove();
  const view = VIEWS.find((v) => v.id === state.view);
  if (!view?.lines) return;
  // On a region's map, only pairs inside the region (the list below has all).
  const regional = set.scopes.find((s) => s.id === state.scope)?.regions;
  const top = mixPairs.filter((p) => !regional || (inMixScope(p.a) && inMixScope(p.b))).slice(0, 60);
  const max = d3.max(top, (p) => p.n) || 1, min = d3.min(top, (p) => p.n) || 1;
  // Straight lines (Tyler). A pair whose short way round the globe crosses
  // the map's edge gets two pieces: out of one edge, back in at the other.
  const center = map.center;
  const rel = (lon) => ((((lon - center) % 360) + 540) % 360) - 180;  // -180..180 from the middle
  const pieces = (A, B) => {  // two [lon, lat]
    const [la, pa] = [rel(A[0]), A[1]], [lb, pb] = [rel(B[0]), B[1]];
    const a = map.project(A), b2 = map.project(B);
    if (!a || !b2) return [];
    if (Math.abs(la - lb) <= 180) return [[a, b2]];
    const sideA = la > 0 ? 1 : -1;  // A leaves through this edge, B comes in at the other
    const t = (180 - Math.abs(la)) / (360 - Math.abs(la - lb));
    const lat = pa + t * (pb - pa);
    const edgeA = map.project([center + sideA * 179.9, lat]), edgeB = map.project([center - sideA * 179.9, lat]);
    return edgeA && edgeB ? [[a, edgeA], [edgeB, b2]] : [];
  };
  const g = svg.append('g');
  for (const p of top) {
    const A = anchorOf(p.a), B = anchorOf(p.b);
    const d = A && B && pieces(A, B).map(([u, v]) => `M${u[0]},${u[1]}L${v[0]},${v[1]}`).join('');
    if (!d) continue;
    const on = pair && (pair.ids ? pair.ids.includes(p.a) && pair.ids.includes(p.b) : pair.a === p.a && pair.b === p.b);
    g.append('path')
      .attr('d', d)
      .attr('class', on ? 'on' : null)
      .attr('stroke-width', 1.6 + 4.6 * (max > min ? (p.n - min) / (max - min) : 1))
      .on('mousemove', (e) => showTip(e, el('span', {}, b(p.n + ' '), `${otherName(p.a)} ↔ ${otherName(p.b)}`),
        muted(`asked ${otherName(p.a)}, ${words().did} ${otherName(p.b)}: ${p.ab} · the other way: ${p.ba}`)))
      .on('mouseleave', hideTip)
      .on('click', () => pickPair(p));
  }
}

function statLines(p) {
  if (!p) return [muted('outside this region')];
  if (!p.asked) return [muted('not asked yet')];
  return [muted(`Asked ${p.asked}`), muted(`Recall ${pct(p.rate)} (${p.first} of ${p.asked})`),
          muted(`Median ${secs(p.medianMs)} to the ${words().right}`)];
}

// The tip for a map id: a place, a capital's dot or country, a city.
function placeLine(id) {
  if (isCap() && !id.startsWith(PT)) {  // a country: its capital, or its several
    const place = set.byId.get(id);
    if (!place) return null;
    const caps = [...targetById.values()].filter((t) => t.answer === id);
    if (!caps.length) return [b(place.name), muted('no capital asked')];
    if (caps.length === 1) return [b(labelOf(caps[0].id)), ...statLines(placeStats.get(caps[0].id))];
    const pooled = countryStats.get(id);
    return [b(place.name), muted(pooled?.asked ? `${caps.length} capitals: Recall ${pct(pooled.rate)} (${pooled.first} of ${pooled.asked})` : `${caps.length} capitals, not asked yet`),
      ...caps.map((t) => { const p = placeStats.get(t.id); return muted(`${t.name}: ${p?.asked ? `${pct(p.rate)} (${p.first} of ${p.asked})` : p ? 'not asked' : 'outside this region'}`); })];
  }
  if (isCap() || isCity()) {
    const tid = targetAt(id);
    return tid ? [b(labelOf(tid)), ...statLines(placeStats.get(tid))] : null;
  }
  const p = placeStats.get(id);
  const place = set.byId.get(id);
  if (!place) return null;
  if (!place.askable) return [b(place.name), muted('not asked (a territory)')];
  return [b(place.name), ...statLines(p)];
}

function onMapMove(e) {
  if (e.target.closest('#mix-lines path')) return;
  const hit = e.target.closest('[data-id]');
  const lines = hit && placeLine(hit.getAttribute('data-id'));
  if (lines) showTip(e, ...lines); else hideTip();
}

// A target (or a map id standing for one), or null.
function pick(id) {
  selected = targetAt(id);
  pair = null;
  renderMap();
  renderDetail();
  renderPlaces();
  renderMixups();
}

function pickPair(p) {
  pair = pair && !pair.ids && pair.a === p.a && pair.b === p.b ? null : { a: p.a, b: p.b };
  selected = null;
  if (pair && state.view !== 'mixups') { state.view = 'mixups'; buildFilters(); }
  renderMap();
  renderDetail();
  renderMixups();
}

// A group of places mixed up with each other (the layout sketch): all of
// them lit, and every line between them. Picking the same group again clears it.
function pickGroup(ids) {
  const same = pair?.ids && pair.ids.length === ids.length && ids.every((id) => pair.ids.includes(id));
  pair = same ? null : { a: ids[0], b: ids[1], ids: [...ids] };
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
  const place = targetById.get(selected) ?? { name: nameOf(selected), region: regionOfId(selected) };
  const hist = S.placeHistory(cur.asks, selected);
  const list = (items, name) => items.length
    ? items.slice(0, 6).map(({ id, n }) => `${name(id)} ×${n}`).join(', ') : 'none';
  box.replaceChildren(
    el('button', { class: 'close', title: 'Close', onclick: () => pick(null) }, '×'),
    el('h2', {}, place.name),
    el('div', { class: 'muted' }, [place.aside, regionName(place.region)].filter(Boolean).join(' · ')),
    p && p.asked ? el('p', {}, `Asked ${p.asked} · Recall ${pct(p.rate)} (${p.first}) · median ${secs(p.medianMs)} to the ${words().right}`)
      : el('p', { class: 'muted' }, 'Not asked in this selection.'),
    p && p.asked ? el('p', {}, 'Last five: ', dots5(p.last5), '  ', muted('last asked ' + dayLabel(p.lastDay))) : null,
    el('h3', {}, `${words().Did} instead`), el('p', {}, list(p?.clickedInstead ?? [], (id) => otherName(id, { long: true }))),
    el('h3', {}, `${words().Did} when another was asked`), el('p', {}, list(p?.clickedFor ?? [], nameOf)),
    el('h3', {}, 'Every ask'),
    el('ul', {}, hist.slice(0, 200).map((a) => el('li', {},
      el('span', { class: 'when' }, `${dayLabel(a.day)} ${clock(a.time, a.tz)}`),
      el('span', {}, dots5([a.outcome]), ' ', resultText(a),
        a.wrong.length ? muted(' · ' + wrongWords(a).join(', ')) : null,
        a.clicks.some((c) => c.typo) ? muted(' · typo forgiven') : null,
        offWords(a),
        muted(` · ${!isCap() && state.qtypes.length > 1 ? (a.qtype === 'name' ? 'Type, ' : 'Click, ') : ''}${modeName(a.mode)}${isWhole(set.scopes.find((s) => s.id === a.scope)) ? ', ' + scopeName(a.scope) : ''}`))))),
  );
  box.hidden = false;
}

// What was clicked or typed instead, in order: a place's name (capitals:
// "Kampala (Uganda)"); typed text that named no place, in quotes; how far a
// click on the spot landed (Cities Click Hard); "?" for "I don't know".
function wrongWords(a) {
  const to = targetById.get(a.target)?.at;
  return a.clicks.filter((c) => !c.correct).map((c) => (c.clicked ? otherName(c.clicked, { long: true })
    : c.typed ? `“${c.typed}”` : c.at && to ? `${kmOff(c.at, to)} off` : '?'));
}
// Distances: a right click on the spot (Cities Click Hard), and placing a
// capital (Hard): how far, or not placed.
function offWords(a) {
  const to = targetById.get(a.target)?.at;
  const right = a.clicks.find((c) => c.correct && c.at);
  const parts = [];
  if (right && to) parts.push(`${kmOff(right.at, to)} off`);
  if (a.placed === false) parts.push(a.placeAt && to ? `placed ${kmOff(a.placeAt, to)} off` : 'not placed');
  return parts.length ? muted(' · ' + parts.join(', ')) : null;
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
    tile('Today', `${num(s.today.asks)} asks`, s.today.asks ? `Recall ${pct(s.today.rate)} · ${mins(s.today.ms)} · ${s.today.rounds} round${s.today.rounds === 1 ? '' : 's'}` : 'not played yet'),
    tile('Streak', `${s.streak.current} day${s.streak.current === 1 ? '' : 's'}`, `longest ${s.streak.longest}`),
    tile('Days played', num(s.daysPlayed), s.firstDay ? `since ${dayLabel(s.firstDay)}` : ''),
    tile('Asks', num(s.total.asks), `${Math.round(s.dailyAverage)} a day on days played`),
    tile('Recall', pct(s.total.rate), `${num(s.total.first)} of ${num(s.total.asks)}`),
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
const OUTCOME_WORDS = { first: 'First try', later: '2nd or 3rd try', failed: 'Missed' };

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
    svg.append('rect')
      .attr('class', `cal-day${d.asks ? ' v' : ''}${n > tNum ? ' future' : ''}${state.day === d.day ? ' picked' : ''}`)
      .style('--a', d.asks ? (0.15 + 0.85 * (d.asks / max)).toFixed(3) : null)
      .attr('x', left + w * (cell + gap)).attr('y', top + row * (cell + gap)).attr('width', cell).attr('height', cell).attr('rx', 2)
      .on('mousemove', (e) => showTip(e, b(dayLabel(d.day, { weekday: true })),
        d.asks ? `${num(d.asks)} asks · Recall ${pct(d.rate)}` : 'not played',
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
  // Long spans: a column a week (over 3 months) or a month (over 2 years).
  const per = items.length > 730 ? 'month' : items.length > 92 ? 'week' : 'day';
  $('h2', box).textContent = 'Asks per ' + per;
  if (per !== 'day') {
    const groups = new Map();
    for (const d of items) {
      const n = dayNumber(d.day);
      const k = per === 'week' ? dayFromNumber(n - ((n + 3) % 7)) : d.day.slice(0, 7) + '-01';
      const label = per === 'week' ? dayLabel(k)
        : new Date(k + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });
      if (!groups.has(k)) groups.set(k, { day: k, label, per, asks: 0, first: 0, later: 0, failed: 0, ms: 0, rounds: 0 });
      const w = groups.get(k);
      for (const f of ['asks', 'first', 'later', 'failed', 'ms', 'rounds']) w[f] += d[f];
    }
    items = [...groups.values()].map((w) => ({ ...w, rate: w.asks ? w.first / w.asks : null }));
  }
  const when = (d) => (d.per === 'week' ? 'Week of ' + dayLabel(d.day) : d.per === 'month' ? d.label : dayLabel(d.day, { weekday: true }));
  if (state.unit === 'minutes') {
    legendRow($('.legend-row', box), []);
    columns(plot, items, { value: (d) => d.ms / 60000, tipOf: (d) => [b(when(d)), `${mins(d.ms)} · ${d.rounds} rounds`] });
  } else {
    legendRow($('.legend-row', box), OUTCOME_KEYS.map(([k, c]) => [OUTCOME_WORDS[k], c]));
    columns(plot, items, { keys: OUTCOME_KEYS, tipOf: (d) => [b(when(d)), `${num(d.asks)} asks · Recall ${pct(d.rate)}`,
      muted(`first ${d.first} · later ${d.later} · failed ${d.failed}`)] });
  }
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
      el('div', { class: 'head' }, el('span', {}, b(modeName(r.mode))), el('span', { class: 'muted' }, `${num(r.asks)} asks · Recall ${pct(r.rate)}`)),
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
  const places = targetsIn(state.scope);
  const rows = S.byRegion(cur.asks, places, placeStats);
  if (!cur.asks.length) return emptyNote(plot);
  plot.replaceChildren(el('table', { class: 'data' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Region'), el('th', { class: 'num' }, 'Asks'), el('th', { class: 'num' }, `Asks per ${unitWord().one}`),
      el('th', {}, 'Recall'), el('th', { class: 'num' }, 'Median time'))),
    el('tbody', {}, rows.map((r) => el('tr', {},
      el('td', {}, regionName(r.region)),
      el('td', { class: 'num' }, num(r.asks)),
      el('td', { class: 'num' }, r.perPlace.toFixed(1)),
      el('td', {}, el('span', { class: 'ratebar' }, el('i', { style: `width: ${Math.round((r.rate ?? 0) * 100)}%` })), pct(r.rate)),
      el('td', { class: 'num' }, secs(r.medianMs)))))),
    el('p', { class: 'note muted' }, `Median time: until the ${words().right}, ${words().wrongs} before it included.`));
}

function renderHours() {
  const plot = $('#c-hours .plot');
  if (!cur.asks.length) return emptyNote(plot);
  const items = S.byHour(cur.asks).map((h) => ({ ...h, label: String(h.hour) }));
  columns(plot, items, { value: (d) => d.asks, every: 3, height: 150,
    tipOf: (d) => [b(`${String(d.hour).padStart(2, '0')}:00–${String(d.hour).padStart(2, '0')}:59`), `${num(d.asks)} asks`, d.asks ? muted(`Recall ${pct(d.rate)}`) : ''] });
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
  { key: 'name', label: 'Place', get: (p) => labelOf(p.id), cmp: (a, b) => a.name.localeCompare(b.name) },
  { key: 'region', label: 'Region', get: (p) => regionName(p.region), cmp: (a, b) => a.region.localeCompare(b.region) },
  { key: 'asked', label: 'Asked', num: true, get: (p) => p.asked, cmp: (a, b) => b.asked - a.asked },
  { key: 'rate', label: 'Recall', get: (p) => p.rate, cmp: (a, b) => (a.rate ?? 2) - (b.rate ?? 2) },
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
      el('thead', {}, el('tr', {}, PLACE_COLS.map((c) => head(c.key === 'name' ? { ...c, label: capitalise(unitWord().one) } : c)))),
      el('tbody', {}, shownRows.map((p) => el('tr', {
        class: 'pick' + (p.id === selected ? ' on' : ''), tabindex: '0',
        onclick: () => { pick(p.id); $('#map-section').scrollIntoView({ behavior: 'smooth' }); },
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(p.id); } },
      },
        el('td', {}, labelOf(p.id)), el('td', {}, regionName(p.region)), el('td', { class: 'num' }, p.asked || '–'),
        el('td', {}, p.asked ? [el('span', { class: 'ratebar' }, el('i', { style: `width: ${Math.round(p.rate * 100)}%` })), pct(p.rate)] : '–'),
        el('td', {}, dots5(p.last5)), el('td', { class: 'num' }, secs(p.medianMs)),
        el('td', {}, p.lastDay ? dayLabel(p.lastDay) : 'never'))))),
    rows.length > shown.places ? el('button', { class: 'more', onclick: () => { shown.places = rows.length; renderPlaces(); } }, `Show all ${rows.length}`) : null,
  );
}

// Mix-ups: each place with what it's mixed up with (either way round), most
// first. (The grid of the most mixed-up places went, Tyler, 2026-11-27.)
function renderMixups() {
  const plot = $('#c-mixups .plot');
  if (!mixPairs.length) return emptyNote(plot, `No mix-ups seen ${MIX_MIN} or more times in this selection.`);
  const partners = new Map();
  for (const p of mixPairs) {
    for (const [x, y] of [[p.a, p.b], [p.b, p.a]]) {
      if (!inMixScope(x)) continue;  // only places in this region
      if (!partners.has(x)) partners.set(x, []);
      partners.get(x).push({ id: y, n: p.n });
    }
  }
  const rows = [...partners].map(([id, list]) => ({ id, list, n: d3.sum(list, (x) => x.n) })).sort((x, y) => y.n - x.n);
  plot.replaceChildren(
    el('p', { class: 'note muted' }, `By ${mixUnit().one}: how often it was mixed up, and with what (asked one, ${words().did} the other, either way round; ${MIX_MIN} times or more).`),
    el('ul', { class: 'by-country' }, rows.map((r) => el('li', {}, b(otherName(r.id)), ` ${r.n}: `,
      muted(r.list.map((x) => `${otherName(x.id)} ${x.n}`).join(', '))))));
}

// Rolling Recall (Tyler, 2026-11-19) and rolling median time (2026-11-27):
// the value over the last N asks (Recall) or right answers (time), ask by
// ask, for everything in the selection (ink, always) and for parts of it
// (faint; steps, since a part's value holds until its next ask): each region
// where the scope has several, else the 4 best and 4 worst places, the
// places never missed together, and the rest together (both "..."). Which one: the view (Speed draws time, the others
// Recall). Hover a name to light its line; click a line or its name to focus
// it: it turns blue and the readout follows it. Click it again, or All, to
// go back to All.
let rollFocus = 'all';
let rollKind = null;
// Windows: 200 for the whole selection, 40 for a region or a place; each
// grows from the 5th ask to its size, then rolls (stats.js rolling).
const ROLL_ALL = 200, ROLL_PART = 40;
function renderRolling() {
  const box = $('#c-rolling'), plot = $('.plot', box), note = $('.note', box);
  const kind = state.view === 'speed' ? 'speed' : 'rate';
  if (kind !== rollKind) { rollKind = kind; rollFocus = 'all'; }
  $('h2', box).textContent = kind === 'speed' ? 'Rolling median time' : 'Rolling Recall';
  const asks = cur.asks;
  if (asks.length < 2) { note.textContent = ''; return emptyNote(plot); }
  const pos = new Map(asks.map((a, k) => [a, k]));
  const n = asks.length;
  // How many a window holds: asks (Recall) or right answers (time).
  const count = (list) => (kind === 'speed' ? list.filter((a) => S.correctMs(a) !== null).length : list.length);
  const roll = (list, w) => (kind === 'speed' ? S.rollingMedian(list, w) : S.rolling(list, w));
  const unit = kind === 'speed' ? 'right answers' : 'asks';
  const wAll = ROLL_ALL;
  const regional = set.scopes.find((sc) => sc.id === state.scope)?.regions;
  const series = [{ key: 'all', name: regional ? scopeName(state.scope) : 'All', w: wAll,
    pts: roll(asks, wAll).map((p) => ({ i: p.k, v: p.v, c: p.c, day: asks[p.k].day })) }];
  if (!series[0].pts.length) { note.textContent = ''; return emptyNote(plot); }
  // A faint line for part of the asks (from ROLL_FROM of them, when the line
  // starts; 10 until 2026-11-27, which left Hard with none), on the same
  // ask-by-ask axis; it holds its value until the end.
  const partLine = (key, name, list, label = null) => {
    if (count(list) < S.ROLL_FROM) return;
    const w = ROLL_PART;
    const pts = roll(list, w).map((p) => ({ i: pos.get(list[p.k]), v: p.v, c: p.c, day: list[p.k].day }));
    const last = pts[pts.length - 1];
    if (last.i < n - 1) pts.push({ ...last, i: n - 1, held: true });  // holds until the end
    series.push({ key, name, label, w, pts });
  };
  const regions = [...new Set(targetsIn(state.scope).map((p) => p.region))];
  let parts = 'region';
  if (regions.length > 1) {
    for (const r of regions) partLine(r, regionName(r), asks.filter((a) => regionOfId(a.target) === r));
  } else {
    // One region (Tyler, 2026-11-27): its 4 best and 4 worst places (by
    // Recall, or by median time; asked 5 times or more), and one line for
    // all the rest together, named "..." at the right.
    // Recall: the places never missed here (100%, asked 5 times or more)
    // are one line of their own, also "..." (Tyler, 2026-11-27); the best 4
    // are the best of the others.
    parts = unitWord().one;
    const many = (k) => `${k} ${k === 1 ? unitWord().one : unitWord().many}`;
    let ranked, perfect = [];
    if (kind === 'speed') {
      ranked = [...placeStats.values()].filter((p) => p.medianMs !== null && count(asks.filter((a) => a.target === p.id)) >= S.ROLL_FROM)
        .sort((a, b2) => a.medianMs - b2.medianMs || b2.asked - a.asked);
    } else {
      const asked = [...placeStats.values()].filter((p) => p.asked >= S.ROLL_FROM);
      perfect = asked.filter((p) => p.rate === 1);
      ranked = asked.filter((p) => p.rate < 1).sort((a, b2) => b2.rate - a.rate || b2.asked - a.asked);
    }
    const picked = ranked.length > 8 ? [...ranked.slice(0, 4), ...ranked.slice(-4)] : ranked;
    const ids = new Set([...picked, ...perfect].map((p) => p.id));
    if (perfect.length) {
      const pids = new Set(perfect.map((p) => p.id));
      partLine('perfect', `${many(perfect.length)} at 100%`, asks.filter((a) => pids.has(a.target)), '...');
    }
    for (const p of picked) partLine(p.id, p.name, asks.filter((a) => a.target === p.id));
    const rest = asks.filter((a) => !ids.has(a.target));
    if (picked.length || perfect.length) {
      const k = new Set(rest.map((a) => a.target)).size;
      partLine('rest', `${k} other ${k === 1 ? unitWord().one : unitWord().many}`, rest, '...');
    }
  }
  if (!series.some((s) => s.key === rollFocus)) rollFocus = 'all';
  const wPart = d3.max(series.slice(1), (s) => s.w);
  note.textContent = `${kind === 'speed' ? 'Median time to the ' + words().right : 'Recall'} over your last ${wAll} ${unit}, ask by ask`
    + (wPart ? `; each ${parts} over its last ${wPart}` : '')
    + `. A line starts at the ${S.ROLL_FROM}th, over all of them so far, until it has enough`
    + (series.some((s) => s.key === 'perfect') ? `; the top "..." is every ${unitWord().one} never missed here` : '')
    + (series.some((s) => s.key === 'rest') ? `; ${series.some((s) => s.key === 'perfect') ? 'the other "..."' : '"..."'} is every other ${unitWord().one} together` : '')
    + '. Hover a name to see its line; click a line or a name to follow it.';

  plot.replaceChildren();
  // Taller than the other charts (Tyler, 2026-11-27). Recall's scale starts
  // a little under the lowest value shown, at a tenth; time's starts at 0 and
  // stops a little over the highest, at a whole second (or 5 s).
  const W = Math.max(plot.clientWidth, 300), H = 420, m = { t: 10, r: 130, b: 24, l: 44 };
  const values = series.flatMap((s) => s.pts.map((p) => p.v));
  let domain, ticks, fmt;
  if (kind === 'speed') {
    const top = Math.max(...values) * 1.1 + 250;
    const step = top > 20000 ? 5000 : 1000;
    domain = [0, Math.ceil(top / step) * step];
    ticks = Math.min(12, domain[1] / step);
    fmt = (v) => `${Math.round(v / 100) / 10} s`;
  } else {
    domain = [Math.max(0, Math.floor((Math.min(...values) - 0.05) * 10) / 10), 1];
    ticks = Math.min(10, Math.round((1 - domain[0]) * 10)) || 1;
    fmt = d3.format('.0%');
  }
  const show = kind === 'speed' ? secs : pct;
  const svg = d3.select(plot).append('svg').attr('width', W).attr('height', H);
  const x = d3.scaleLinear().domain([0, Math.max(1, n - 1)]).range([m.l + 6, W - m.r]);
  const y = d3.scaleLinear().domain(domain).range([H - m.b, m.t]);
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(ticks).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(ticks).tickFormat(fmt).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  // A mark where each day starts; dates where there's room.
  let prevDay = null, lastLabel = -99;
  asks.forEach((a, k) => {
    if (a.day === prevDay) return;
    prevDay = a.day;
    const px = x(k);
    svg.append('line').attr('class', 'axis-tick').attr('x1', px).attr('x2', px).attr('y1', H - m.b).attr('y2', H - m.b + 4).style('stroke', 'var(--chart-axis)');
    if (px - lastLabel > 56) { svg.append('text').attr('class', 'cal-label').attr('x', px).attr('y', H - 6).attr('text-anchor', 'middle').text(dayLabel(a.day)); lastLabel = px; }
  });

  const stepLine = d3.line().curve(d3.curveStepAfter).x((p) => x(p.i)).y((p) => y(p.v));
  // The main line joins its points (Tyler, 2026-11-27: steps were tried and
  // dropped; joined reads better with lots of data); the faint lines step.
  const allLine = d3.line().x((p) => x(p.i)).y((p) => y(p.v));
  const paths = new Map();
  for (const s of series.slice(1)) {
    paths.set(s.key, svg.append('path').attr('class', 'roll-line' + (s.key === rollFocus ? ' on' : '')).attr('d', stepLine(s.pts)));
  }
  paths.set('all', svg.append('path').attr('class', 'rate-line').attr('d', allLine(series[0].pts)));
  const restack = () => { paths.get('all').raise(); if (rollFocus !== 'all') paths.get(rollFocus)?.raise(); };
  restack();

  // Value of a series at ask k: its latest point at or before k.
  const at = (s, k) => {
    const j = d3.bisector((p) => p.i).right(s.pts, k) - 1;
    return j >= 0 ? s.pts[j] : null;
  };
  const focus = (key) => { rollFocus = key === rollFocus ? 'all' : key; renderRolling(); };
  const marker = svg.append('circle').attr('class', 'roll-marker' + (rollFocus === 'all' ? '' : ' on')).attr('r', 4.5).style('display', 'none');
  const kAt = (mx) => Math.max(0, Math.min(n - 1, Math.round(x.invert(mx))));
  svg.append('rect').attr('class', 'roll-hit').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b)
    .on('mousemove', (e) => {
      const [mx] = d3.pointer(e);
      const s = series.find((q) => q.key === rollFocus);
      const p = at(s, kAt(mx));
      if (!p) { marker.style('display', 'none'); hideTip(); return; }
      marker.style('display', null).attr('cx', x(kAt(mx))).attr('cy', y(p.v));
      showTip(e, b(show(p.v)), s.name, muted(`last ${p.c} ${unit}${s.key === 'all' && !regional ? '' : ' in ' + s.name} · ${dayLabel(asks[kAt(mx)].day)}`));
    })
    .on('mouseleave', () => { marker.style('display', 'none'); hideTip(); })
    .on('click', (e) => {  // the line nearest the pointer, if close
      const [mx, my] = d3.pointer(e);
      const k = kAt(mx);
      let best = null, bestD = 10;
      for (const s of series) {
        const p = at(s, k);
        if (p && Math.abs(y(p.v) - my) < bestD) { best = s; bestD = Math.abs(y(p.v) - my); }
      }
      if (best) focus(best.key);
    });

  // Names at the right, spread apart, each with a thin leader to its line's
  // end. Hovering a name lights its line (and its leader) and brings it to the front.
  const labels = series.map((s) => {
    const last = s.pts[s.pts.length - 1];
    return { s, y: y(last.v), x: x(last.i) };
  }).sort((p, q) => p.y - q.y);
  labels.forEach((l, i) => { l.ly = i ? Math.max(l.y, labels[i - 1].ly + 13) : Math.max(l.y, m.t + 4); });
  const over = labels.length ? labels[labels.length - 1].ly - (H - m.b) : 0;
  if (over > 0) labels.forEach((l) => { l.ly -= over; });
  const lx = W - m.r + 14;
  for (const l of labels) {
    const leader = svg.append('path').attr('class', 'roll-leader').attr('d', `M${l.x + 4},${l.y}L${lx - 8},${l.y}L${lx - 2},${l.ly}`);
    const light = (on) => {
      paths.get(l.s.key)?.classed('hover', on);
      leader.classed('hover', on);
      if (on) paths.get(l.s.key)?.raise(); else restack();
    };
    svg.append('text')
      .attr('class', 'roll-label' + (l.s.key === 'all' ? ' all' : '') + (l.s.key === rollFocus && l.s.key !== 'all' ? ' on' : ''))
      .attr('x', lx).attr('y', l.ly + 4).text(l.s.label ?? l.s.name)
      .on('mouseenter', (e) => { light(true); if (l.s.label) showTip(e, l.s.name); })
      .on('mouseleave', () => { light(false); hideTip(); })
      .on('click', () => focus(l.s.key));
  }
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
      el('th', { class: 'num' }, 'Asked'), el('th', {}, 'Recall'), el('th', { class: 'num' }, 'Time'))),
    el('tbody', {}, rows.map((r) => el('tr', {},
      el('td', {}, `${dayLabel(r.day)} ${clock(r.time, cur.rounds.find((x) => x.key === r.key)?.asks[0]?.tz ?? null)}`),
      el('td', {}, scopeName(r.scope), r.replay ? muted(' · replay') : null, r.part ? muted(' · part') : null),
      el('td', {}, modeName(r.mode)),
      el('td', { class: 'num' }, r.size && r.size !== r.asked ? `${r.asked} of ${r.size}` : r.asked),
      el('td', {}, `${pct(r.rate)}`, r.finished ? null : muted(' · stopped early')),
      el('td', { class: 'num' }, mins(r.playMs)))))));
  if (list.length > shown.rounds) plot.append(el('button', { class: 'more', onclick: () => { shown.rounds += 30; renderRounds(); } }, 'Show more'));
  if (list.some((r) => r.part)) {
    plot.append(el('p', { class: 'note muted' }, 'part: a round that also asked places outside this selection; only the places in it are counted, and its time is the time spent on them.'));
  }
}

function renderCharts() {
  renderCalendar();
  renderDays();
  renderModes();
  renderRegions();
  renderHours();
  renderSpeed();
  renderPlaces();
  renderMixups();
  renderRounds();
  renderRolling();
}

// ----- everything -----

function update() {
  saveState();
  today = localParts(Date.now()).day;
  buildFilters();
  cur = S.applyFilter(history, set, filterArgs());
  const targets = targetsIn(state.scope);
  placeStats = S.byPlace(cur.asks, targets, { answerOf: answerOfT });
  // Capitals: each country, its capitals pooled; mix-ups between countries.
  mixAsks = isCap() ? cur.asks.map((a) => ({ ...a, target: answerOfT(a.target) })) : cur.asks;
  countryStats = isCap()
    ? S.byPlace(mixAsks, [...new Set(targets.map((t) => t.answer))].map((id) => set.byId.get(id)).filter(Boolean))
    : new Map();
  mixScope = new Set(targets.map((t) => mixIdOf(t.id)));
  mixPairs = S.mixUps(mixAsks, { min: MIX_MIN }).bothWays;
  mixCount = new Map();
  for (const p of mixPairs) for (const id of [p.a, p.b]) mixCount.set(id, (mixCount.get(id) ?? 0) + p.n);
  if (selected && !placeStats.has(selected)) selected = null;
  renderMap();
  renderDetail();
  renderSummary();
  renderCharts();
}

async function boot() {
  // (In the playground's frame, the menu replaces the playground.)
  $('#back').onclick = () => { (FAKE && window.top !== window ? window.top : window).location.href = new URL('index.html', location.href).href; };
  for (const btn of document.querySelectorAll('#days-unit button')) {
    btn.onclick = () => { state.unit = btn.dataset.unit; saveState(); buildFilters(); renderDays(); };
  }
  try {
    set = await loadSet(SET_NAME);
  } catch (err) {
    $('main').replaceChildren(el('p', { class: 'error' }, err.message));
    return null;
  }
  if (!set.scopes.some((s) => s.id === state.scope)) state.scope = set.scopes[0].id;
  // World's regions, for the region list (fetched when this is another set).
  if (set.id === 'world') worldScopes = set.scopes;
  else {
    try { worldScopes = (await (await fetch(`data/sets/${SETS[0].id}/places.json`)).json()).scopes; } catch { /* the list does without */ }
  }
  map = createMap($('#map'), { places: set.places, shapes: mainShapes(set), lakes: set.lakes });
  document.body.toggleAttribute('data-insets', drawnElsewhere(set).length > 0);  // the key moves out of their corner
  map.onClick((id) => pick(id));  // a place, a dot (capitals, cities), or the sea
  map.onZoom(drawMixLines);
  panels = createPanels({ main: map, set, container: $('#panels'), areas: $('#panel-areas'), onClick: (id) => pick(id) });
  $('#mapwrap').addEventListener('mousemove', onMapMove);
  $('#mapwrap').addEventListener('mouseleave', hideTip);

  let lines = [];
  if (FAKE) {
    lines = fakeLog(set, fakeOptions());
    document.body.dataset.fake = '';
    document.body.append(el('div', { id: 'fake-badge', title: 'Made up by src/fake-log.js; your log is not read' }, 'Made-up data'));
  } else {
    try {
      lines = await createStore().loadEvents();
    } catch (err) {
      $('#loaded').textContent = "Couldn't read the log: " + err.message;
    }
  }
  rawLines = lines;
  const sizes = Object.fromEntries(set.scopes.map((s) => [s.id, placesInScope(set, s.id).length]));
  history = readLog(lines, { scopeSizes: sizes });
  const c = history.counts;
  if (lines.length) {
    $('#loaded').textContent = `${num(c.lines)} log lines` + (c.repeats ? ` · ${c.repeats} repeats left out` : '')
      + (c.undone ? ` · ${c.undone} undone` : '') + ` · read ${clock(Date.now(), null)}`;
  }
  // Which quizzes the other map sets have (the What list and the region
  // tree grey out where a quiz isn't), from their layer files.
  layersOf = { [set.id]: new Set(['location', ...Object.keys(set.layers)]) };
  await Promise.all(SETS.filter((s) => s.id !== set.id).map(async (s) => {
    const have = new Set(['location']);
    await Promise.all(LAYER_FILES.map(async (id) => {
      if (await fetchJson(`data/sets/${s.id}/layers/${id}.json`)) have.add(id);
    }));
    layersOf[s.id] = have;
  }));
  today = localParts(Date.now()).day;
  applyLayer();
  update();

  let lastW = innerWidth;
  new ResizeObserver(() => {
    if (Math.abs(innerWidth - lastW) < 8) return;
    lastW = innerWidth;
    clearTimeout(boot.t);
    boot.t = setTimeout(renderCharts, 150);
  }).observe(document.body);

  return window.geoStats = { set, map, get history() { return history; }, get cur() { return cur; }, get placeStats() { return placeStats; }, state,
    // For the layout sketches (sketch/stats-layout.js):
    get selected() { return selected; }, get pair() { return pair; }, get mixPairs() { return mixPairs; }, get today() { return today; },
    views: VIEWS, ranges: RANGES, modes: MODES, layers: STATS_LAYERS, words, defaults: DEFAULT_STATE,
    exportData, filterArgs, pick, pickPair, pickGroup, renderCharts, onChange: (fn) => listeners.push(fn),
    // The quiz shown, for the column (stats-layout.js): names, regions and
    // places of targets and of mix-ups' sides, which a quiz decides.
    nameOf, labelOf, otherName, regionOf: regionOfId, anchorOf, inMixScope, mixIdOf, unit: unitWord, mixUnit,
    target: (id) => targetById.get(id) ?? null, get mixAsks() { return mixAsks; },
    // Whether a map set has a quiz (a set's layer files).
    setHas: (setId, layer) => layersOf[setId]?.has(layer) ?? layer === 'location',
    setLayer: (id) => {
      if (!STATS_LAYERS.includes(id) || !quizOf(id).has(set) || id === state.layer) return;
      state.layer = id; selected = null; pair = null; rollFocus = 'all';
      applyLayer(); update();
    },
    // The column's dropdowns (stats-layout.js) set what's shown through these.
    setDay: (day) => { state.day = day; update(); },
    // Another map set's stats (the region list: United States under North
    // America, or back to World's regions): the page reloads with that set,
    // showing `scope` (and `layer`, if given) with everything else as it is here.
    worldScopes, openSet: (id, scope, layer = state.layer) => {
      const { day, ...keep } = state;
      try { localStorage.setItem(stateKey(id), JSON.stringify({ ...keep, scope, layer })); } catch { /* not remembered */ }
      const q = new URLSearchParams(location.search);   // the playground's ?fake… go along
      q.set('set', id);
      location.href = `stats.html?${q}`;
    },
    setScope: (id) => { state.scope = id; selected = null; pair = null; setMapView(); update(); },
    // Turns Click or Type on or off; at least one stays on.
    toggleQtype: (q) => {
      const on = state.qtypes.includes(q);
      if (!QTYPES.includes(q) || (on && state.qtypes.length === 1)) return;
      state.qtypes = QTYPES.filter((x) => (x === q ? !on : state.qtypes.includes(x)));
      selected = null; pair = null; update();
    },
    setView: (id) => { if (!VIEWS.some((v) => v.id === id)) return; state.view = id; saveState(); buildFilters(); renderMap(); },
    setRange: (id) => { state.range = id; state.day = null; update(); },
    // Turns a mode on or off; at least one stays on.
    toggleMode: (id) => {
      const on = state.modes.includes(id);
      if (on && state.modes.length === 1) return;
      state.modes = MODES.map(([m]) => m).filter((m) => (m === id ? !on : state.modes.includes(m)));
      update();
    } };
}

// Export (the bar's button): every answer ever saved, whatever the filters
// show. kind: 'csv' (one row per question) or 'log' (the game's own lines).
async function exportData(kind) {
  const name = `atlas-cognita-${today}`;
  if (kind === 'log') return saveFile(`${name}.jsonl`, toJsonLines(rawLines));
  const sets = new Map([[set.id, set]]);
  for (const id of new Set(history.asks.map((a) => a.set))) {
    if (!sets.has(id) && SETS.some((s) => s.id === id)) sets.set(id, await loadSet(id));
  }
  return saveFile(`${name}.csv`, toCsv(history.asks, sets));
}

// Settles once the page is drawn, with window.geoStats (null if the map set
// couldn't be loaded). stats-layout.js waits on it.
export const ready = boot();
