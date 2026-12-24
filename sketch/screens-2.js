// Round 2: choosing a game (A, B, C) and the section menu (A, B, C), over the
// real pages in a frame. See screens-2.html.
import { mainShapes } from '../src/layout.js';

const $ = (s) => document.querySelector(s);
const page = $('#page'), over = $('#over');
const W = () => page.contentWindow, D = () => page.contentDocument;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const NOTES = {
  'Choosing a game': {
    A: 'The menu you have now. The big preview becomes a small picture of the actual game screen, with the rules in words under it.',
    B: 'The menu floats in the middle, over the map. The region you pick lights up behind it.',
    C: 'No Play button. Pick what, then where, then how; the last pick starts the round and the choices go away. Number keys work; Esc goes back.',
  },
  'Section menu': {
    A: 'A Menu button in the same corner of every page. It drops a short list over the page. Esc opens and shuts it.',
    B: 'The same button, but it brings back the start page’s own title and list, in the same spot, over whatever you’re on. Esc opens and shuts it.',
    C: 'A thin strip at the left edge of every page. Move the mouse to it and the names slide out.',
  },
};
const at = new URLSearchParams(location.hash.slice(1));
const state = { screen: at.get('screen'), option: at.get('option'), theme: at.get('theme') ?? 'system' };
if (!NOTES[state.screen]?.[state.option]) Object.assign(state, { screen: 'Choosing a game', option: 'A' });

function tabs(sel, items, key) {
  $(sel).replaceChildren(...items.map((t) => {
    const b = Object.assign(document.createElement('button'), { textContent: t[0].toUpperCase() + t.slice(1), className: state[key] === t ? 'pressed' : '' });
    b.onclick = () => { state[key] = t; if (key === 'screen') state.option = 'A'; show(key !== 'theme'); };
    return b;
  }));
}
function theme() {
  document.documentElement.dataset.theme = state.theme;
  if (D()?.documentElement) D().documentElement.dataset.theme = state.theme;
}
function show(reload = true) {
  history.replaceState(null, '', '#' + new URLSearchParams(state));
  tabs('#screens', Object.keys(NOTES), 'screen');
  tabs('#options', ['A', 'B', 'C'], 'option');
  tabs('#themes', ['system', 'light', 'dark', 'warm'], 'theme');
  $('#note').textContent = NOTES[state.screen][state.option];
  theme();
  if (reload) go('index.html'); else redraw?.();
}

// ----- loading a real page, then changing it -----
let run = 0, redraw = null;
function go(file) {
  run += 1;
  over.replaceChildren();
  redraw = null;
  $('#stage').classList.remove('edge');
  page.style.visibility = 'hidden';
  page.src = '../' + file;
}
page.addEventListener('load', async () => {
  const mine = run;
  theme();
  const file = W().location.pathname.split('/').pop() || 'home.html';
  const game = file === 'index.html';
  for (let i = 0; i < 200 && game && !W().geo; i++) await wait(50);
  if (mine !== run) return;
  if (game) for (let i = 0; i < 60 && !D().querySelector('[data-where="world:africa"]'); i++) await wait(50);
  theme();
  if (state.screen === 'Section menu') sectionMenu(file);
  else if (game) ({ A: small, B: middle, C: steps })[state.option]();
  page.style.visibility = '';
});
const css = (text) => D().head.append(Object.assign(D().createElement('style'), { textContent: text }));
const onMenu = () => D().body.dataset.screen === 'menu';
// Runs after every pick and every change of screen (menu, round, end).
function watch(fn) {
  let queued = false;
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; fn(); }); } };
  const O = W().MutationObserver;
  new O(later).observe(D().querySelector('#menu-where'), { childList: true });
  new O(later).observe(D().querySelector('#menu-explain'), { childList: true });
  new O(later).observe(D().body, { attributes: true, attributeFilter: ['data-screen'] });
  W().addEventListener('resize', later);
  redraw = later;
  fn();
}

