// Small helpers shared by the stats page's scripts (stats-page.js and
// stats-layout.js): building elements, and the number formats they share.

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
