// The player's view settings: theme and which map elements show.
// Remembered in this browser only (a convenience, like the mode); every
// read and write is wrapped, so a blocked or empty storage just means the
// defaults. Applied as attributes on <html>, which tokens.css and app.css
// react to.

import './storage.js';  // moves the old storage keys first

export const SETTINGS_KEY = 'atlas-cognita.settings';

export const THEMES = ['system', 'light', 'dark'];   // system = follow Windows

// Each toggle: its setting name, the <html> attribute it sets to "off".
export const TOGGLES = [
  { id: 'outlines', attr: 'data-outlines' },
  { id: 'graticule', attr: 'data-graticule' },
  { id: 'latLabels', attr: 'data-lat-labels' },
  { id: 'lonLabels', attr: 'data-lon-labels' },
];

export const DEFAULT_SETTINGS = {
  theme: 'system',
  outlines: true, graticule: true, latLabels: true, lonLabels: true,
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
    if (s[t.id]) root.removeAttribute(t.attr);
    else root.setAttribute(t.attr, 'off');
  }
  return s;
}
