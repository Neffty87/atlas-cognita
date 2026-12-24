// Mock-up (sketch/side-menu.html): the house, the arrow, the other three, and
// the line's weight, drawn on the real menu in a frame. The address keeps the
// picks (#house=a&arrow=a&rest=now&line=now).

const $ = (s) => document.querySelector(s);
const NOW = {
  stats: '<path d="M3 18.5h16M5.5 15.5v-5M9.2 15.5V5M12.8 15.5V8.5M16.5 15.5v-3"/>',
  settings: '<path d="M3 6h9M16 6h3M3 11h2M9 11h10M3 16h7M14 16h5"/><circle cx="14" cy="6" r="2"/><circle cx="7" cy="11" r="2"/><circle cx="12" cy="16" r="2"/>',
  info: '<circle cx="11" cy="11" r="8"/><path d="M11 10v5.2M11 6.6v1.2"/>',
};
const GROUPS = [
  { key: 'house', title: 'House', options: [
    { id: 'now', name: 'Now', icons: { home: '<path d="M3 11 11 4l8 7M5.5 9.5V18h11V9.5M9.5 18v-5h3v5"/>' } },
    { id: 'a', name: 'A', icons: { home: '<path d="M4 9.8 11 4l7 5.8V18.2H4z"/>' } },
    { id: 'b', name: 'B', icons: { home: '<path d="M2.8 11 11 4.2 19.2 11M5.4 9.2v9h11.2v-9"/>' } },
    { id: 'c', name: 'C', icons: { home: '<path d="M4 10.6c0-.6.3-1.1.7-1.5l5.2-4.4c.6-.5 1.5-.5 2.2 0l5.2 4.4c.4.4.7.9.7 1.5v5.8c0 1-.8 1.8-1.8 1.8H5.8c-1 0-1.8-.8-1.8-1.8z"/>' } },
  ] },
  { key: 'arrow', title: 'Arrow', options: [
    { id: 'now', name: 'Now', icons: { play: '<path d="M6 4v14l12-7z" stroke-linejoin="miter"/>' } },
    { id: 'a', name: 'A', icons: { play: '<path d="M6.5 5.7c0-1.1 1.2-1.8 2.1-1.2l8 5.3c.8.6.8 1.8 0 2.4l-8 5.3c-.9.6-2.1-.1-2.1-1.2z"/>' } },
    { id: 'b', name: 'B', icons: { play: '<path d="M7.5 4v14l8.8-7z"/>' } },
    { id: 'c', name: 'C', icons: { play: '<circle cx="11" cy="11" r="8"/><path d="M9.2 7.9v6.2l5-3.1z"/>' } },
    { id: 'd', name: 'D', icons: { play: '<path d="M8 4.5 14.5 11 8 17.5"/>' } },
  ] },
  { key: 'rest', title: 'The other three', options: [
    { id: 'now', name: 'Now', icons: NOW },
    { id: 'a', name: 'A Simpler', icons: {
      stats: '<path d="M5 18v-5.5M11 18V4M17 18V9"/>',
      settings: '<path d="M3 7.5h9M16.5 7.5H19M3 14.5h2.5M10 14.5h9"/><circle cx="14.2" cy="7.5" r="2.2"/><circle cx="7.8" cy="14.5" r="2.2"/>',
      info: NOW.info,
    } },
  ] },
  { key: 'line', title: 'Line', options: [
    { id: 'now', name: 'Now', width: 1.6 },
    { id: 'thin', name: 'Thinner', width: 1.2 },
  ] },
];
const params = new URLSearchParams(location.hash.slice(1));
const pick = Object.fromEntries(GROUPS.map((g) => [g.key, params.get(g.key) ?? 'now']));
const chosen = (key) => { const o = GROUPS.find((g) => g.key === key).options; return o.find((x) => x.id === pick[key]) ?? o[0]; };
const svg = (d, w = chosen('line').width) =>
  `<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

function draw() {
  $('header').replaceChildren(...GROUPS.map((g) => {
    const box = document.createElement('div');
    box.innerHTML = `<h2 class="caption">${g.title}</h2><div class="cards"></div>`;
    for (const o of g.options) {
      const b = document.createElement('button');
      b.className = 'card' + (o.id === pick[g.key] ? ' on' : '');
      b.dataset.pick = `${g.key}-${o.id}`;
      const icons = o.icons ? Object.values(o.icons).map((d) => svg(d)) : [svg(NOW.info, o.width)];
      b.innerHTML = `<span class="icons${icons.length > 1 ? ' three' : ''}">${icons.join('')}</span><span>${o.name}</span>`;
      b.onclick = () => { pick[g.key] = o.id; draw(); };
      box.lastChild.append(b);
    }
    return box;
  }));
  history.replaceState(null, '', '#' + new URLSearchParams(pick));
  const side = $('#live').contentDocument?.querySelector('#side');
  if (!side) return;
  const icons = Object.assign({}, chosen('house').icons, chosen('arrow').icons, chosen('rest').icons);
  for (const a of side.querySelectorAll('a')) a.querySelector('svg').outerHTML = svg(icons[a.dataset.section]);
}
$('#live').onload = draw;
draw();
