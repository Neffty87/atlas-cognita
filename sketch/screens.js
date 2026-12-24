// Mock-ups of three screens, three options each (see screens.html).
import { loadSet, scopeOf } from '../src/sets.js';
import { mainShapes } from '../src/layout.js';

const $ = (s) => document.querySelector(s);
const set = await loadSet('world', new URL('../data/sets/', import.meta.url));
const land = mainShapes(set).features;
const name = (id) => set.byId.get(id).name;

// ----- made-up numbers -----
const MISSED = { GAB: 'typed Congo', MWI: 'typed Zambia', GNB: 'skipped', TGO: 'typed Benin', ERI: 'typed Djibouti' };
const SECOND = ['BFA', 'LSO', 'SLE', 'CAF', 'BDI', 'COG'];
const africa = set.places.filter((p) => p.askable && p.region === 'africa');
const result = (id) => (MISSED[id] ? '--answer-miss' : SECOND.includes(id) ? '--answer-2' : '--answer-1');
const RIGHT = africa.length - 5 - SECOND.length;
const PCT = Math.round((RIGHT / africa.length) * 100);
const recall = (id) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 101; return 0.25 + 0.75 * (h / 100); };

// ----- the map -----
const probe = document.body.appendChild(Object.assign(document.createElement('i'), { hidden: true }));
const colour = (v) => { probe.style.color = v.startsWith('--') ? `var(${v})` : v; return getComputedStyle(probe).color; };
const scale = (t) => (t < 0.5 ? `color-mix(in oklab, var(--excel-yellow) ${t * 200}%, var(--excel-red))`
                              : `color-mix(in oklab, var(--excel-green) ${(t - 0.5) * 200}%, var(--excel-yellow))`);
let maps = [];
function drawMap(box, { scope = 'world', fill = () => null, labels = [], pad = 24, cover = false }) {
  const canvas = box.querySelector('canvas'), w = box.clientWidth, h = box.clientHeight, dpr = devicePixelRatio || 1;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
  const view = scope === 'world' ? null : scopeOf(set, scope).view, P = d3.geoEqualEarth().rotate([scope === 'world' ? -10.5 : -(scopeOf(set, scope).center ?? 0), 0]);
  const pts = view ? { type: 'MultiPoint', coordinates: [view[0], view[1], [view[0][0], view[1][1]], [view[1][0], view[0][1]]] } : { type: 'Sphere' };
  P.fitExtent([[pad, pad], [w - pad, h - pad]], pts);
  if (cover) {   // as on the home page: fills the window, the land centred between its sides
    const [[x0, y0], [x1, y1]] = d3.geoPath(P).bounds({ type: 'Sphere' });
    P.scale(P.scale() * Math.max(w / (x1 - x0), h / (y1 - y0)) * 0.97).translate([w / 2, h / 2]);
    const xs = [[-168, 65.6], [-190, 66], [178.5, -37.7]].map((p) => P(p)[0]);
    const [tx, ty] = P.translate();
    P.translate([tx + (w - Math.min(...xs) - Math.max(...xs)) / 2, ty]);
  }
  const path = d3.geoPath(P, ctx);
  ctx.beginPath(); path(d3.geoGraticule().step([15, 15])()); ctx.strokeStyle = colour('--map-graticule'); ctx.lineWidth = 0.5; ctx.stroke();
  ctx.strokeStyle = colour('--map-border'); ctx.lineWidth = 0.6;
  for (const f of land) { ctx.beginPath(); path(f); ctx.fillStyle = colour(fill(f.id) ?? '--map-land'); ctx.fill(); ctx.stroke(); }
  box.querySelectorAll('.tag').forEach((t) => t.remove());
  const put = [];
  for (const id of labels) {
    let [x, y] = P(set.byId.get(id).anchor);
    while (put.some(([a, b, n]) => Math.abs(b - y) < 15 && Math.abs(a - x) < (n + name(id).length) * 3.8)) y += 4;   // names never overlap
    put.push([x, y, name(id).length]);
    const t = Object.assign(document.createElement('span'), { className: 'tag halo', textContent: name(id) });
    t.style.cssText = `left:${x}px;top:${y}px`; box.append(t);
  }
}
const map = (sel, opts) => { maps.push([sel, opts]); };

