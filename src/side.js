// The section menu (Tyler, 2026-12-23): a thin strip at the left edge of every
// page but the start page, a symbol for each section; the mouse on it (or Tab)
// opens it over the page to show their names. Hidden during a round. Its
// looks are in app.css (#side).

import { loadSettings, applySettings } from './settings.js';

const ICONS = {
  home: '<path d="M3 11 11 4l8 7M5.5 9.5V18h11V9.5M9.5 18v-5h3v5"/>',
  play: '<path d="M6 4v14l12-7z"/>',
  stats: '<path d="M3 18.5h16M5.5 15.5v-5M9.2 15.5V5M12.8 15.5V8.5M16.5 15.5v-3"/>',
  settings: '<path d="M3 6h9M16 6h3M3 11h2M9 11h10M3 16h7M14 16h5"/><circle cx="14" cy="6" r="2"/><circle cx="7" cy="11" r="2"/><circle cx="12" cy="16" r="2"/>',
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
    a.innerHTML = `<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${ICONS[s.id]}</svg><span>${s.name}</span>`;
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
