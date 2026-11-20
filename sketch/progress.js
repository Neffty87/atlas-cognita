// Sketch (2026-11-19): four candidate progress graphs for the stats page,
// on the real log (read through src/history.js). Not maintained once Tyler
// picks; whatever he picks moves into src/stats.js + src/stats-page.js.

import { loadSet, placesInScope } from '../src/sets.js';
import { createStore } from '../src/store.js';
import { loadSettings, applySettings } from '../src/settings.js';
import { readLog, dayNumber, dayFromNumber, localParts } from '../src/history.js';
import { scopePlaces, correctMs, median } from '../src/stats.js';

const d3 = window.d3;
const $ = (s, r = document) => r.querySelector(s);
applySettings(loadSettings());

let set, allAsks = [], scope = 'world', unit1 = 'recall';
const tip = $('#tip');
function showTip(e, ...lines) {
  tip.replaceChildren(...lines.map((l) => { const d = document.createElement('div'); d.textContent = l; return d; }));
  tip.firstChild.style.fontWeight = '600';
  for (const d of [...tip.children].slice(1)) d.className = 'muted';
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = e.clientX + 14, y = e.clientY + 14;
  if (x + w > innerWidth - 4) x = e.clientX - 14 - w;
  if (y + h > innerHeight - 4) y = e.clientY - 14 - h;
  tip.style.transform = `translate(${x}px, ${y}px)`;
}
const hideTip = () => { tip.hidden = true; };
const pct = (r) => (r === null ? '–' : Math.round(r * 100) + '%');
const secs = (ms) => (ms === null ? '–' : (ms / 1000).toFixed(1) + ' s');
const nameOf = (id) => set.byId.get(id)?.name ?? id;
const regionName = (r) => set.scopes.find((s) => s.regions?.length === 1 && s.regions[0] === r)?.name ?? r;
const dayLabel = (day) => new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });

function frame(plot, H, m = { t: 10, r: 110, b: 24, l: 44 }) {
  plot.replaceChildren();
  const W = Math.max(plot.clientWidth, 300);
  const svg = d3.select(plot).append('svg').attr('width', W).attr('height', H);
  return { svg, W, H, m };
}
function yAxis({ svg, W, m }, y, fmt, ticks = 4) {
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(ticks).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(ticks).tickFormat(fmt).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
}
// End labels spread apart, with thin leaders back to their line.
function endLabels(svg, labels, xLabel, bottom) {
  labels.sort((a, b) => a.y - b.y);
  labels.forEach((l, i) => { l.ly = i ? Math.max(l.y, labels[i - 1].ly + 13) : l.y; });
  const over = labels.length ? labels[labels.length - 1].ly - bottom : 0;
  if (over > 0) labels.forEach((l) => { l.ly -= over; });
  for (const l of labels) {
    svg.append('path').attr('class', 'imp-line').attr('d', `M${l.x + 4},${l.y}L${xLabel - 8},${l.y}L${xLabel - 2},${l.ly}`);
    svg.append('text').attr('class', 'imp-label').attr('x', xLabel).attr('y', l.ly + 4).text(l.text).style('font-weight', l.bold ? 600 : null);
  }
}

function asksInScope() {
  const ids = new Set(scopePlaces(set, scope).map((p) => p.id));
  return allAsks.filter((a) => ids.has(a.target));
}
function regionsInScope() {
  return [...new Set(scopePlaces(set, scope).map((p) => p.region))];
}
const regionOf = (id) => set.byId.get(id)?.region;