// ----- pieces -----
const btn = (t, c = '') => `<button class="${c}">${t}</button>`;
const seg = (items, on) => `<div class="seg">${items.map((t) => btn(t, t === on ? 'pressed' : '')).join('')}</div>`;
const row = (id, c, note) => `<li><i class="sq" style="background:var(${c})"></i>${name(id)}<span class="r">${note}</span></li>`;
const missedRows = Object.entries(MISSED).map(([id, n]) => row(id, '--answer-miss', n)).join('');
const secondRows = SECOND.map((id) => row(id, '--answer-2', '2nd try')).join('');
const endFoot = '<div class="foot"><span>Africa · Type · Normal</span></div>';
const roundMap = { scope: 'africa', fill: (id) => (set.byId.get(id)?.region === 'africa' ? result(id) : null) };
const REGIONS = [['World', 197], ['Africa', 54], ['Asia', 49], ['Europe', 45], ['North America', 23], ['South America', 12], ['Oceania', 14]];
const column = `<div class="side">
  <div><p class="caption cap">What</p>${seg(['Countries', 'Capitals', 'Cities', 'Flags'], 'Countries')}</div>
  <div class="list"><p class="caption cap">Where</p>${REGIONS.map(([r, n]) => `<button class="${r === 'Africa' ? 'pressed' : ''}">${r}<span class="n">${n}</span></button>`).join('')}</div>
  <div><p class="caption cap">How</p>${seg(['Click', 'Type'], 'Click')}<div style="height:6px"></div>${seg(['Easy', 'Normal', 'Hard'], 'Normal')}</div>
  PLAY<div class="links"><span>Home</span><span>Stats</span><span>Settings</span></div></div>`;
const bigPlay = btn('Play', 'primary play');
const isAfrica = (id) => set.byId.get(id)?.region === 'africa';

