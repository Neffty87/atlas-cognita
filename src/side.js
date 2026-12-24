// The section menu (Tyler, 2026-12-23): a thin strip at the left edge of every
// page but the start page, a symbol for each section; the mouse on it (or Tab)
// opens it over the page to show their names. Hidden during a round. Its
// looks are in app.css (#side).

import { loadSettings, applySettings } from './settings.js';

// Thin and simple (Tyler's picks, 2026-12-23, sketch/side-menu.html).
const ICONS = {
  home: '<path d="M2.8 11 11 4.2 19.2 11M5.4 9.2v9h11.2v-9"/>',
  play: '<path d="M6.5 5.7c0-1.1 1.2-1.8 2.1-1.2l8 5.3c.8.6.8 1.8 0 2.4l-8 5.3c-.9.6-2.1-.1-2.1-1.2z"/>',
  stats: '<path d="M5 18v-5.5M11 18V4M17 18V9"/>',
  settings: '<path d="M3 7.5h9M16.5 7.5H19M3 14.5h2.5M10 14.5h9"/><circle cx="14.2" cy="7.5" r="2.2"/><circle cx="7.8" cy="14.5" r="2.2"/>',
  info: '<circle cx="11" cy="11" r="8"/><path d="M11 10v5.2M11 6.6v1.2"/>',
};
export const SECTIONS = [
  { id: 'home', name: 'Home', href: 'home.html' },
  { id: 'play', name: 'Play', href: 'index.html' },
  { id: 'stats', name: 'Stats', href: 'stats.html' },
  { id: 'settings', name: 'Settings', href: 'settings.html' },   // it and Info sit at the foot
  { id: 'info', name: 'Info', href: 'info.html' },
];

// here: the section this page is. go(section): what a click does instead of
// just following the link (the game page waits for its answers to be saved).
export function mountSide(here, { go = null } = {}) {
  const nav = document.createElement('nav');
  nav.id = 'side';
  nav.setAttribute('aria-label', 'Sections');
  for (const s of SECTIONS) {
    const a = document.createElement('a');
    a.href = s.href;
    a.dataset.section = s.id;
    if (s.id === here) a.setAttribute('aria-current', 'page');
    a.innerHTML = `<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${ICONS[s.id]}</svg><span>${s.name}</span>`;
    if (go) {
      a.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;   // a new tab or window: as any link
        e.preventDefault();
        go(s);
      });
    }
    nav.append(a);
  }
  document.body.prepend(nav);
  return nav;
}

// A page the browser kept and shows again (Back) may have missed a change.
addEventListener('pageshow', (e) => { if (e.persisted) applySettings(loadSettings()); });
