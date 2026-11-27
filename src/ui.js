// Small helpers shared by the pages' scripts: building elements, escaping
// text for HTML, the number formats the stats page uses, and the page
// attributes a round is drawn by.

// el('p', { class: 'note', onclick: fn }, 'text', child, [more]): attributes
// that are null, undefined or false are left out; true is an empty one.
export function el(tag, attrs = {}, ...kids) {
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

export const pct = (r) => (r === null || r === undefined ? '–' : Math.round(r * 100) + '%');
export const secs = (ms) => (ms === null || ms === undefined ? '–' : (ms / 1000).toFixed(1) + ' s');
export const num = (n) => n.toLocaleString();

// Text for an HTML string: names come from the data, which may hold & or <.
export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const capitalise = (w) => w.charAt(0).toUpperCase() + w.slice(1);

// The chevron the dropdowns and the menu's tree use (app.css turns it).
export const CHEVRON = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"><path d="M6 3.5 10.5 8 6 12.5"/></svg>';

// The page attributes app.css and tokens.css draw a round by: data-map="plain"
// (no borders), data-layer (not countries), data-points="hidden" and
// body[data-q="name"] (typing). main.js sets them for a round and its end
// screen, the menu for its preview, so the preview draws as in play; no
// argument clears them.
export function setRoundLook({ layer = 'location', typed = false, plain = false, hidePoints = false } = {}) {
  const root = document.documentElement;
  const put = (el, name, value) => { if (value) el.dataset[name] = value; else delete el.dataset[name]; };
  put(root, 'map', plain && 'plain');
  put(root, 'layer', layer !== 'location' && layer);
  put(root, 'points', hidePoints && 'hidden');
  put(document.body, 'q', typed && 'name');
}
