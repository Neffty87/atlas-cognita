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

// Sizes (Tyler, 2026-11-23: flags never tiny, a cap on their size, at most
// 8 columns on any screen, the same gaps always; the numbers are the builder's).
export const BOARD_SETTINGS = {
  gapPx: 18,         // between cells, always
  cellRatio: 1.5,    // a cell's width / height (flags are fitted inside)
  minCellPx: 140,    // a cell is never narrower: the board scrolls instead
  maxCellPx: 210,    // nor wider, however few flags there are
  maxCols: 8,        // on any screen
  shape: 1.6,        // a grid that fits on the page: its width / height aims for this
  bigShare: 0.6,     // the typing flag's largest share of the board's width / height
  bigMaxPx: 520,     // and its largest width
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
    // The frame hugs the flag, so the review's corner (app.css) sits on it.
    const frame = document.createElement('span');
    frame.className = 'flag-frame';
    const mark = document.createElement('span');
    mark.className = 'flag-mark';   // the review's tick or cross, drawn in app.css
    frame.append(img(id), mark);
    box.append(frame);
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

  // Grid, when every flag fits on the page at minCellPx or more: the biggest
  // cells (up to maxCellPx) any column count up to maxCols allows, and of the
  // counts that give (nearly) that size, the one whose whole grid is closest
  // to `shape`, so a few flags make a block, not a line. It's centred on the
  // board (app.css), the last row too. When they don't fit: as many columns
  // as fit at minCellPx (at most maxCols), as wide as the board allows up to
  // maxCellPx, and the board scrolls. The gaps are gapPx either way.
  // One: the flag as big as bigShare allows at its own shape, up to bigMaxPx.
  function gridLayout(n, W, H) {
    const s = BOARD_SETTINGS, g = s.gapPx;
    const most = Math.max(1, Math.min(s.maxCols, n));
    const rowsOf = (cols) => Math.ceil(n / cols);
    const sizeFor = (cols) => Math.min(s.maxCellPx, (W - (cols - 1) * g) / cols,
                                       ((H - (rowsOf(cols) - 1) * g) / rowsOf(cols)) * s.cellRatio);
    const counts = Array.from({ length: most }, (_, i) => i + 1);
    const best = Math.max(...counts.map(sizeFor));
    if (best >= s.minCellPx) {
      const off = (cols) => {
        const w = sizeFor(cols), rows = rowsOf(cols);
        return Math.abs(Math.log((cols * w + (cols - 1) * g) / (rows * (w / s.cellRatio) + (rows - 1) * g) / s.shape));
      };
      const cols = counts.filter((c) => sizeFor(c) >= best * 0.97).reduce((a, b) => (off(b) < off(a) ? b : a));
      return { cols, w: sizeFor(cols), scrolls: false };
    }
    const cols = Math.max(1, Math.min(most, Math.floor((W + g) / (s.minCellPx + g))));
    return { cols, w: Math.max(Math.min(s.maxCellPx, (W - (cols - 1) * g) / cols), Math.min(s.minCellPx, W)), scrolls: true };
  }

  // again: whether a scrollbar coming or going may fit it once more (only
  // once: a scrollbar that a refit takes away again would go round for ever).
  function fit(again = true) {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    const s = BOARD_SETTINGS;
    if (view === 'grid') {
      const { cols, w: cw } = gridLayout(cells.size, W, H);
      const w = Math.floor(cw), h = Math.floor(cw / s.cellRatio);
      const g = el.querySelector('.flag-grid');
      g.style.width = cols * w + (cols - 1) * s.gapPx + 'px';
      g.style.gap = s.gapPx + 'px';
      el.style.setProperty('--cell-w', w + 'px');
      el.style.setProperty('--cell-h', h + 'px');
      // Each flag at its own shape, as big as its cell allows.
      for (const [id, c] of cells) {
        const r = flagOf(set, id).ratio;
        const iw = Math.min(w, h * r);
        const i = c.querySelector('img');
        i.style.width = Math.floor(iw) + 'px';
        i.style.height = Math.floor(iw / r) + 'px';
      }
      // A scrollbar just appeared (or went): fit again to the width left.
      if (again && el.clientWidth !== W) fit(false);
    } else if (view === 'one') {
      const figs = [...el.querySelectorAll('.flag-one figure')];
      const share = figs.length > 1 ? s.bigShare / 1.6 : s.bigShare;
      for (const f of figs) {
        const ratio = flagOf(set, f.dataset.id).ratio;
        const small = f.classList.contains('flag-other') ? 0.6 : 1;
        const w = Math.min(W * share, H * s.bigShare * ratio, s.bigMaxPx) * small;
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

  new ResizeObserver(() => fit()).observe(el);

  return {
    grid, one, compare, nameShown, fit, mark, unmark, flash, scrollTo, clear, gridLayout,
    onPick(fn) { pick = fn; },
    get view() { return view; },
    cellOf: (id) => cells.get(id) ?? null,
  };
}
