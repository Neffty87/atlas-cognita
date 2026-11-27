// The stats playground's switches: which map, how many days of made-up play,
// how good the made-up player is, and a new seed. Each change reloads the
// stats page in the frame (stats.html?fake&...). Remembered in this browser.

import { readKey, writeKey } from '../src/storage.js';

const $ = (sel) => document.querySelector(sel);
const SETS = [['world', 'World'], ['us', 'US states']];
const DAYS = [[30, '30'], [90, '90'], [365, '365']];
const SKILL = [[0.3, 'Learning'], [0.55, 'Middling'], [0.8, 'Good']];

let st = { set: 'world', days: 90, skill: 0.55, seed: 1 };
try { st = { ...st, ...JSON.parse(readKey('playground') || '{}') }; } catch { /* the defaults */ }

function seg(box, items, key) {
  box.replaceChildren(...items.map(([v, label]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.classList.toggle('pressed', st[key] === v);
    b.setAttribute('aria-pressed', String(st[key] === v));
    b.onclick = () => { st[key] = v; draw(); };
    return b;
  }));
}

function draw() {
  writeKey('playground', JSON.stringify(st));
  seg($('#p-set'), SETS, 'set');
  seg($('#p-days'), DAYS, 'days');
  seg($('#p-skill'), SKILL, 'skill');
  const q = new URLSearchParams({ set: st.set, fake: '', seed: st.seed, days: st.days, skill: st.skill });
  $('#frame').src = `../stats.html?${q}`;
}

$('#p-new').onclick = () => { st.seed = (st.seed % 9999) + 1; draw(); };
draw();