// ===== choosing a game, A: a small picture of the game screen =====
function small() {
  css(`#menu-preview { display: grid; place-content: center; background: var(--paper); z-index: 5; }
    #menu-preview > :not(#mini) { display: none !important; }
    #mini { width: 640px; }
    #mini h2 { margin: 0 0 10px; }
    #mini .shot { position: relative; width: 640px; height: 364px; border: 1px solid var(--ink-mid); overflow: hidden; }
    #mini iframe { width: 1280px; height: 728px; border: 0; transform: scale(0.5); transform-origin: 0 0; pointer-events: none; }
    #mini svg { position: absolute; width: 27px; height: 38px; overflow: visible; }
    #mini p { margin: 14px 0 0; font-size: 14px; line-height: 1.5; }
    #menu-info-row, #menu-explain { display: none !important; }`);
  const mini = D().createElement('div');
  mini.id = 'mini';
  mini.innerHTML = `<h2 class="caption">What a round looks like</h2><div class="shot"><iframe tabindex="-1" aria-hidden="true" src="index.html?set=world"></iframe>
    <svg aria-hidden="true" hidden><path d="M0,0L27,25.5L15,28L0,38Z" fill="#141414" stroke="#fff" stroke-width="3" stroke-linejoin="round" transform="scale(.6)"/></svg></div><p></p>`;
  D().querySelector('#menu-preview').append(mini);
  const f = mini.querySelector('iframe');
  const SAMPLE = { world: 'BRA', africa: 'KEN', asia: 'MNG', europe: 'POL', 'north-america': 'MEX', 'south-america': 'PER', oceania: 'PNG', all: 'US-CO' };
  let last = '';
  watch(async () => {
    if (!onMenu()) return;
    mini.querySelector('p').innerHTML = D().querySelector('#menu-explain').innerHTML;
    const [set, scope] = (D().querySelector('#menu-where .pressed')?.dataset.where ?? 'world:world').split(':');
    const pick = (a, d) => D().querySelector(`#menu [data-${a}].pressed`)?.dataset[a] ?? d;
    const layer = pick('what', 'location'), qtype = pick('qtype', 'locate'), mode = pick('mode', 'normal');
    const key = [set, scope, layer, qtype, mode].join();
    if (key === last && f.contentDocument?.body?.dataset.screen === 'game') { f.contentDocument.documentElement.dataset.theme = state.theme; return; }
    last = key;
    const src = `index.html?set=${set}`;
    if (!f.src.endsWith(src)) f.src = src;
    for (let i = 0; i < 400 && f.isConnected && !(f.contentWindow?.geo?.set.id === set); i++) await wait(50);
    if (last !== key || !f.contentWindow?.geo) return;
    const g = f.contentWindow.geo, d = f.contentDocument;
    d.documentElement.dataset.theme = state.theme;
    const all = layer === 'location' && g.set.byId.get(SAMPLE[scope]);
    g.startRound(scope, all ? [all] : null, mode, qtype, layer);
    if (all) {
      const total = D().querySelector('#menu-where .pressed .count')?.textContent;
      const n = [...d.querySelectorAll('#progress *')].reverse().find((e) => !e.children.length && /\d/.test(e.textContent));
      if (n && total) n.textContent = n.textContent.replace(/\d+/, total);
    }
    // The pointer, for a round that is clicked on the map.
    const svg = mini.querySelector('svg'), spot = all && g.map.project(all.anchor);
    const show = Boolean(spot && d.body.dataset.q !== 'name');
    svg.toggleAttribute('hidden', !show);
    if (show) { const r = d.querySelector('#map').getBoundingClientRect(); const [x, y] = spot; svg.style.cssText = `left:${(r.left + x) / 2}px;top:${(r.top + y) / 2}px`; }
  });
}

// ===== a map behind the choices (B and C) =====
function backdrop() {
  css(`#menu-preview { display: none !important; }
    #back-map { position: fixed; inset: 0; width: 100vw; height: 100vh; display: none; }
    body[data-screen="menu"] #back-map { display: block; }`);
  const canvas = Object.assign(D().createElement('canvas'), { id: 'back-map' });
  D().body.prepend(canvas);
  const d3 = window.d3, set = W().geo.set, land = mainShapes(set).features;
  return (lit) => {
    if (set.id !== 'world') return;
    const w = W().innerWidth, h = W().innerHeight, dpr = devicePixelRatio || 1;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const c = canvas.getContext('2d'); c.scale(dpr, dpr);
    const probe = D().body.appendChild(D().createElement('i'));
    const colour = (v) => { probe.style.color = v; return W().getComputedStyle(probe).color; };
    const P = d3.geoEqualEarth().rotate([-10.5, 0]).fitSize([w, h], { type: 'Sphere' });
    const [[x0, y0], [x1, y1]] = d3.geoPath(P).bounds({ type: 'Sphere' });
    P.scale(P.scale() * Math.max(w / (x1 - x0), h / (y1 - y0)) * 0.97).translate([w / 2, h / 2]);
    const path = d3.geoPath(P, c);
    c.beginPath(); path(d3.geoGraticule().step([15, 15])()); c.strokeStyle = colour('var(--map-graticule)'); c.lineWidth = 0.5; c.stroke();
    const plain = colour('var(--map-land)'), on = colour('color-mix(in oklab, var(--look-here) 60%, var(--map-land))');
    c.strokeStyle = colour('var(--map-border)');
    for (const f of land) { c.beginPath(); path(f); c.fillStyle = lit(set.byId.get(f.id)) ? on : plain; c.fill(); c.stroke(); }
    probe.remove();
  };
}
const inScope = (where) => { const [s, sc] = where.split(':'); return (p) => (s === 'us' ? p?.id === 'USA' : p?.askable && (sc === 'world' || p.region === sc)); };

