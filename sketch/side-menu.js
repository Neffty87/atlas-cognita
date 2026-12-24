// Mock-up (sketch/side-menu.html): symbols, menu size, mouse and label, drawn
// on the real menu in a frame. The address keeps the picks
// (#symbols=pixel&size=large&mouse=windows).

const $ = (s) => document.querySelector(s);
const IDS = ['home', 'play', 'stats', 'settings', 'info'];
const svg = (inner, box = 22, attrs = '') => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true" ${attrs}>${inner}</svg>`;
const line = (w, cap = 'butt') => (d) => svg(d, 22, `fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="${cap === 'round' ? 'round' : 'miter'}"`);

// Pixel symbols: rows of # on a 11 x 11 grid, like the title's letters.
const pixel = (rows) => svg(rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `<path d="M${x} ${y}h1v1h-1z"/>` : ''))).join(''), 11, 'fill="currentColor" shape-rendering="crispEdges"');

const now = {
  home: '<path d="M3 11 11 4l8 7M5.5 9.5V18h11V9.5M9.5 18v-5h3v5"/>',
  play: '<path d="M6 4v14l12-7z"/>',
  stats: '<path d="M3 18.5h16M5.5 15.5v-5M9.2 15.5V5M12.8 15.5V8.5M16.5 15.5v-3"/>',
  settings: '<path d="M3 6h9M16 6h3M3 11h2M9 11h10M3 16h7M14 16h5"/><circle cx="14" cy="6" r="2"/><circle cx="7" cy="11" r="2"/><circle cx="12" cy="16" r="2"/>',
  info: '<circle cx="11" cy="11" r="8"/><path d="M11 10v5.2M11 6.6v1.2"/>',
};
const bold = {
  home: '<path d="M4 10v8h14v-8M2 11.5 11 4l9 7.5"/>',
  play: '<path d="M6 4.5v13L17.5 11z"/>',
  stats: '<path d="M5 18v-6M11 18V4M17 18V9"/>',
  settings: '<path d="M3 7h16M3 15h16M8 4v6M14 12v6"/>',
  info: '<path d="M11 9.5V18M11 4v3M7.5 18h7M8 9.5h3"/>',
};
const solid = {
  home: '<path d="M11 3 2 11h2.5v8h5v-5h3v5h5v-8H20z"/>',
  play: '<path d="M5 3v16l14-8z"/>',
  stats: '<path d="M3 11h4v8H3zM9 3h4v16H9zM15 8h4v11h-4z"/>',
  settings: '<path d="M2 5h9.2a3 3 0 0 1 5.6 0H20v2h-3.2a3 3 0 0 1-5.6 0H2zM2 15h3.2a3 3 0 0 1 5.6 0H20v2h-9.2a3 3 0 0 1-5.6 0H2z"/>',
  info: '<path fill-rule="evenodd" d="M11 2a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.8 6h2.4v2.4H9.8zM9.8 9.8h2.4V16H9.8z"/>',
};
const pixels = {
  home: ['.....#.....', '....###....', '...##.##...', '..##...##..', '.##.....##.', '##.......##', '.#.......#.', '.#..###..#.', '.#..#.#..#.', '.#..#.#..#.', '.####.####.'],
  play: ['..##.......', '..####.....', '..#####....', '..#######..', '..########.', '..#########', '..########.', '..#######..', '..#####....', '..####.....', '..##.......'],
  stats: ['...........', '.....##....', '.....##....', '.....##....', '.....##.##.', '.....##.##.', '..##.##.##.', '..##.##.##.', '..##.##.##.', '...........', '###########'],
  settings: ['...........', '......###..', '#######.###', '......###..', '...........', '...........', '...........', '..###......', '###.#######', '..###......', '...........'],
  info: ['...#####...', '..#.....#..', '.#...#...#.', '#.........#', '#...##....#', '#....#....#', '#....#....#', '#...###...#', '.#.......#.', '..#.....#..', '...#####...'],
};
// Things from an atlas: a globe, a pin, a section through hills, a scale bar, a map's key.
const atlas = {
  home: '<circle cx="11" cy="11" r="8"/><path d="M3 11h16M11 3c-5 5-5 11 0 16M11 3c5 5 5 11 0 16"/>',
  play: '<path d="M11 19.5C7 14.5 5 11.8 5 9a6 6 0 0 1 12 0c0 2.800-2 5.500-6 10.500z"/><circle cx="11" cy="9" r="2"/>',
  stats: '<path d="M2.500 18.500h17M2.500 15.500 7 9l3 3.500L14.500 5l5 10.500"/>',
  settings: '<path d="M2.500 8.500h17v5h-17zM8.200 8.500v5M13.800 8.500v5"/><path d="M8.200 11h5.600" stroke-width="5"/>',
  info: '<path d="M4 3.500h14v15H4zM7 8h2M7 11h2M7 14h2M11.500 8H15M11.500 11H15M11.500 14H15"/>',
};
const each = (set, draw) => Object.fromEntries(IDS.map((id) => [id, draw(set[id])]));
const SYMBOLS = [
  { id: 'now', name: 'Now', icons: each(now, line(1.6)) },
  { id: 'bold', name: 'A Heavy line', icons: each(bold, line(2.6)) },
  { id: 'solid', name: 'B Solid', icons: each(solid, (d) => svg(d, 22, 'fill="currentColor"')) },
  { id: 'pixel', name: 'C Pixel', icons: each(pixels, pixel) },
  { id: 'atlas', name: 'D From an atlas', icons: each(atlas, line(1.6, 'round')) },
];
// strip, open: widths; icon, row, text: px
const SIZES = [
  { id: 'small', name: 'Small', strip: 44, open: 160, icon: 18, row: 38, text: 14 },
  { id: 'now', name: 'Now', strip: 56, open: 200, icon: 22, row: 48, text: 16 },
  { id: 'large', name: 'Large', strip: 72, open: 250, icon: 30, row: 64, text: 20 },
  { id: 'huge', name: 'Largest', strip: 92, open: 310, icon: 40, row: 84, text: 26 },
];
// The Windows arrow at its usual size (12 x 19 px; our own drawing of its outline).
const WIN = '<svg width="13" height="20" viewBox="0 0 13 20"><path d="M.7 1v15.300l3.700-3.500 2.300 5.500 2.300-1-2.300-5.300h5z" fill="#fff" stroke="#000" stroke-width="1"/></svg>';
const BIG = '<svg width="28" height="38" viewBox="0 0 28 38"><path d="M0 0 28 25 15.700 27.700 0 38z" fill="#fff"/><path d="M2.500 5 23 24.300 14.300 25.800 2.500 33z" fill="#222"/></svg>';
const MICE = [
  { id: 'now', name: 'Now', ptr: BIG, dx: 0 },
  { id: 'moved', name: 'A Label moved', ptr: BIG, dx: 16 },
  { id: 'windows', name: 'B Windows mouse', ptr: WIN, dx: 0 },
];