// ----- 1. learning curve -----
function learningCurve() {
  const plot = $('#o1 .plot');
  const asks = asksInScope();
  const nth = new Map();
  const series = new Map();  // key ('all' or region) -> Map k -> [asks]
  for (const a of asks) {
    const k = (nth.get(a.target) ?? 0) + 1;
    nth.set(a.target, k);
    if (k > 20) continue;
    for (const key of ['all', regionOf(a.target)]) {
      if (!series.has(key)) series.set(key, new Map());
      const m = series.get(key);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(a);
    }
  }
  const value = (list) => (unit1 === 'recall' ? list.filter((a) => a.firstTry).length / list.length
    : median(list.map(correctMs).filter((v) => v !== null && v <= 40000)));
  const lines = new Map([...series].map(([key, m]) => [key, [...m].sort((a, b) => a[0] - b[0])
    .filter(([, list]) => list.length >= (key === 'all' ? 10 : 6)).map(([k, list]) => ({ k, v: value(list), n: list.length }))
    .filter((p) => p.v !== null)]));
  const f = frame(plot, 260);
  const { svg, W, H, m } = f;
  const maxK = d3.max([...lines.values()].flat(), (p) => p.k) || 1;
  const x = d3.scaleLinear().domain([1, Math.max(2, maxK)]).range([m.l + 6, W - m.r]);
  const y = unit1 === 'recall' ? d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t])
    : d3.scaleLinear().domain([0, (d3.max([...lines.values()].flat(), (p) => p.v) || 1000) / 1000]).nice(4).range([H - m.b, m.t]);
  const yv = (p) => y(unit1 === 'recall' ? p.v : p.v / 1000);
  yAxis(f, y, unit1 === 'recall' ? d3.format('.0%') : (v) => `${v} s`);
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).tickValues(d3.range(1, maxK + 1, Math.ceil(maxK / 8))).tickFormat((k) => `${k}${k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th'}`).tickSizeOuter(0));
  const line = d3.line().x((p) => x(p.k)).y(yv);
  const labels = [];
  for (const [key, pts] of lines) {
    if (key === 'all' || !pts.length) continue;
    svg.append('path').attr('class', 'imp-line').attr('d', line(pts)).style('stroke-width', '1.5px');
    const l = pts[pts.length - 1];
    labels.push({ text: regionName(key), x: x(l.k), y: yv(l) });
  }
  const all = lines.get('all') ?? [];
  svg.append('path').attr('class', 'rate-line').attr('d', line(all));
  for (const p of all) {
    svg.append('circle').attr('class', 'rate-dot').attr('cx', x(p.k)).attr('cy', yv(p)).attr('r', 4);
    svg.append('circle').attr('class', 'hit').attr('cx', x(p.k)).attr('cy', yv(p)).attr('r', 12)
      .on('mousemove', (e) => showTip(e, unit1 === 'recall' ? pct(p.v) : secs(p.v), `${p.k}${p.k === 1 ? 'st' : p.k === 2 ? 'nd' : p.k === 3 ? 'rd' : 'th'} time asked`, `${p.n} countries`))
      .on('mouseleave', hideTip);
  }
  if (all.length) labels.push({ text: 'All', bold: true, x: x(all[all.length - 1].k), y: yv(all[all.length - 1]) });
  endLabels(svg, labels, W - m.r + 14, H - m.b);
}

// ----- 2. countries known over time -----
function knownOverTime() {
  const plot = $('#o2 .plot');
  const asks = asksInScope();
  if (!asks.length) return;
  const byDay = d3.group(asks, (a) => a.day);
  const today = localParts(Date.now()).day;
  const last = new Map();  // id -> last 3 firstTry values
  const pts = [];
  for (let n = dayNumber(asks[0].day); n <= dayNumber(today); n++) {
    const day = dayFromNumber(n);
    for (const a of byDay.get(day) ?? []) last.set(a.target, [...(last.get(a.target) ?? []), a.firstTry].slice(-3));
    const known = [...last.values()].filter((v) => v.length === 3 && v.every(Boolean)).length;
    pts.push({ day, known, seen: last.size, played: byDay.has(day) });
  }
  const total = scopePlaces(set, scope).length;
  const f = frame(plot, 260, { t: 10, r: 90, b: 24, l: 44 });
  const { svg, W, H, m } = f;
  const x = d3.scaleUtc().domain([new Date(pts[0].day + 'T00:00Z'), new Date(pts[pts.length - 1].day + 'T00:00Z')]).range([m.l + 6, W - m.r]);
  const y = d3.scaleLinear().domain([0, total]).range([H - m.b, m.t]);
  yAxis(f, y, (v) => v);
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(Math.min(pts.length, 6)).tickFormat((t) => dayLabel(t.toISOString().slice(0, 10))).tickSizeOuter(0));
  const xd = (p) => x(new Date(p.day + 'T00:00Z'));
  svg.append('path').attr('class', 'seen-line').attr('d', d3.line().curve(d3.curveStepAfter).x(xd).y((p) => y(p.seen))(pts));
  svg.append('path').attr('class', 'known-line').attr('d', d3.line().curve(d3.curveStepAfter).x(xd).y((p) => y(p.known))(pts));
  const l = pts[pts.length - 1];
  svg.append('text').attr('class', 'imp-label').attr('x', xd(l) + 8).attr('y', y(l.known) + 4).text(`${l.known} known`).style('font-weight', 600);
  svg.append('text').attr('class', 'imp-label').attr('x', xd(l) + 8).attr('y', Math.min(y(l.seen) + 4, y(l.known) - 10)).text(`${l.seen} seen`);
  svg.append('rect').attr('class', 'hit').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b)
    .on('mousemove', (e) => {
      const [mx] = d3.pointer(e);
      const p = pts[d3.minIndex(pts, (q) => Math.abs(xd(q) - mx))];
      showTip(e, `${p.known} known`, dayLabel(p.day), `${p.seen} of ${total} asked at least once${p.played ? '' : ' · not played'}`);
    })
    .on('mouseleave', hideTip);
}

