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
  { id: 'c', label: 'C · Map is the page', what: 'The map fills the window; the column drills down World › region › place. Everything else is behind Charts.' },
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
  document.body.style.setProperty('--sketch', $('#sketch-bar').offsetHeight + 'px');
}

// ----- the switch at the top -----

function sketchBar() {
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

// ----- C: the map is the page -----

let moreOpen = false;

function buildC() {
  // The bottom bar takes the view switch and the filters (the region filter
  // stays hidden in #top: the column's drill-down replaces it).
  const bar = el('footer', { id: 'c-bar' },
    sec('views'), sec('view-rank'),
    el('span', { class: 'sep' }),
    ...['f-range', 'f-modes'].map((id) => sec(id).closest('.filter')),
    sec('f-first'), sec('f-day-wrap'),
    el('span', { class: 'spacer' }),
    el('button', { id: 'c-charts', 'aria-pressed': 'false', onclick: () => setMore(!moreOpen) }, 'Charts and tables'),
    sec('back'),
  );
  const col = el('aside', { id: 'col' },
    el('div', { id: 'crumbs' }),
    el('div', { id: 'level' }),
    sec('detail'),
    el('p', { class: 'note muted', id: 'col-note' }),
  );
  const more = el('div', { id: 'c-more', hidden: true },
    el('div', { class: 'more-head' }, el('h2', {}, 'Charts and tables'),
      el('button', { onclick: () => setMore(false) }, 'Back to the map')),
    sec('summary'), sec('charts'));
  $('main').replaceChildren(el('div', { id: 'c-stage' }, col, sec('map-section'), more));
  document.body.append(bar);
  sec('detail').classList.remove('panel');
  // A place or pair picked in a table or the mix-up grid: back to the map to see it.
  more.addEventListener('click', (e) => {
    if (e.target.closest('tr.pick, ul.pairs li, .grid-cell')) setTimeout(() => { if (g?.selected || g?.pair) setMore(false); }, 0);
  });
}

function setMore(on) {
  moreOpen = on;
  sec('c-more').hidden = !on;
  sec('c-charts').setAttribute('aria-pressed', String(on));
  if (on) { sec('c-more').scrollTop = 0; g?.renderCharts(); }
}

function crumbButton(label, onclick) {
  return onclick ? el('button', { class: 'crumb', onclick }, label) : el('span', { class: 'crumb here' }, label);
}

function column() {
  const scope = g.state.scope;
  const place = g.selected && g.set.byId.get(g.selected);
  const regionScope = place ? scopeOfRegion(place.region) : null;
  const crumbs = [crumbButton('World', scope === 'world' && !place ? null : () => (scope === 'world' ? g.pick(null) : g.setScope('world')))];
  if (scope !== 'world') crumbs.push(crumbButton(scopeName(scope), place ? () => g.pick(null) : null));
  else if (place && regionScope) crumbs.push(crumbButton(regionScope.name, () => g.setScope(regionScope.id)));
  if (place) crumbs.push(crumbButton(place.name, null));
  sec('crumbs').replaceChildren(...crumbs.flatMap((c, i) => (i ? [el('span', { class: 'muted' }, ' › '), c] : [c])));
  sec('crumbs').hidden = crumbs.length === 1;  // World, nothing deeper: the heading says it
  sec('col-note').textContent = g.views.find((v) => v.id === g.state.view)?.note ?? '';

  const level = sec('level');
  level.hidden = Boolean(place);
  if (place) return;
  const s = S.summary(g.cur.asks, g.cur.rounds, g.today);
  const n = g.cur.asks.length;
  const parts = [
    el('h2', {}, scopeName(scope)),
    el('p', { class: 'big' }, n ? `${num(n)} asks · Recall ${pct(s.total.rate)}` : 'Nothing asked here yet.'),
  ];
  if (n) {
    parts.push(
      el('p', { class: 'muted' }, `${plural(s.daysPlayed, 'day')} since ${dayLabel(s.firstDay)} · streak ${s.streak.current} · ${mins(s.total.ms)} played`),
      el('p', { class: 'muted' }, s.today.asks ? `Today: ${plural(s.today.asks, 'ask')}, Recall ${pct(s.today.rate)}` : 'Not played today.'),
      spark(g.cur.asks),
    );
  }
  if (scope === 'world' && n) {
    const regions = S.byRegion(g.cur.asks, S.scopePlaces(g.set, 'world'), g.placeStats).sort((a, b) => (a.rate ?? 2) - (b.rate ?? 2));
    parts.push(el('h3', {}, 'Regions, weakest first'), el('ul', { class: 'rows' }, regions.map((r) => {
      const sc = scopeOfRegion(r.region);
      return el('li', {}, el('button', { onclick: () => sc && g.setScope(sc.id) },
        el('span', {}, sc?.name ?? r.region), ratebar(r.rate), el('span', { class: 'val' }, pct(r.rate))));
    })));
  }
  const hard = hardest(8);
  if (hard.length) {
    parts.push(el('h3', {}, 'Hardest places'), el('ul', { class: 'rows' }, hard.map((p) => el('li', {}, el('button', { onclick: () => g.pick(p.id) },
      el('span', {}, p.name), ratebar(p.rate), el('span', { class: 'val' }, `${p.first} of ${p.asked}`))))));
  }
  const pairs = pairsHere().slice(0, 5);
  if (pairs.length) {
    parts.push(el('h3', {}, 'Mixed up'), el('ul', { class: 'rows' }, pairs.map((p) => el('li', {}, el('button', { class: isPair(p) ? 'on' : null, onclick: () => g.pickPair(p) },
      el('span', {}, `${nameOf(p.a)} ↔ ${nameOf(p.b)}`), el('span', {}), el('span', { class: 'val' }, `${p.n}×`))))));
  }
  level.replaceChildren(...parts);
}

// A small Rolling Recall line for the column.
function spark(asks) {
  const n = asks.length;
  const w = n >= 400 ? 200 : Math.max(5, Math.floor(n / 2));
  const pts = S.rolling(asks, w);
  const W = 300, H = 54;
  const x = (k) => (pts.length > 1 ? ((k - pts[0].k) / (pts[pts.length - 1].k - pts[0].k)) * (W - 2) + 1 : W / 2);
  const lo = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.v)) * 10 - 1) / 10);  // from a little under the lowest to 100%
  const y = (v) => H - 2 - ((v - lo) / (1 - lo || 1)) * (H - 4);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.k).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'spark');
  for (const v of [lo, 1]) {
    const l = document.createElementNS(NS, 'path');
    l.setAttribute('d', `M0,${y(v)}H${W}`);
    l.setAttribute('class', 'spark-grid');
    svg.append(l);
  }
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('class', 'spark-line');
  svg.append(path);
  const last = pts[pts.length - 1];
  return el('figure', { class: 'spark-box' }, svg,
    el('figcaption', { class: 'muted' }, last ? `Recall over your last ${w} asks: ${pct(last.v)} (lines at ${pct(lo)} and 100%)` : ''));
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
  if (layout === 'c') { column(); if (picked && moreOpen) setMore(false); }
  if (layout === 'd') report();
}
g.onChange(onChange);
onChange();
measureAbove();
new ResizeObserver(measureAbove).observe($('#top'));