const params = new URLSearchParams(location.hash.slice(1));
const pick = {
  symbols: params.get('symbols') ?? 'now', size: params.get('size') ?? 'now', mouse: params.get('mouse') ?? 'now',
};
const chosen = (list, id) => list.find((o) => o.id === id) ?? list[0];

function cards(box, list, key, pic) {
  $(box).replaceChildren(...list.map((o) => {
    const b = document.createElement('button');
    b.className = 'card';
    b.dataset.id = o.id;
    b.innerHTML = `${pic(o)}<span>${o.name}</span>`;
    b.onclick = () => { pick[key] = o.id; apply(); };
    return b;
  }));
}
cards('#symbols', SYMBOLS, 'symbols', (o) => `<span class="icons">${IDS.map((id) => o.icons[id]).join('')}</span>`);
cards('#sizes', SIZES, 'size', (o) => `<span class="sizes-pic"><i style="width:${o.strip / 2}px"></i></span>`);
cards('#mice', MICE, 'mouse', (o) => `<span class="mouse-pic"><span class="tag" style="left:${8 + 16 + o.dx}px;top:18px">France</span><span class="ptr">${o.ptr}</span></span>`);

function style(doc, css) {
  let el = doc.getElementById('mock');
  if (!el) { el = doc.createElement('style'); el.id = 'mock'; doc.head.append(el); }
  el.textContent = css;
}
function apply() {
  for (const [box, key] of [['#symbols', 'symbols'], ['#sizes', 'size'], ['#mice', 'mouse']]) {
    for (const b of document.querySelectorAll(`${box} .card`)) b.classList.toggle('on', b.dataset.id === pick[key]);
  }
  history.replaceState(null, '', '#' + new URLSearchParams(pick));
  const doc = $('#live').contentDocument, side = doc?.querySelector('#side');
  if (!side) return;
  const s = chosen(SYMBOLS, pick.symbols), z = chosen(SIZES, pick.size), m = chosen(MICE, pick.mouse);
  for (const a of side.querySelectorAll('a')) a.querySelector('svg').outerHTML = s.icons[a.dataset.section];
  style(doc, `
    body:has(> #side) { padding-left: ${z.strip}px; }
    body[data-screen="game"]:has(> #side) { padding-left: 0; }
    #side { width: ${z.strip}px; }
    #side:is(:hover, :has(:focus-visible)) { width: ${z.open}px; }
    #side a { height: ${z.row}px; padding-left: ${(z.strip - z.icon) / 2}px; gap: ${(z.strip - z.icon) / 2}px; font-size: ${z.text}px; }
    #side svg { width: ${z.icon}px; height: ${z.icon}px; }`);
  for (const f of doc.querySelectorAll('.shot iframe')) {
    if (!f.contentDocument?.head) continue;
    style(f.contentDocument, `
      #cursor-box { margin-left: ${m.dx}px; }
      ${m.id === 'windows' ? `#ex-pointer { width: 13px; height: 20px; clip-path: none; background: url('data:image/svg+xml,${encodeURIComponent(WIN.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')).replace(/'/g, '%27')}') no-repeat; } #ex-pointer::after { display: none; }` : ''}`);
  }
}
// The frame loads, and its example a moment later (another one for another map).
$('#live').onload = apply;
setInterval(() => {
  const doc = $('#live').contentDocument;
  if (!doc?.querySelector('#side')) return;
  if (!doc.getElementById('mock') || [...doc.querySelectorAll('.shot iframe')].some((f) => f.contentDocument?.head && !f.contentDocument.getElementById('mock'))) apply();
}, 300);
apply();
