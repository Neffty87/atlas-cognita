// The menu (Tyler's design, 2026-11-25/26, worked out on sketch/menu.html;
// docs/decisions.md, "Menu redesign, sketched" and the rounds after it).
//
// A column on the left: What (a dropdown: Countries / Capitals / Flags /
// Cities), Where (a tree: World and its regions; North America opens like a
// folder to the United States, a region of the US map set), How (Click |
// Type, Easy | Normal | Hard; rows hidden where a quiz has no such choice),
// and Play at the bottom. Beside it, an example (Tyler, 2026-12-23): the
// chosen round's own screen, partway through, small (src/example.js), with
// what its colours mean and its rules under it. The other sections are on
// the strip at the left edge (src/side.js).
//
// Picking a region of the other map set is only a choice: Play reloads the
// page with that set and starts the round (main.js).
//
// Keyboard (Tyler's scheme): Tab moves between sections (What, Where,
// Question, Mode, Play, then the strip; it wraps; Shift+Tab goes back).
// A tap of Shift on its own steps to the next option in the section, round
// and round (What opens on the first; in Where, North America opens on the
// way to the United States). Tab then picks that option and moves on; Enter
// picks it and stays; Esc goes back to the pick. A help line shows above Play
// while the keyboard is in use. All this only while the menu is on screen.
//
// The choice itself (quiz, question type, mode) is main.js's, remembered
// there; this module reads and changes it through `choice`. Where is
// remembered here (atlas-cognita.where, "set:scope").

import { readKey, writeKey } from './storage.js';
import { scopeOf, SETS } from './sets.js';
import { createExample } from './example.js';
import { modeRules, roundChoice, choiceMatters, MODE_NAMES, MODE_LABEL } from './game.js';
import { QTYPE_LABEL } from './questions.js';
import { LAYERS, quizOf } from './quizzes.js';
import { textOf } from './quiz-text.js';
import { esc, CHEVRON } from './ui.js';

// What: every quiz, named by the set's noun (Countries, States).
const WHAT = LAYERS.map((id) => ({ id, name: (n) => quizOf(id).label(n) }));

