// Round 3: see screens-3.html.
import { modeRules } from '../src/game.js';
import { applySettings, loadSettings } from '../src/settings.js';
import { drawExample } from './example.js';

const $ = (s) => document.querySelector(s);
const page = $('#page'), stage = $('#stage');
const W = () => page.contentWindow, D = () => page.contentDocument;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ----- the switches -----
const CHOICES = {
  menu: { hover: 'Opens on hover', click: 'Symbols only' },
  symbols: { line: 'Line', pixel: 'Pixel' },
  text: { A: 'A', B: 'B', C: 'C' },
};
const at = new URLSearchParams(location.hash.slice(1));
const state = Object.fromEntries(Object.keys(CHOICES).map((k) => [k, at.get(k) in CHOICES[k] ? at.get(k) : Object.keys(CHOICES[k])[0]]));
let words = null;   // writes the text under the example again
function show() {
  history.replaceState(null, '', '#' + new URLSearchParams(state));
  for (const box of document.querySelectorAll('[data-set]')) {
    const k = box.dataset.set;
    box.replaceChildren(...Object.entries(CHOICES[k]).map(([v, label]) => {
      const b = Object.assign(document.createElement('button'), { textContent: label, className: state[k] === v ? 'pressed' : '' });
      b.onclick = () => { state[k] = v; show(); };
      return b;
    }));
  }
  stage.dataset.menu = state.menu;
  drawSide();
  words?.();
}

