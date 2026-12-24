// The player's settings: theme, which map elements show, and whether
// answers are saved (Pause tracking).
// Remembered in this browser only (a convenience, like the mode); every
// read and write is wrapped, so a blocked or empty storage just means the
// defaults. Applied as attributes on <html>, which tokens.css and app.css
// react to.

import './storage.js';  // moves the old storage keys first

export const SETTINGS_KEY = 'atlas-cognita.settings';

export const THEMES = ['system', 'light', 'dark', 'warm'];   // system = follow Windows; warm = light on yellow paper (2026-11-26)

// Each toggle: its setting name and the <html> attribute it sets: to "off"
// when the toggle is off, or, with `when`, to that value when it is on.
export const TOGGLES = [
  { id: 'outlines', attr: 'data-outlines' },
  { id: 'graticule', attr: 'data-graticule' },
  { id: 'latLabels', attr: 'data-lat-labels' },
  { id: 'lonLabels', attr: 'data-lon-labels' },
  { id: 'muted', attr: 'data-colours', when: 'muted' },   // Tyler, 2026-11-25: colours about 40% less saturated
  // Tyler, 2026-11-26: while on, no round's answers are written to the log
  // (main.js save); rounds play as usual and say "not saved".
  { id: 'trackingPaused', attr: 'data-tracking', when: 'paused' },
];

// Outlines and labels off since 2026-12-23 (Tyler); what someone saved stays.
export const DEFAULT_SETTINGS = {
  theme: 'system',
  outlines: false, graticule: true, latLabels: false, lonLabels: false, muted: false, trackingPaused: false,
};

// Anything missing or not understood falls back to its default.
export function cleanSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    if (THEMES.includes(raw.theme)) s.theme = raw.theme;
    for (const t of TOGGLES) if (typeof raw[t.id] === 'boolean') s[t.id] = raw[t.id];
  }
  return s;
}

export function loadSettings(storage = globalThis.localStorage) {
  try { return cleanSettings(JSON.parse(storage.getItem(SETTINGS_KEY))); }
  catch { return { ...DEFAULT_SETTINGS }; }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try { storage.setItem(SETTINGS_KEY, JSON.stringify(cleanSettings(settings))); return true; }
  catch { return false; }
}

export function applySettings(settings, root = document.documentElement) {
  const s = cleanSettings(settings);
  root.setAttribute('data-theme', s.theme);
  for (const t of TOGGLES) {
    const value = t.when ? (s[t.id] ? t.when : null) : (s[t.id] ? null : 'off');
    if (value === null) root.removeAttribute(t.attr);
    else root.setAttribute(t.attr, value);
  }
  return s;
}