// ----- 3. most improved and slipping -----
function improvedSlipping() {
  const plot = $('#o3 .plot');
  const by = d3.group(asksInScope(), (a) => a.target);
  const rows = [];
  for (const [id, list] of by) {
    if (list.length < 6) continue;
    const h = Math.floor(list.length / 2);
    const early = list.slice(0, h), late = list.slice(list.length - h);
    const r = (l) => l.filter((a) => a.firstTry).length / l.length;
    rows.push({ id, early: r(early), late: r(late), n: list.length, h });
  }
  rows.forEach((r) => { r.d = r.late - r.early; });
  const up = rows.filter((r) => r.d > 0).sort((a, b) => b.d - a.d).slice(0, 12);
  const down = rows.filter((r) => r.d < 0).sort((a, b) => a.d - b.d).slice(0, 12);
  plot.replaceChildren();
  const wrap = document.createElement('div');
  wrap.className = 'dumbbells';
  plot.append(wrap);
  for (const [title, list] of [['Most improved', up], ['Slipping', down]]) {
    const col = document.createElement('div');
    const h3 = document.createElement('h3'); h3.textContent = `${title} (${list.length})`;
    col.append(h3);
    wrap.append(col);
    if (!list.length) { const p = document.createElement('div'); p.className = 'empty'; p.textContent = 'None yet.'; col.append(p); continue; }
    const W = Math.max(col.clientWidth, 280), rowH = 20, m = { l: 150, r: 46 };
    const svg = d3.select(col).append('svg').attr('width', W).attr('height', list.length * rowH + 22);
    const x = d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${list.length * rowH + 4})`).call(d3.axisBottom(x).ticks(4).tickFormat(d3.format('.0%')).tickSizeOuter(0));
    list.forEach((r, i) => {
      const cy = i * rowH + rowH / 2;
      svg.append('text').attr('class', 'imp-label').attr('x', m.l - 10).attr('y', cy + 4).attr('text-anchor', 'end').text(nameOf(r.id));
      svg.append('line').attr('class', 'db-line').attr('x1', x(r.early)).attr('x2', x(r.late)).attr('y1', cy).attr('y2', cy);
      svg.append('circle').attr('class', 'db-dot-early').attr('cx', x(r.early)).attr('cy', cy).attr('r', 4.5);
      svg.append('circle').attr('class', r.d > 0 ? 'db-dot-up' : 'db-dot-down').attr('cx', x(r.late)).attr('cy', cy).attr('r', 5);
      svg.append('text').attr('class', 'cal-label').attr('x', W - m.r + 8).attr('y', cy + 4).text(`${r.d > 0 ? '+' : ''}${Math.round(r.d * 100)}`);
      svg.append('rect').attr('class', 'hit').attr('x', 0).attr('y', i * rowH).attr('width', W).attr('height', rowH)
        .on('mousemove', (e) => showTip(e, nameOf(r.id), `first ${r.h} asks: ${pct(r.early)}`, `last ${r.h} asks: ${pct(r.late)}`, `${r.n} asks in all`))
        .on('mouseleave', hideTip);
    });
  }
}

// ----- 4. rolling recall -----
function rollingRecall() {
  const plot = $('#o4 .plot');
  const asks = asksInScope();
  if (!asks.length) return;
  const roll = (list, w) => {
    const out = [];
    let sum = 0;
    list.forEach((a, i) => {
      sum += a.firstTry ? 1 : 0;
      if (i >= w) sum -= list[i - w].firstTry ? 1 : 0;
      if (i >= Math.min(w, list.length) - 1) out.push({ i: a.__i, v: sum / Math.min(w, i + 1), day: a.day });
    });
    return out;
  };
  asks.forEach((a, i) => { a.__i = i; });
  const f = frame(plot, 260);
  const { svg, W, H, m } = f;
  const x = d3.scaleLinear().domain([0, asks.length - 1]).range([m.l + 6, W - m.r]);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  yAxis(f, y, d3.format('.0%'));
  // Date marks where a new day starts.
  let prev = null;
  let lastX = -99;
  asks.forEach((a) => {
    if (a.day === prev) return;
    prev = a.day;
    const px = x(a.__i);
    svg.append('line').attr('class', 'grid-tick').attr('x1', px).attr('x2', px).attr('y1', H - m.b).attr('y2', H - m.b + 4).style('stroke', 'var(--chart-axis)');
    if (px - lastX > 50) { svg.append('text').attr('class', 'cal-label').attr('x', px).attr('y', H - 6).attr('text-anchor', 'middle').text(dayLabel(a.day)); lastX = px; }
  });
  const line = d3.line().x((p) => x(p.i)).y((p) => y(p.v));
  const labels = [];
  for (const region of regionsInScope()) {
    const list = asks.filter((a) => regionOf(a.target) === region);
    if (list.length < 40) continue;
    const pts = roll(list, 40);
    svg.append('path').attr('class', 'imp-line').attr('d', line(pts)).style('stroke-width', '1.5px');
    const l = pts[pts.length - 1];
    labels.push({ text: regionName(region), x: x(l.i), y: y(l.v) });
  }
  const all = roll(asks, 100);
  svg.append('path').attr('class', 'rate-line').attr('d', line(all));
  if (all.length) labels.push({ text: 'All', bold: true, x: x(all[all.length - 1].i), y: y(all[all.length - 1].v) });
  endLabels(svg, labels, W - m.r + 14, H - m.b);
  svg.append('rect').attr('class', 'hit').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b)
    .on('mousemove', (e) => {
      const [mx] = d3.pointer(e);
      const p = all[d3.minIndex(all, (q) => Math.abs(x(q.i) - mx))];
      if (p) showTip(e, pct(p.v), `last 100 asks up to ask ${p.i + 1}`, dayLabel(p.day));
    })
    .on('mouseleave', hideTip);
}

function renderAll() {
  for (const b of document.querySelectorAll('#f-scope button')) b.setAttribute('aria-pressed', String(b.dataset.s === scope));
  for (const b of document.querySelectorAll('#o1-unit button')) b.setAttribute('aria-pressed', String(b.dataset.u === unit1));
  learningCurve();
  knownOverTime();
  improvedSlipping();
  rollingRecall();
}

async function boot() {
  $('#back').onclick = () => { location.href = '../stats.html'; };
  set = await loadSet('world');
  const lines = await createStore({ endpoint: '/api/log' }).loadEvents();
  const sizes = Object.fromEntries(set.scopes.map((s) => [s.id, placesInScope(set, s.id).length]));
  allAsks = readLog(lines, { scopeSizes: sizes }).asks.filter((a) => a.set === set.id && a.layer === 'location' && a.qtype === 'locate');
  $('#loaded').textContent = `${allAsks.length.toLocaleString()} asks`;
  const segEl = $('#f-scope');
  for (const s of set.scopes) {
    const b = document.createElement('button');
    b.dataset.s = s.id; b.textContent = s.name;
    b.onclick = () => { scope = s.id; renderAll(); };
    segEl.append(b);
  }
  for (const b of document.querySelectorAll('#o1-unit button')) b.onclick = () => { unit1 = b.dataset.u; renderAll(); };
  renderAll();
  let lastW = innerWidth;
  window.addEventListener('resize', () => { if (Math.abs(innerWidth - lastW) > 8) { lastW = innerWidth; renderAll(); } });
}

boot();
