// Exporting the play data (Tyler, 2026-12-23): a spreadsheet (CSV), one row
// per question asked, and the log itself (JSON lines, exactly what the game
// keeps: a backup, or for a script). The rows come from history.js, so an
// undone answer is left out and every reading rule is the stats page's.
//
// Saving: the desktop app writes into the Downloads folder (src-tauri/src/
// main.rs, export_save, which never overwrites); a browser downloads it.

import { quizOf } from './quizzes.js';
import { loadSet, SETS } from './sets.js';

const COLUMNS = ['date', 'time', 'map', 'quiz', 'region', 'question', 'mode', 'asked', 'first_try', 'result',
                 'answers_given', 'seconds', 'replay', 'round'];
const QUIZ = { location: 'Countries', capital: 'Capitals', city: 'Cities', flag: 'Flags' };
const RESULT = { 1: '1st try', 2: '2nd try', 3: '3rd try', miss: 'missed', idk: 'skipped', guess: 'guess', left: 'left' };

// A cell, quoted when it must be. A typed answer that starts like a formula
// gets a quote mark in front, so a spreadsheet shows it instead of running it.
function cell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const two = (n) => String(n).padStart(2, '0');
// The clock where it was played (tz: minutes east of UTC; without it, here).
function localTime(a) {
  const d = new Date(a.time + (a.tz ?? -new Date(a.time).getTimezoneOffset()) * 60000);
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`;
}

// asks: history.js's. sets: Map of set id -> the loaded set, for names (a
// set that isn't there leaves its ids).
export function toCsv(asks, sets) {
  const rows = asks.map((a) => {
    const set = sets.get(a.set);
    const target = set && quizOf(a.layer).target(set, a.target);
    const nameOf = (id) => set?.byId.get(id)?.name ?? set?.cityById.get(id)?.name ?? id;
    const asked = target ? quizOf(a.layer).name(set, target) : a.target;
    const given = a.clicks.map((c) => c.typed ?? (c.clicked ? nameOf(c.clicked) : c.at ? c.at.join(' ') : '(skip)')).join('; ');
    return [a.day, localTime(a), set?.name ?? a.set, QUIZ[a.layer] ?? a.layer, set?.scopes.find((s) => s.id === a.scope)?.name ?? a.scope,
            a.qtype === 'name' ? 'Type' : 'Click', a.mode, asked, a.firstTry ? 'yes' : 'no', RESULT[a.result] ?? a.result,
            given, (a.ms / 1000).toFixed(1), a.replay ? 'yes' : 'no', a.roundKey].map(cell).join(',');
  });
  // The mark at the front tells Excel the file is UTF-8 (Côte d'Ivoire).
  return '\ufeff' + [COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}

export const toJsonLines = (lines) => lines.map((l) => JSON.stringify(l)).join('\n') + '\n';

// Export on the stats page and the settings page: every answer ever saved.
// kind: 'csv' (one row per question) or 'log' (the game's own lines). `sets`:
// map sets already loaded; any other the asks need is loaded here.
export async function exportPlay(kind, { lines, asks, day, sets = [] }) {
  const name = `atlas-cognita-${day}`;
  if (kind === 'log') return saveFile(`${name}.jsonl`, toJsonLines(lines));
  const byId = new Map(sets.map((s) => [s.id, s]));
  for (const id of new Set(asks.map((a) => a.set))) {
    if (!byId.has(id) && SETS.some((s) => s.id === id)) byId.set(id, await loadSet(id));
  }
  return saveFile(`${name}.csv`, toCsv(asks, byId));
}

// Save text as a file. Gives where it went, in words.
export async function saveFile(name, text, { invoke = globalThis.__TAURI__?.core?.invoke } = {}) {
  if (invoke) return `Saved ${await invoke('export_save', { name, text })}`;
  const url = URL.createObjectURL(new Blob([text], { type: name.endsWith('.csv') ? 'text/csv' : 'application/x-ndjson' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return `Downloaded ${name}`;
}