const SCREENS = {
  'End screen': {
    A: ['Same layout, better organised: the score is the biggest thing, the buttons sit in a fixed block, and misses are sorted worst first.', () => {
      map('.pic', roundMap);
      return `<div class="split"><div class="side"><div class="caption">Round done · Africa</div><div class="big">${PCT}<small>%</small></div>
        <p class="line">${RIGHT} of ${africa.length} first try, in 4:12</p>
        <div class="stack">${btn('Replay misses (11)', 'primary')}${btn('Play again')}${btn('Stats')}${btn('Menu')}</div>
        <h3>Missed <span>5</span></h3><ul class="rows">${missedRows}</ul>
        <h3>2nd try <span>6</span></h3><ul class="rows">${secondRows}</ul></div><div class="pic"><canvas></canvas></div></div>${endFoot}`; }],
    B: ['The map stays full size, as in the round. Misses are named on the map itself, and the buttons go where Undo and Skip were.', () => {
      map('.pic', { ...roundMap, labels: [...Object.keys(MISSED), ...SECOND] });
      return `<div class="pic fill" style="bottom:42px"><canvas></canvas>
        <div class="tl halo"><div class="caption">Round done · Africa</div><div class="big">${PCT}<small>%</small></div><p class="line">${RIGHT} of ${africa.length} first try, in 4:12</p></div>
        <div class="tr halo"><p class="line">5 missed<br>6 on the 2nd try</p></div></div>
        <div class="foot"><span>Africa · Type · Normal</span><span class="push"></span>${btn('Menu')}${btn('Stats')}${btn('Play again')}${btn('Replay misses (11)', 'primary')}</div>`; }],
    C: ['The round against your own history: how it compares with your usual, and which misses are new and which keep coming back.', () => {
      map('.pic', roundMap);
      return `<div class="split"><div class="side"><div class="caption">Round done · Africa</div><div class="big">${PCT}<small>%</small></div>
        <p class="line">${RIGHT} of ${africa.length} first try, in 4:12</p>
        <div class="cmp"><span>This round</span><i class="now" style="width:${PCT}%"></i><span>${PCT}%</span><span>Your usual</span><i style="width:71%"></i><span>71%</span></div>
        <div class="stack">${btn('Replay misses (11)', 'primary')}${btn('Play again')}${btn('Stats')}${btn('Menu')}</div>
        <h3>Keep coming back <span>3</span></h3><ul class="rows">${row('GAB', '--answer-miss', '5 of last 6 wrong')}${row('GNB', '--answer-miss', '4 of last 6 wrong')}${row('BDI', '--answer-2', '4 of last 7 wrong')}</ul>
        <h3>You usually know <span>2</span></h3><ul class="rows">${row('MWI', '--answer-miss', 'right 7 of last 8')}${row('LSO', '--answer-2', 'right 6 of last 7')}</ul>
        <h3>Other misses <span>6</span></h3><ul class="rows">${['TGO', 'ERI'].map((i) => row(i, '--answer-miss', MISSED[i])).join('')}${['BFA', 'SLE', 'CAF', 'COG'].map((i) => row(i, '--answer-2', '2nd try')).join('')}</ul></div>
        <div class="pic"><canvas></canvas></div></div>${endFoot}`; }],
  },
  'Choosing a game': {
    A: ['The preview becomes a small framed picture labelled “Example”, with the rules written under it. It can’t be mistaken for the game.', () => {
      map('.frame', { scope: 'africa', pad: 8, fill: (id) => (id === 'NER' ? '--answer-1' : null) });
      return `<div class="split choose" style="bottom:0">${column.replace('PLAY', bigPlay)}<div class="pic"><div class="example"><h2>Africa: click the country</h2>
        <p class="caption cap">Example</p><div class="frame pic"><canvas></canvas><div class="q halo">Click on <b>Chad</b></div></div>
        <ul><li>A name is shown. Click it on the map.</li><li>2 tries each</li><li>54 countries</li></ul></div></div></div>`; }],
    B: ['The right side becomes a “ready?” screen: the region you picked, with Play in the middle of the map, where your friend was already looking.', () => {
      map('.pic', { scope: 'africa', fill: (id) => (isAfrica(id) ? '--map-land-hover' : null) });
      return `<div class="split choose" style="bottom:0">${column.replace('PLAY', '<span style="margin-top:auto"></span>')}<div class="pic dim"><canvas></canvas>
        <div class="ready halo"><h2>Africa</h2><p>54 countries. Click each one when it’s named. 2 tries.</p>${btn('Play', 'primary')}</div></div></div>`; }],
    C: ['No pretend question. The map shows how well you know the region you picked, so it’s useful in itself (and plain grey for someone new).', () => {
      map('.pic', { scope: 'africa', fill: (id) => (isAfrica(id) ? scale(recall(id)) : null) });
      return `<div class="split choose" style="bottom:0">${column.replace('PLAY', bigPlay)}<div class="pic"><canvas></canvas>
        <div class="tl halo"><div class="caption">What you know so far</div><div class="big">64<small>%</small></div><p class="line">12 rounds here, last one yesterday</p></div>
        <div class="tr key halo">worst <i></i> best</div></div></div>`; }],
  },
  'Start page': {
    A: ['Today’s page, with a way straight back in: Continue starts your last quiz, and “Choose a quiz” opens the full choice.', () => {
      map('.pic', { cover: true });
      return `<div class="pic fill" style="bottom:42px"><canvas></canvas><div class="tr halo"><div class="big" style="margin-top:0">099</div><div class="caption">asked today</div></div></div>
        <div class="bl halo"><h1 class="title">ATLAS COGNITA</h1><div class="go"><button class="first">Continue<small>World · Type · Hard</small></button>
        <button>Choose a quiz</button><button>Stats</button><button>Settings</button><button>Info</button></div></div><div class="foot"><span class="muted">23.4° S, 46.6° W</span></div>`; }],
    B: ['The start page and game selection become one page. Pick a region by clicking the map, set the rest along the bottom, and play.', () => {
      map('.pic', { cover: true, fill: (id) => (isAfrica(id) ? '--look-here' : null) });
      return `<div class="pic fill" style="bottom:42px"><canvas></canvas><div class="tl halo"><h1 class="title" style="margin:0">ATLAS COGNITA</h1></div>
        <div class="tr halo"><div class="big" style="margin-top:0">099</div><div class="caption">asked today</div></div></div>
        <div class="pick halo"><div><div class="caption cap">Where</div><h2 style="font:44px/1 var(--font-big);margin:6px 0 0">Africa</h2></div>
        <div><p class="caption cap">What</p>${seg(['Countries', 'Capitals', 'Cities', 'Flags'], 'Countries')}</div><div><p class="caption cap">How</p>${seg(['Click', 'Type'], 'Type')}</div>
        <div><p class="caption cap">Level</p>${seg(['Easy', 'Normal', 'Hard'], 'Hard')}</div>${btn('Play', 'primary')}</div>
        <div class="foot"><span class="push"></span>${btn('Whole world')}${btn('Stats')}${btn('Settings')}${btn('Info')}</div>`; }],
    C: ['A real hub: the same menu down the left of every page, and your quizzes with how well you know each. Click a number to play that one.', () => {
      map('.mini', { pad: 2, fill: (id) => (set.byId.get(id)?.askable ? scale(recall(id)) : null) });
      const pct = { World: [58, 41, 33, 62], Africa: [64, 38, 29, 55], Asia: [71, 52, 40, 60], Europe: [82, 66, 51, 74], 'North America': [69, 47, 36, 58], 'South America': [96, 81, 60, 88], Oceania: [49, 22, null, 31] };
      return `<div class="rail"><b>ATLAS COGNITA</b>${btn('Play', 'pressed')}${btn('Stats')}${btn('Settings')}${btn('Info')}<div class="foot2">99 asked today<br>22 days played</div></div>
        <div class="board"><div class="cont"><div><div class="caption">Pick up where you left off</div><h2>World · Type · Hard</h2></div>${btn('Continue', 'primary')}</div>
        <div><table><tr><th>Right on the first try</th>${['Countries', 'Capitals', 'Cities', 'Flags'].map((t) => `<th>${t}</th>`).join('')}</tr>
        ${Object.entries(pct).map(([r, v]) => `<tr><td>${r}</td>${v.map((n) => `<td>${btn(n === null ? '–' : n + '%')}</td>`).join('')}</tr>`).join('')}</table></div>
        <div><div class="pic mini"><canvas></canvas></div><h3 style="margin:0 0 4px;font-size:13px">Worth another look</h3><ul class="rows">${row('GAB', '--answer-miss', '5 of last 6 wrong')}${row('KGZ', '--answer-miss', '4 of last 6 wrong')}${row('VUT', '--answer-miss', '4 of last 7 wrong')}</ul></div></div>`; }],
  },
};