// ===== B: the menu in the middle =====
function middle() {
  css(`#menu:not([hidden]) { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 720px; z-index: 6; overflow: visible;
      background: var(--paper); border: 1px solid var(--ink-mid); padding: 26px 30px 22px;
      display: grid; grid-template-columns: 1fr 1fr; gap: 0 40px; grid-template-rows: auto auto 1fr auto; }
    #menu-title { grid-column: 1 / -1; font-size: 40px; margin-bottom: 24px; }
    #menu .step:nth-of-type(1) { grid-column: 1; grid-row: 2; }
    #menu .step:nth-of-type(3) { grid-column: 1; grid-row: 3; }
    #menu .step:nth-of-type(2) { grid-column: 2; grid-row: 2 / 4; }
    #menu-lower { grid-column: 1 / -1; padding-top: 8px; }
    #menu .seg { width: 100%; } #menu .pair { width: 100%; } #menu .seg button { flex: 1; text-align: center; padding: 8px; }`);
  const draw = backdrop();
  watch(() => { if (onMenu()) draw(inScope(D().querySelector('#menu-where .pressed')?.dataset.where ?? 'world:world')); });
}

// ===== C: pick, pick, pick, playing =====
function steps() {
  css(`#menu { display: none !important; }
    #steps { position: fixed; left: 28px; bottom: max(32px, 5vh); z-index: 6; display: none; text-shadow: 0 0 2px var(--paper), 0 0 5px var(--paper), 0 0 9px var(--paper), 0 0 14px var(--paper); }
    body[data-screen="menu"] #steps { display: block; }
    #steps .path { display: flex; gap: 12px; align-items: baseline; font: 44px/1 var(--font-big); margin: 0 0 26px; min-height: 44px; }
    #steps .path button { font: inherit; border: 0; padding: 0; background: none; color: var(--ink); }
    #steps .path button:hover { background: none; color: var(--look-here); }
    #steps .path .ask { color: var(--ink-mid); }
    #steps .opt { display: flex; align-items: baseline; gap: 14px; border: 0; background: none; color: var(--ink); padding: 4px 12px 4px 0; font-size: 26px; line-height: 1.15; }
    #steps .opt:hover, #steps .opt:focus-visible { background: none; color: var(--look-here); }
    #steps .opt .no { width: 20px; font: 13px/1 var(--font-big); color: var(--ink-mid); }
    #steps .opt small { font-size: 14px; color: var(--ink-mid); }
    #steps .hows { display: flex; gap: 56px; }
    #steps .hows h3 { margin: 0 0 6px; font-size: 13px; color: var(--ink-mid); font-weight: normal; }`);
  const draw = backdrop();
  const box = Object.assign(D().createElement('div'), { id: 'steps' });
  D().body.append(box);
  const q = (s) => D().querySelector(s), qa = (s) => [...D().querySelectorAll(s)];
  const picked = {};
  let step = 0;
  const words = (b) => (b.querySelector('.nm, .dd-name') ?? b).textContent;
  const pressed = () => q('#menu-where .pressed')?.dataset.where ?? 'world:world';
  function option(label, small, act, i, lit) {
    const b = D().createElement('button');
    b.className = 'opt';
    b.innerHTML = `<span class="no">${String(i + 1).padStart(2, '0')}</span><span>${label}</span><small>${small}</small>`;
    b.onclick = act;
    if (lit) { b.onmouseenter = b.onfocus = () => draw(lit); b.onmouseleave = () => draw(() => false); }
    return b;
  }
  function start() { q('#menu-play').click(); }
  function render() {
    const path = D().createElement('div');
    path.className = 'path';
    ['what', 'where'].slice(0, step).forEach((k, i) => {
      path.append(Object.assign(D().createElement('button'), { textContent: picked[k], title: 'Change this', onclick: () => { step = i; render(); } }), Object.assign(D().createElement('span'), { className: 'ask', textContent: '/' }));
    });
    path.append(Object.assign(D().createElement('span'), { className: 'ask', textContent: ['What?', 'Where?', 'How?'][step] }));
    const list = D().createElement('div');
    let n = 0;
    if (step === 0) {
      qa('#menu-what-list [data-what]').forEach((b) => {
        const id = b.dataset.what, name = words(b);
        list.append(option(name, '', () => { q(`#menu-what-list [data-what="${id}"]`).click(); picked.what = name; step = 1; render(); }, n++));
      });
    } else if (step === 1) {
      const na = q('[data-where="world:north-america"]');
      if (!q('[data-where^="us:"]')) na?.querySelector('.chev')?.dispatchEvent(new (W().MouseEvent)('click', { bubbles: true }));
      qa('#menu-where [data-where]').filter((b) => !b.classList.contains('unavail')).forEach((b) => {
        const id = b.dataset.where, name = words(b);
        list.append(option(name, b.querySelector('.count').textContent, () => { q(`[data-where="${id}"]:not(.pressed)`)?.click(); picked.where = name; step = 2; render(); }, n++, inScope(id)));
      });
    } else {
      list.className = 'hows';
      const kinds = q('#menu-q').hidden ? [null] : qa('#menu-qtype button').map((b) => [b.dataset.qtype, b.textContent]);
      const levels = q('#menu-m').hidden ? [null] : qa('#menu-mode button').map((b) => [b.dataset.mode, b.textContent]);
      for (const k of kinds) {
        const col = D().createElement('div');
        if (k && levels[0]) col.append(Object.assign(D().createElement('h3'), { textContent: k[1] }));
        for (const l of levels) {
          col.append(option(l?.[1] ?? k?.[1] ?? 'Start', '', () => {
            if (k) q(`#menu-qtype [data-qtype="${k[0]}"]`).click();
            if (l) q(`#menu-mode [data-mode="${l[0]}"]`).click();
            start();
          }, n++));
        }
        list.append(col);
      }
    }
    box.replaceChildren(path, list);
    draw(step === 2 ? inScope(pressed()) : () => false);
  }
  D().addEventListener('keydown', (e) => {
    if (!onMenu()) return;
    const opts = [...box.querySelectorAll('.opt')];
    if (/^[1-9]$/.test(e.key)) opts[e.key - 1]?.click();
    else if (e.key === 'Escape' && step) { step -= 1; render(); }
  });
  let was = true;
  watch(() => { const now = onMenu(); if (now && !was) { step = 0; render(); } was = now; });
  redraw = render;
  render();
}