export function createMenu({ set: pageSet, loadSet, choice, pausedLayers = new Set(), trackingPaused = () => false, onPlay, onHome }) {
  const $ = (s) => document.querySelector(s);

  // ----- the map sets: the page's own, and the others loaded behind it -----
  const sets = { [pageSet.id]: pageSet };
  for (const s of SETS) {
    if (sets[s.id]) continue;
    loadSet(s.id).then((other) => { sets[s.id] = other; if (visible()) render(); }, () => { /* the menu does without it */ });
  }
  // The tree: World's scopes, with each set that sits under one of them
  // (SETS `under`) as a region one level down.
  const worldId = SETS[0].id;
  const nested = SETS.filter((s) => s.under);

  // ----- what is picked -----
  const state = { where: loadWhere(), ddOpen: false, naOpen: null };
  function loadWhere() {
    const [s, sc] = (readKey('where') || '').split(':');
    if (s === pageSet.id && scopeOf(pageSet, sc)) return { set: s, scope: sc };
    return { set: pageSet.id, scope: pageSet.scopes[0].id };
  }
  function setWhere(w) {
    state.where = w;
    writeKey('where', `${w.set}:${w.scope}`);
  }
  const whereSet = () => sets[state.where.set] ?? pageSet;
  const hasLayer = (set, layer) => quizOf(layer).has(set);
  // Where a quiz the picked place lacks can be played (Tyler, 2026-11-27: a
  // greyed quiz can still be picked, and takes you there): the set this one
  // sits under, at the scope it sits in (World's North America for the United
  // States), or a set under this one, else any set that has it.
  function whereHas(layer) {
    const here = whereSet();
    const me = SETS.find((x) => x.id === here.id);
    const other = Object.values(sets).find((x) => x.id !== here.id && hasLayer(x, layer));
    if (!other) return null;
    const scope = me?.under?.set === other.id ? me.under.scope
      : SETS.find((x) => x.id === other.id)?.under?.set === here.id ? SETS.find((x) => x.id === other.id).under.as
      : other.scopes[0].id;
    return { set: other.id, scope };
  }
  // The round the menu would start: its layer, question type and mode.
  const chosen = () => roundChoice(choice.get());
  const visible = () => document.body.dataset.screen === 'menu';

  // ----- the column -----

  function button(text, on, onclick) {
    const b = document.createElement('button');
    b.textContent = text;
    b.classList.toggle('pressed', on);
    b.setAttribute('aria-pressed', String(on));
    b.onclick = onclick;
    return b;
  }
  const countOf = (set, scope) => {
    const { layer } = choice.get();
    return quizOf(hasLayer(set, layer) ? layer : 'location').targets(set, scope).length;
  };

  function buildColumn() {
    const set = whereSet();
    const { layer, qtype, mode } = choice.get();
    // What: the dropdown. Enter opens it; Shift opens it and steps; Esc shuts it.
    const cur = WHAT.find((w) => w.id === layer) ?? WHAT[0];
    const dd = $('#menu-what');
    dd.classList.toggle('open', state.ddOpen);
    const trigger = document.createElement('button');
    trigger.className = 'dd-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-controls', 'menu-what-list');
    trigger.setAttribute('aria-expanded', String(state.ddOpen));
    trigger.setAttribute('aria-labelledby', 'menu-what-h');
    trigger.innerHTML = `<span class="dd-name">${esc(cur.name(set.noun))}</span><span class="dd-chev">${CHEVRON}</span>`;
    trigger.onclick = () => setDD(!state.ddOpen);
    const list = document.createElement('div');
    list.className = 'dd-list';
    list.id = 'menu-what-list';
    list.setAttribute('role', 'listbox');
    list.hidden = !state.ddOpen;
    // Every quiz some loaded set has; the ones the picked place lacks are
    // greyed, and picking one moves Where to a place that has it.
    list.append(...WHAT.filter((w) => Object.values(sets).some((s) => hasLayer(s, w.id)))
      .map((w) => {
        const b = button('', layer === w.id, () => {
          if (!hasLayer(set, w.id)) {
            const to = whereHas(w.id);
            if (!to) return;
            setWhere(to);
            state.naOpen = null;
          }
          choice.set({ layer: w.id }); state.ddOpen = false; update(); $('#menu-what .dd-trigger').focus();
        });
        b.dataset.what = w.id;
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', String(layer === w.id));
        b.tabIndex = -1;
        b.innerHTML = `<span class="dd-name">${esc(w.name(set.noun))}</span>`;
        if (!hasLayer(set, w.id)) {
          const to = whereHas(w.id);
          const toName = to && (to.set === worldId ? sets[worldId].scopes.find((x) => x.id === to.scope)?.name : SETS.find((x) => x.id === to.set)?.label);
          b.classList.add('unavail');
          b.disabled = !to;
          b.title = `Not for ${set.id === 'us' ? 'the United States' : set.name}` + (to ? `: picks ${toName}` : '');
        }
        return b;
      }));
    dd.replaceChildren(trigger, list);

    // Where: a tree. A folder's chevron sits after its name; a click on the
    // chevron opens or shuts it, a click on the row picks it (and opens it),
    // picking it again opens or shuts it.
    const world = sets[worldId];
    const w = state.where;
    const row = (setId, scopeId, name, level, { folder = null, open = false } = {}) => {
      const s = sets[setId];
      const r = document.createElement('div');
      r.className = `node lvl${level}` + (folder ? ' folder' : '');
      r.setAttribute('role', 'treeitem');
      const on = w.set === setId && w.scope === scopeId;
      const chev = folder ? `<span class="chev${open ? ' open' : ''}" title="${open ? 'Close' : `Open: ${esc(folder)}`}">${CHEVRON}</span>` : '';
      const ok = Boolean(s) && hasLayer(s, layer);
      const b = button('', on, (e) => {
        // A place without the quiz (the United States in Cities): picked
        // anyway, on Countries there.
        if (s && !ok) choice.set({ layer: 'location' });
        if (folder && (e.target.closest('.chev') || on)) {
          state.naOpen = !open;
          buildColumn();
          $(`#menu-where [data-where="${setId}:${scopeId}"]`)?.focus();
          return;
        }
        setWhere({ set: setId, scope: scopeId });
        if (folder) state.naOpen = true;
        update();
      });
      b.classList.add('region');
      b.dataset.where = `${setId}:${scopeId}`;
      b.innerHTML = `<span class="nm">${esc(name)}${chev}</span><span class="count">${ok ? countOf(s, scopeId) : ''}</span>`;
      if (folder) b.setAttribute('aria-expanded', String(open));
      if (folder && !open && nested.some((n) => n.under.scope === scopeId && w.set === n.id)) b.classList.add('holds');
      b.disabled = !s;   // still loading
      if (s && !ok) {
        b.classList.add('unavail');
        b.title = `No ${WHAT.find((x) => x.id === layer)?.name(s.noun).toLowerCase()} here: picks ${WHAT.find((x) => x.id === 'location')?.name(s.noun)}`;
      }
      r.append(b);
      return r;
    };
    const nodes = [];
    for (const sc of world?.scopes ?? []) {
      const kids = nested.filter((n) => n.under.set === worldId && n.under.scope === sc.id);
      const open = kids.length > 0 && (state.naOpen ?? ((w.set === worldId && w.scope === sc.id) || kids.some((k) => w.set === k.id)));
      nodes.push(row(worldId, sc.id, sc.name, 0, kids.length ? { folder: kids.map((k) => k.label).join(', '), open } : {}));
      if (open) {
        const g = document.createElement('div');
        g.className = 'kids';
        g.setAttribute('role', 'group');
        for (const k of kids) g.append(row(k.id, k.under.as, k.label, 1));
        nodes.push(g);
      }
    }
    if (!world) nodes.push(row(pageSet.id, pageSet.scopes[0].id, pageSet.name, 0));   // World still loading
    $('#menu-where').replaceChildren(...nodes);

    // How
    // Capitals: the modes are the rungs; flags: no modes (game.js, roundChoice).
    $('#menu-q').hidden = !choiceMatters(layer).qtype;
    $('#menu-m').hidden = !choiceMatters(layer).mode;
    $('#menu-qtype').replaceChildren(...Object.keys(QTYPE_LABEL).map((q) => {
      const b = button(QTYPE_LABEL[q], qtype === q, () => { choice.set({ qtype: q }); update(); });
      b.dataset.qtype = q;
      return b;
    }));
    $('#menu-mode').replaceChildren(...MODE_NAMES.map((m) => {
      const b = button(MODE_LABEL[m], mode === m, () => { choice.set({ mode: m }); update(); });
      b.dataset.mode = m;
      return b;
    }));
    rove();
  }

  // Open or shut the What dropdown; open puts the keyboard on the current pick.
  function setDD(open, focus = true) {
    state.ddOpen = open;
    buildColumn();
    if (!focus) return;
    if (open) ($('#menu-what-list button.pressed:not(:disabled)') || $('#menu-what-list button:not(:disabled)'))?.focus();
    else $('#menu-what .dd-trigger').focus();
  }

  // One Tab stop per group: its pick.
  function rove() {
    for (const g of document.querySelectorAll('#menu-where, #menu-qtype, #menu-mode')) {
      const items = [...g.querySelectorAll('button')].filter((b) => !b.disabled);
      const on = items.find((b) => b.classList.contains('pressed')) || items[0];
      for (const b of g.querySelectorAll('button')) b.tabIndex = b === on ? 0 : -1;
    }
  }

  // ----- beside it: an example of the round, what its colours mean, its rules -----

  const example = createExample($('#ex-shot'));
  // The colours a round puts on the map, in words. Flags colour nothing until
  // the end, so they have no key.
  function colourKey({ layer, qtype }, rules) {
    if (!quizOf(layer).onMap) return [];
    const typed = qtype === 'name';
    return [
      // (Capitals show the asked capital's dot in blue, where dots are shown.)
      ...(typed && (layer !== 'capital' || rules.points) ? [['--answer-reveal', 'Asked']] : []),
      ['--answer-1', '1st try'], ['--answer-2', '2nd try'],
      ...(rules.maxAttempts > 2 ? [['--answer-3', '3rd try']] : []),
      ['--answer-miss', 'Missed'],
    ];
  }
  function drawPreview() {
    if (!visible()) return;
    const set = whereSet();
    const c = chosen();
    if (!hasLayer(set, c.layer)) return;
    const rules = modeRules(c.qtype, c.mode, c.layer);
    $('#ex-key').replaceChildren(...colourKey(c, rules).map(([colour, text]) => {
      const li = document.createElement('li');
      li.innerHTML = `<i style="background:var(${colour})"></i>${esc(text)}`;
      return li;
    }));
    $('#ex-facts').innerHTML = textOf(c.layer).facts(rules, c.qtype === 'name')
      .map(([label, value]) => `<div><dt class="caption">${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('');
    // Paused by the player or for this quiz: said by Play.
    const unsaved = trackingPaused() ? "Tracking is paused: rounds aren't saved."
      : pausedLayers.has(c.layer) ? `${WHAT.find((w) => w.id === c.layer).name(set.noun)} rounds aren't saved yet.` : '';
    $('#menu-unsaved').hidden = !unsaved;
    $('#menu-unsaved').textContent = unsaved;
    example.show({ ...state.where, ...c });
  }

  // ----- updating -----

  // The column and the preview again. A quiz the picked place doesn't have
  // falls back to its places. After a pick (update), the keyboard stays in
  // the section, on its new pick; a redraw from elsewhere (render: a set
  // loaded behind, the menu shown) leaves the focus alone.
  function render({ keepSection = false } = {}) {
    const had = keepSection && document.activeElement?.closest('#menu')
      ? document.activeElement.closest('.seg, #menu-where, .dd')?.id : null;
    if (!hasLayer(whereSet(), choice.get().layer)) choice.set({ layer: 'location' });
    buildColumn();
    drawPreview();
    if (had) document.querySelector(`#${had} button.pressed`)?.focus();
  }
  const update = () => render({ keepSection: true });

  // ----- Play, and the title -----

  $('#menu-play').onclick = () => onPlay({ set: state.where.set, scope: state.where.scope });
  // The title goes home (Tyler, 2026-11-27); by mouse only (Home is on the
  // strip for the keyboard).
  $('#menu-title').onclick = () => onHome();
  $('#menu-title').title = 'Home';
  document.addEventListener('click', (e) => {
    // (A click that redrew the column hits a button no longer on the page: not "outside".)
    if (visible() && state.ddOpen && e.target.isConnected && !e.target.closest('#menu-what')) { state.ddOpen = false; buildColumn(); }
  });

  // ----- keyboard -----

  const GROUPS = '#menu-where, #menu-qtype, #menu-mode, #menu-what-list';
  const groupOf = (el) => el?.closest?.(GROUPS) ?? null;
  const anchorOf = (id) => (id === 'menu-what-list' ? $('#menu-what .dd-trigger') : $(`#${id} button[tabindex="0"]`));
  // A tap of Shift: the next option in the section (What opens first; in
  // Where, a shut folder opens on the way to what's inside it).
  function stepFrom(el) {
    if (el?.closest?.('.dd-trigger')) { setDD(true); stepFrom(document.activeElement); return; }
    const g = groupOf(el);
    if (!g) return;
    const items = [...g.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null);
    let next = items[(items.indexOf(el) + 1) % items.length];
    if (g.id === 'menu-where' && el.closest('.folder') && !$('#menu-where .kids')) {
      state.naOpen = true;
      buildColumn();
      next = $('#menu-where .kids button:not(:disabled)') ?? next;
      if (!next?.isConnected) next = $(`#menu-where [data-where="${el.dataset.where}"]`);
    }
    next?.focus();
  }
  let shiftAlone = false;   // Shift went down and nothing else has happened since
  document.addEventListener('keydown', (e) => {
    if (!visible()) return;
    if (e.key !== 'Shift') shiftAlone = false;
    else if (!e.repeat) shiftAlone = true;
    if (e.key === 'Tab' || e.key === 'Shift' || e.key === 'Enter') document.body.dataset.kb = '1';
    if (e.key === 'Escape') {
      const g = groupOf(document.activeElement);
      if (state.ddOpen) { state.ddOpen = false; buildColumn(); $('#menu-what .dd-trigger')?.focus(); }
      else if (g) anchorOf(g.id)?.focus();
      return;
    }
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return;
    // Tab: pick what Shift stepped to, then the next section (wrapping in the column).
    e.preventDefault();
    let at = document.activeElement;
    const g = groupOf(at);
    if (g) {
      const id = g.id;
      if (at.tagName === 'BUTTON' && !at.classList.contains('pressed') && !at.disabled) at.click();
      if (id === 'menu-what-list' && state.ddOpen) setDD(false, false);
      at = anchorOf(id);
    }
    const items = [...document.querySelectorAll('#menu button'), ...document.querySelectorAll('#side a')].filter((b) => !b.disabled && b.offsetParent !== null && b.tabIndex >= 0);
    if (!items.length) return;
    const k = items.indexOf(at);
    const next = k < 0 ? (e.shiftKey ? items.at(-1) : items[0])
      : items[(k + (e.shiftKey ? -1 : 1) + items.length) % items.length];
    next.focus();
  });
  document.addEventListener('keyup', (e) => {
    if (e.key !== 'Shift' || !shiftAlone || !visible()) return;
    shiftAlone = false;
    if ($('#menu').contains(document.activeElement)) stepFrom(document.activeElement);
  });
  document.addEventListener('pointerdown', () => { shiftAlone = false; delete document.body.dataset.kb; });

  return {
    // The menu on screen: the column and the example, focus on Play.
    show() {
      state.ddOpen = false;
      render();
      $('#menu-play').focus();
    },
    refresh: render,
    get where() { return { ...state.where }; },
  };
}