// ----- the strip -----
const at = new URLSearchParams(location.hash.slice(1));
const state = { screen: at.get('screen') ?? 'End screen', option: at.get('option') ?? 'A', theme: at.get('theme') ?? 'system' };
if (!SCREENS[state.screen]?.[state.option]) Object.assign(state, { screen: 'End screen', option: 'A' });
function tabs(sel, items, key) {
  $(sel).replaceChildren(...items.map((t) => {
    const b = Object.assign(document.createElement('button'), { textContent: t[0].toUpperCase() + t.slice(1), className: state[key] === t ? 'pressed' : '' });
    b.onclick = () => { state[key] = t; if (key === 'screen') state.option = 'A'; show(); };
    return b;
  }));
}
const draw = () => maps.forEach(([sel, o]) => drawMap(document.querySelector('#stage ' + sel), o));
function show() {
  document.documentElement.dataset.theme = state.theme;
  history.replaceState(null, '', '#' + new URLSearchParams(state));
  tabs('#screens', Object.keys(SCREENS), 'screen');
  tabs('#options', Object.keys(SCREENS[state.screen]), 'option');
  tabs('#themes', ['system', 'light', 'dark', 'warm'], 'theme');
  const [note, html] = SCREENS[state.screen][state.option];
  maps = [];
  $('#note').textContent = note + ' (Made-up numbers.)';
  $('#stage').innerHTML = html();
  draw();
}
new ResizeObserver(draw).observe($('#stage'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
show();
window.sketch = { state, show };