// ===== the section menu, over the real pages =====
const SECTIONS = [['Home', 'home.html'], ['Play', 'index.html'], ['Stats', 'stats.html'], ['Settings', null], ['Info', 'info.html']];
function sectionMenu(file) {
  // The small links it replaces.
  css('#menu-foot > button, #back, .info-back { display: none !important; } #c-tabs { padding-right: 100px !important; }');
  if (file === 'home.html') return;   // the start page is the list already
  const items = () => SECTIONS.map(([name, to], i) => {
    const b = document.createElement('button');
    b.className = 'nav-item' + (to === file ? ' here' : '');
    b.innerHTML = `<span class="no">${String(i).padStart(2, '0')}</span><span class="name">${name}</span>`;
    b.onclick = () => (to ? go(to) : settings());
    return b;
  });
  function settings() {
    over.querySelector('.themes')?.remove();
    const box = Object.assign(document.createElement('div'), { className: 'themes', innerHTML: '<p>Settings open here, as they do on the start page.</p>' });
    over.append(box);
  }
  if (state.option === 'C') {
    $('#stage').classList.add('edge');
    const nav = Object.assign(document.createElement('nav'), { className: 'edge-nav' });
    nav.append(...items());
    over.append(nav);
    const sync = () => { const off = D().body.dataset.screen === 'game'; nav.hidden = off; $('#stage').classList.toggle('edge', !off); };
    new (W().MutationObserver)(sync).observe(D().body, { attributes: true, attributeFilter: ['data-screen'] });
    return;
  }
  const btn = Object.assign(document.createElement('button'), { className: 'nav-btn', innerHTML: '<span class="bars"></span>Menu' });
  btn.setAttribute('aria-expanded', 'false');
  let sheet = null;
  const toggle = () => {
    if (sheet) { sheet.remove(); over.querySelector('.themes')?.remove(); sheet = null; } else {
      sheet = document.createElement('div');
      if (state.option === 'A') { sheet.className = 'drop'; sheet.append(...items()); }
      else {
        sheet.className = 'cover';
        const bl = Object.assign(document.createElement('div'), { className: 'bl', innerHTML: '<h1>Atlas Cognita</h1>' });
        bl.append(...items());
        sheet.append(bl);
        sheet.onclick = (e) => { if (e.target === sheet) toggle(); };
      }
      over.append(sheet);
    }
    btn.setAttribute('aria-expanded', String(Boolean(sheet)));
    btn.lastChild.textContent = sheet ? 'Close' : 'Menu';
  };
  btn.onclick = toggle;
  over.append(btn);
  const inRound = () => D().body.dataset.screen === 'game';
  const esc = (e) => { if (e.key === 'Escape' && !inRound()) toggle(); };
  D().addEventListener('keydown', esc);
  document.onkeydown = esc;
  D().addEventListener('pointerdown', () => { if (sheet) toggle(); });
  new (W().MutationObserver)(() => { btn.hidden = inRound(); if (sheet && inRound()) toggle(); }).observe(D().body, { attributes: true, attributeFilter: ['data-screen'] });
}

show();
window.sketch = { state, show, go };