// ----- the side menu -----
const LINE = {
  home: '<path d="M3 11 11 4l8 7M5.5 9.5V18h11V9.5M9.5 18v-5h3v5"/>',
  play: '<path d="M6 4v14l12-7z"/>',
  stats: '<path d="M3 18.5h16M5.5 15.5v-5M9.2 15.5V5M12.8 15.5V8.5M16.5 15.5v-3"/>',
  settings: '<path d="M3 6h9M16 6h3M3 11h2M9 11h10M3 16h7M14 16h5"/><circle cx="14" cy="6" r="2"/><circle cx="7" cy="11" r="2"/><circle cx="12" cy="16" r="2"/>',
  info: '<circle cx="11" cy="11" r="8"/><path d="M11 10v5.2M11 6.6v1.2"/>',
};
// 11 by 11, a character a pixel: the title's font is built the same way.
const PIXEL = {
  home: '.....#..... ....###.... ...##.##... ..##...##.. .##.....##. ##.......## .#.......#. .#..###..#. .#..#.#..#. .#..#.#..#. .####.####.',
  play: '..##....... ..####..... ..##.##.... ..##..##... ..##...##.. ..##....##. ..##...##.. ..##..##... ..##.##.... ..####..... ..##.......',
  stats: '........... ......##... ......##... ......##... ..##..##... ..##..##... ..##..##.## ..##..##.## ..##..##.## ........... ###########',
  settings: '........... ......###.. #######.### ......###.. ........... ..###...... ###.####### ..###...... ........... ........... ...........',
  info: '...#####... ..#.....#.. .#...#...#. #.........# #...##....# #....#....# #....#....# #...###...# .#.......#. ..#.....#.. ...#####...',
};
PIXEL.settings = '......###.. #######.### ......###.. ........... ..###...... ###.####### ..###...... ........... .....###... ######.#### .....###...';
function icon(id) {
  if (state.symbols === 'line') return `<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${LINE[id]}</svg>`;
  const dots = PIXEL[id].split(' ').flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x * 2} ${y * 2}h2v2h-2z` : '')));
  return `<svg viewBox="0 0 22 22" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="${dots.join('')}"/></svg>`;
}
const SECTIONS = [['home', 'Home', 'home.html'], ['play', 'Play', 'index.html'], ['stats', 'Stats', 'stats.html'], ['settings', 'Settings', 'sketch/settings.html'], ['info', 'Info', 'info.html']];
let here = 'play';
function drawSide() {
  $('#side').replaceChildren(...SECTIONS.map(([id, name, file]) => {
    const b = document.createElement('button');
    b.className = [here === id ? 'here' : '', id === 'settings' ? 'low' : ''].join(' ');
    b.innerHTML = `${icon(id)}<span class="name">${name}</span>`;
    b.setAttribute('aria-label', name);
    if (state.menu === 'click') b.title = name;
    if (here === id) b.setAttribute('aria-current', 'page');
    b.onclick = () => go(file);
    return b;
  }));
}

// ----- the real pages -----
let run = 0;
function go(file) { run += 1; words = null; page.style.visibility = 'hidden'; page.src = '../' + file; }
page.addEventListener('load', async () => {
  const mine = run;
  const path = W().location.pathname;
  const sec = SECTIONS.find(([, , f]) => path.endsWith('/' + f)) ?? SECTIONS[0];
  here = sec[0];
  drawSide();
  applySettings(loadSettings());
  D().head.append(Object.assign(D().createElement('style'), { textContent: '#menu-foot > button, #back, .info-back { display: none !important; }' }));
  const bare = () => stage.classList.toggle('bare', here === 'home' || (here === 'play' && D().body.dataset.screen === 'game'));
  bare();
  if (here === 'play') {
    for (let i = 0; i < 400 && !(W()?.geo && D().querySelector('[data-where="world:africa"]')); i++) await wait(40);
    if (mine !== run || !W()?.geo) return;
    new (W().MutationObserver)(bare).observe(D().body, { attributes: true, attributeFilter: ['data-screen'] });
    choosing();
  }
  page.style.visibility = '';
});

// ----- choosing a game: the example -----
const SIZE = [1120, 640];   // the small screen's own size, drawn smaller
function choosing() {
  const d = D();
  d.head.append(Object.assign(d.createElement('style'), { textContent: `
    #menu-preview { display: grid; place-content: center; justify-items: center; background: var(--paper); z-index: 5; }
    #menu-preview > :not(#ex) { display: none !important; }
    #menu-info-row, #menu-explain { display: none !important; }
    #ex { width: var(--w); }
    #ex > .caption { margin: 0 0 10px; }
    #ex .shot { position: relative; width: var(--w); height: calc(var(--w) * ${SIZE[1] / SIZE[0]}); border: 1px solid var(--ink-mid); overflow: clip; }
    #ex iframe { width: ${SIZE[0]}px; height: ${SIZE[1]}px; border: 0; transform: scale(calc(var(--s))); transform-origin: 0 0; pointer-events: none; opacity: 0; transition: opacity 120ms; }
    #ex iframe.on { opacity: 1; }
    #ex .ptr { position: absolute; width: 24px; height: 32px; overflow: visible; }
    #ex .ptr path { fill: #141414; stroke: #fff; stroke-width: 4; stroke-linejoin: round; paint-order: stroke; }
    #ex-text { min-height: 132px; padding-top: 20px; }
    #ex-text h2 { margin: 0; font-size: 22px; line-height: 1.3; font-weight: 600; }
    /* A: facts in columns */
    #ex-text .facts { display: flex; margin: 18px 0 0; }
    #ex-text .facts div { padding: 0 28px; border-left: 1px solid var(--rule); }
    #ex-text .facts div:first-child { padding-left: 0; border: 0; }
    #ex-text .facts dt { margin-bottom: 5px; }
    #ex-text .facts dd { margin: 0; font-size: 16px; }
    /* B: the pixel tags from the old preview */
    #ex-text .tags { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    /* C: what the colours mean */
    #ex-text.C { display: grid; grid-template-columns: 1fr auto; gap: 0 48px; align-content: start; }
    #ex-text.C p { margin: 10px 0 0; font-size: 14px; color: var(--ink-mid); }
    #ex-text .key { margin: 3px 0 0; padding: 0; list-style: none; display: grid; gap: 7px; font-size: 14px; }
    #ex-text .key li { display: flex; align-items: center; gap: 10px; }
    #ex-text .key i { width: 26px; height: 14px; }` }));
  const box = Object.assign(d.createElement('div'), { id: 'ex' });
  box.innerHTML = `<h2 class="caption">Example: partway through a round</h2><div class="shot"><iframe tabindex="-1" aria-hidden="true"></iframe>
    <svg class="ptr" aria-hidden="true" hidden><path d="M0,0L27,25.5L15,28L0,38Z" transform="scale(.72)"/></svg></div><div id="ex-text"></div>`;
  d.querySelector('#menu-preview').append(box);
  const frame = box.querySelector('iframe'), ptr = box.querySelector('.ptr'), text = box.querySelector('#ex-text');
  let pointer = null, last = '';
  const fit = () => {
    const r = d.querySelector('#menu-preview').getBoundingClientRect();
    const w = Math.max(320, Math.min(1000, r.width - 72, (r.height - 230) * SIZE[0] / SIZE[1])), s = w / SIZE[0];
    box.style.setProperty('--w', `${w}px`);
    box.style.setProperty('--s', s);
    ptr.toggleAttribute('hidden', !pointer);
    if (pointer) { ptr.style.left = `${pointer[0] * s}px`; ptr.style.top = `${pointer[1] * s}px`; }
  };
  const picked = () => {
    const [set, scope] = (d.querySelector('#menu-where .pressed')?.dataset.where ?? 'world:world').split(':');
    const of = (k, other) => d.querySelector(`#menu [data-${k}].pressed`)?.dataset[k] ?? other;
    return { set, scope, layer: of('what', 'location'), qtype: of('qtype', 'locate'), mode: of('mode', 'normal') };
  };
  words = () => {
    const explain = d.querySelector('#menu-explain'), tags = (explain.querySelector('.muted')?.textContent ?? '').split(' · ').filter(Boolean);
    const task = [...explain.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
    const p = picked(), rules = modeRules(p.qtype, p.mode, p.layer);
    text.className = state.text;
    const label = (t) => (/tries/.test(t) ? 'Tries' : /border/i.test(t) ? 'Map' : /typo|spelling/i.test(t) ? 'Spelling' : /stay|fade/.test(t) ? 'Colours' : /near|within/i.test(t) ? 'Clicking' : 'Shown');
    if (state.text === 'A') {
      text.innerHTML = `<h2>${task}</h2><dl class="facts">${tags.map((t) => `<div><dt class="caption">${label(t)}</dt><dd>${label(t) === 'Tries' ? t.replace(/\D+/, '') : t}</dd></div>`).join('')}</dl>`;
    } else if (state.text === 'B') {
      text.innerHTML = `<h2>${task}</h2><div class="tags">${tags.map((t) => `<span class="th-tag">${t}</span>`).join('')}</div>`;
    } else {
      const key = [['--answer-1', '1st try'], ['--answer-2', rules.maxAttempts > 2 ? '2nd or 3rd try' : '2nd try'], ['--answer-miss', 'Missed']];
      text.innerHTML = `<div><h2>${task}</h2><p>${tags.join(' · ')}</p></div><ul class="key">${key.map(([c, t]) => `<li><i style="background:var(${c})"></i>${t}</li>`).join('')}</ul>`;
    }
  };
  const update = async () => {
    if (d.body.dataset.screen !== 'menu') return;
    words?.();
    fit();
    const p = picked(), key = JSON.stringify(p);
    if (key === last) return;
    last = key;
    if (frame.dataset.set !== p.set) { frame.classList.remove('on'); pointer = null; fit(); }
    const res = await drawExample(frame, p);
    if (!res || key !== last) return;
    pointer = res.pointer; fit();
    frame.classList.add('on');
  };
  let queued = false;
  const later = () => { if (!queued) { queued = true; W().requestAnimationFrame(() => { queued = false; update(); }); } };
  const O = W().MutationObserver;
  new O(later).observe(d.querySelector('#menu-where'), { childList: true });
  new O(later).observe(d.querySelector('#menu-explain'), { childList: true });
  new O(later).observe(d.body, { attributes: true, attributeFilter: ['data-screen'] });
  W().addEventListener('resize', fit);
  update();
}

applySettings(loadSettings());
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data === 'settings') applySettings(loadSettings()); });
show();
go('index.html');
window.sketch = { state, show, go };
