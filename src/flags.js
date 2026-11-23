// The flag board: what flags rounds show in place of the map (Tyler,
// 2026-11-22: Seterra's two flag modes, neither using the map). No rules
// here: main.js says what to show and hands clicks to the game.
//
//   grid(ids)       every flag in ids, in that order, as same-sized cells,
//                   each flag at its true shape inside (data/sets/<set>/
//                   layers/flag.json gives the ratio). Never smaller than
//                   minCellPx (Tyler, 2026-11-23: tiny flags make the game
//                   harder in the wrong way): the board scrolls instead. No names, so hovering
//                   gives nothing away; a cell's name shows while it has the
//                   'named' mark (a wrong click), and on the end screen.
//   one(id)         one big flag (typing): you name its country.
//   compare(id, name, shownName)
//                   beside the big flag, another country's flag with its
//                   name (what was typed); shownName names the big one too
//                   (only once the answer is shown).
// Marks are classes on a cell (tint-1/2/3/miss, off, reveal, wrong,
// named), like the map's. Looks are placeholders (Tyler's call).

import { flagOf } from './sets.js';

export const BOARD_SETTINGS = {
  gapPx: 18,         // between cells
  cellRatio: 1.5,    // a cell's width / height (flags are fitted inside)
  minCellPx: 120,    // a cell is never narrower: the board scrolls instead
  maxCellPx: 180,
  bigShare: 0.6,     // the typing flag's largest share of the board's width / height
};

export function createFlagBoard(el, set) {
  const cells = new Map();   // id -> the cell element
  let pick = () => {};
  let view = null;           // 'grid' | 'one' | null

  function img(id) {
    const f = flagOf(set, id);
    const i = document.createElement('img');
    i.src = f.url;
    i.alt = '';              // the name would give it away
    i.draggable = false;
    i.style.aspectRatio = String(f.ratio);
    return i;
  }

  function cell(id) {
    const b = document.createElement('button');
    b.className = 'flag-cell';
    b.dataset.id = id;
    b.tabIndex = -1;         // clicked with the mouse; the keys are the bar's
    const box = document.createElement('span');
    box.className = 'flag-box';
    box.append(img(id));
    const name = document.createElement('span');
    name.className = 'flag-name';
    name.textContent = set.byId.get(id)?.name ?? id;
    b.append(box, name);
    b.addEventListener('click', () => pick(id));
    return b;
  }

  function grid(ids) {
    view = 'grid';
    el.dataset.view = 'grid';
    cells.clear();
    const g = document.createElement('div');
    g.className = 'flag-grid';
    for (const id of ids) {
      const c = cell(id);
      cells.set(id, c);
      g.append(c);
    }
    el.replaceChildren(g);
    fit();
  }

  function one(id) {
    view = 'one';
    el.dataset.view = 'one';
    cells.clear();
    const wrap = document.createElement('div');
    wrap.className = 'flag-one';
    const big = document.createElement('figure');
    big.className = 'flag-big';
    big.dataset.id = id;
    big.append(img(id), Object.assign(document.createElement('figcaption'), { textContent: '' }));
    wrap.append(big);
    el.replaceChildren(wrap);
    fit();
  }

  function compare(id, name, shownName = null) {
    const wrap = el.querySelector('.flag-one');
    if (!wrap) return;
    wrap.querySelector('.flag-other')?.remove();
    if (shownName !== null) wrap.querySelector('.flag-big figcaption').textContent = shownName;
    if (!id) return fit();
    const other = document.createElement('figure');
    other.className = 'flag-other';
    other.dataset.id = id;
    other.append(img(id), Object.assign(document.createElement('figcaption'), { textContent: name }));
    wrap.append(other);
    fit();
  }

  // Name the big flag (the answer is shown), keeping what's beside it.
  function nameShown(name) {
    const c = el.querySelector('.flag-big figcaption');
    if (c) c.textContent = name;
  }

  // Grid: the most columns-and-rows that fill the board with the biggest
  // cells; below minCellPx the cells stay that size and the board scrolls.
  // One: the flag as big as bigShare allows at its own shape.
  function fit() {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    const s = BOARD_SETTINGS;
    if (view === 'grid') {
      const n = cells.size || 1;
      let best = { w: 0, cols: 1 };
      for (let cols = 1; cols <= n; cols++) {
        const rows = Math.ceil(n / cols);
        const w = Math.min((W - (cols - 1) * s.gapPx) / cols, ((H - (rows - 1) * s.gapPx) / rows) * s.cellRatio, s.maxCellPx);
        if (w > best.w) best = { w, cols };
      }
      let { w, cols } = best;
      if (w < s.minCellPx) {
        w = s.minCellPx;
        cols = Math.max(1, Math.floor((W + s.gapPx) / (w + s.gapPx)));
      }
      const g = el.querySelector('.flag-grid');
      g.style.gridTemplateColumns = `repeat(${cols}, ${Math.floor(w)}px)`;
      g.style.gap = s.gapPx + 'px';
      el.style.setProperty('--cell-h', Math.floor(w / s.cellRatio) + 'px');
    } else if (view === 'one') {
      const figs = [...el.querySelectorAll('.flag-one figure')];
      const share = figs.length > 1 ? s.bigShare / 1.6 : s.bigShare;
      for (const f of figs) {
        const ratio = flagOf(set, f.dataset.id).ratio;
        const small = f.classList.contains('flag-other') ? 0.6 : 1;
        const w = Math.min(W * share, H * s.bigShare * ratio) * small;
        f.querySelector('img').style.width = Math.floor(w) + 'px';
      }
    }
  }

  const timers = new Map();
  function mark(id, cls) { cells.get(id)?.classList.add(cls); }
  function unmark(id, cls) { cells.get(id)?.classList.remove(cls); }
  // A mark for a moment (a wrong click: red, with its name).
  function flash(id, classes, ms) {
    const c = cells.get(id);
    if (!c) return;
    clearTimeout(timers.get(id));
    for (const cls of classes) { c.classList.remove(cls); void c.offsetWidth; c.classList.add(cls); }
    timers.set(id, setTimeout(() => { for (const cls of classes) c.classList.remove(cls); }, ms));
  }
  function scrollTo(id) {
    cells.get(id)?.scrollIntoView({ block: 'nearest' });
  }
  function clear() {
    view = null;
    delete el.dataset.view;
    cells.clear();
    el.replaceChildren();
  }

  new ResizeObserver(fit).observe(el);

  return {
    grid, one, compare, nameShown, fit, mark, unmark, flash, scrollTo, clear,
    onPick(fn) { pick = fn; },
    get view() { return view; },
    cellOf: (id) => cells.get(id) ?? null,
  };
}
