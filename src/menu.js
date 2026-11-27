// The menu (Tyler's design, 2026-11-25/26, worked out on sketch/menu.html;
// docs/decisions.md, "Menu redesign, sketched" and the rounds after it).
//
// A column on the left: What (a dropdown: Countries / Capitals / Flags /
// Cities), Where (a tree: World and its regions; North America opens like a
// folder to the United States, a region of the US map set), How (Click |
// Type, Easy | Normal | Hard; rows hidden where a quiz has no such choice),
// then at the bottom the (i) (the round in words), Play, and Stats and
// Settings. Beside it, a thumbnail of the round: the real map close round a
// sample question, with what makes the round different drawn big on it, the
// question big at the top, the typing box and the rule tags big at the
// bottom; the map fades into the paper at the top and bottom.
//
// The preview draws on its own maps (one per map set, the page's own and,
// loaded behind it, the other), never on the round's map. Picking a region of
// the other set is only a choice: Play reloads the page with that set and
// starts the round (main.js).
//
// Keyboard (Tyler's scheme): Tab moves between sections (What, Where,
// Question, Mode, (i), Play, Stats, Settings; it wraps; Shift+Tab goes back).
// A tap of Shift on its own steps to the next option in the section, round
// and round (What opens on the first; in Where, North America opens on the
// way to the United States). Tab then picks that option and moves on; Enter
// picks it and stays; Esc goes back to the pick. A help line shows by the (i)
// while the keyboard is in use. All this only while the menu is on screen.
//
// The choice itself (quiz, question type, mode) is main.js's, remembered
// there; this module reads and changes it through `choice`. Where is
// remembered here (atlas-cognita.where, "set:scope").

import { readKey, writeKey } from './storage.js';
import { placesInScope, scopeOf, capitalOf, pinSpots, flagOf, SETS } from './sets.js';
import { createMap, mainPart } from './map.js';
import { modeRules, roundChoice, choiceMatters, MODE_NAMES, MODE_LABEL } from './game.js';
import { QTYPE_LABEL } from './questions.js';
import { LAYERS, quizOf } from './quizzes.js';
import { textOf } from './quiz-text.js';
import { mainShapes } from './layout.js';
import { esc, setRoundLook, CHEVRON } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';

// What: every quiz, named by the set's noun (Countries, States).
const WHAT = LAYERS.map((id) => ({ id, name: (n) => quizOf(id).label(n) }));

// What a round gives you and what you do (the (i) shows it, with every rule
// tag under it): each quiz's task (quiz-text.js). n: the set's noun.
const taskOf = (n, c) => textOf(c.layer).task(n, c.qtype, c.mode);
// The tags worth a place on the thumbnail: what differs from the plainest round.
const PLAIN_TAGS = new Set(['Borders', 'Capitals shown', 'Cities shown']);

// The question each region's thumbnail asks (its earlier answers are its
// nearest neighbours). A scope not listed asks the place nearest its middle.
const SAMPLE = {
  world: 'BRA', africa: 'KEN', asia: 'MNG', europe: 'POL', 'north-america': 'MEX',
  'south-america': 'PER', oceania: 'PNG', all: 'US-CO',
};
// The neighbour shown missed (2nd-try red) in an Easy thumbnail, where the
// nearest third one is too small to see (Tyler, 2026-11-27: Oceania's was
// Micronesia). Not listed: the third nearest.
const SAMPLE_RED = { oceania: 'AUS' };
const CITY_SAMPLE = {
  world: 'city:tokyo', africa: 'city:nairobi', asia: 'city:tokyo', europe: 'city:paris',
  'north-america': 'city:chicago', 'south-america': 'city:buenos-aires', oceania: 'city:sydney',
};

// The pointer, tip at 0,0: after the arrow of Bibata Modern Classic, the
// cursor theme in Tyler's Emacs (GPL-3.0; our own path, nothing copied): a
// tailless arrow with round corners, black with a white edge (app/menu.css).
const POINTER = 'M0,0L27,25.5L15,28L0,38Z';
const POINTER_SCALE = 0.8;
const pointerSvg = (x, y, s = 1) => `<g class="th-pointer" transform="translate(${x},${y}) scale(${s * POINTER_SCALE})">`
  + `<path class="edge" d="${POINTER}"/><path class="body" d="${POINTER}"/></g>`;

// A fixed shuffle, so the flags shown don't jump about.
function shuffleFixed(ids) {
  const h = (s) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return [...ids].sort((a, b) => h(a) - h(b));
}

// The places nearest a place (by anchor), for the earlier answers shown.
function nearest(list, from, k) {
  const at = from.anchor ?? from.at;
  const d = (p) => window.d3.geoDistance(at, p.anchor ?? p.at);
  return list.filter((p) => p.id !== from.id).sort((a, b) => d(a) - d(b)).slice(0, k);
}

// A thumbnail's earlier answers: the three nearest countries, or the two
// nearest and the scope's SAMPLE_RED third (drawn red in Easy).
function nearestDone(list, from, scopeId) {
  const red = list.find((p) => p.id === SAMPLE_RED[scopeId] && p.id !== from.id);
  if (!red) return nearest(list, from, 3);
  return [...nearest(list.filter((p) => p !== red), from, 2), red];
}

export function createMenu({ set: pageSet, loadSet, choice, pausedLayers = new Set(), trackingPaused = () => false, onPlay, onStats, onHome = () => { location.href = 'home.html'; } }) {
  const $ = (s) => document.querySelector(s);
  const d3 = window.d3;

  // ----- the map sets: the page's own, and the others loaded behind it -----
  const sets = { [pageSet.id]: pageSet };
  const views = {};   // set id -> { map, holder, drawn }
  for (const s of SETS) {
    if (sets[s.id]) continue;
    loadSet(s.id).then((other) => { sets[s.id] = other; if (visible()) render(); }, () => { /* the menu does without it */ });
  }
  function viewFor(set) {
    if (!views[set.id]) {
      const holder = document.createElement('div');
      holder.className = 'pv-holder';
      $('#menu-preview').prepend(holder);
      views[set.id] = { holder, drawn: null, map: createMap(holder, { places: set.places, shapes: mainShapes(set), lakes: set.lakes }) };
    }
    return views[set.id];
  }
  // The tree: World's scopes, with each set that sits under one of them
  // (SETS `under`) as a region one level down.
  const worldId = SETS[0].id;
  const nested = SETS.filter((s) => s.under);

  // ----- what is picked -----
  const state = { where: loadWhere(), ddOpen: false, naOpen: null, info: false };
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
    for (const g of document.querySelectorAll('#menu-where, #menu-qtype, #menu-mode, #menu-theme')) {
      const items = [...g.querySelectorAll('button')].filter((b) => !b.disabled);
      const on = items.find((b) => b.classList.contains('pressed')) || items[0];
      for (const b of g.querySelectorAll('button')) b.tabIndex = b === on ? 0 : -1;
    }
  }

  // ----- the round, described: the question, the input, the rules as tags -----

  // A city for Cities (its targets are dots of their own), else a country.
  function sampleOf(set, scope, layer) {
    const dots = quizOf(layer).dots;
    const list = placesInScope(set, scope.id, dots ? 'city' : 'location');
    const want = dots ? CITY_SAMPLE[scope.id] : SAMPLE[scope.id];
    if (want && list.some((p) => p.id === want)) return want;
    const [w, s] = scope.view[0], [e, n] = scope.view[1];
    const mid = [e < w ? (w + e + 360) / 2 : (w + e) / 2, (s + n) / 2];
    return list.slice().sort((a, b) => d3.geoDistance(mid, a.anchor ?? a.at) - d3.geoDistance(mid, b.anchor ?? b.at))[0]?.id;
  }

  function describe(c, set, scope) {
    const rules = modeRules(c.qtype, c.mode, c.layer);
    const n = set.noun;
    const typed = c.qtype === 'name';
    const sample = sampleOf(set, scope, c.layer);
    const q = quizOf(c.layer), words = textOf(c.layer);
    const place = q.dots ? set.cityById.get(sample) : set.byId.get(sample);
    const name = q.name(set, place);
    const prompt = words.thumb({ n, typed, rules, name }, (x) => `<b>${esc(x)}</b>`);
    const tags = words.tags(rules, typed);
    const input = !q.onMap && !typed ? 'grid' : typed ? (rules.place ? 'type-place' : 'type') : 'click';
    return { rules, typed, sample, place, prompt, tags, input, n };
  }

  // ----- the thumbnail -----

  let drawSeq = 0;   // each drawing's number: a late frame from an older one draws nothing
  function drawPreview() {
    drawSeq += 1;
    // Only while the menu is up: it sets the page's map attributes, which a
    // round sets for itself.
    if (!visible()) return;
    const set = whereSet();
    const scope = scopeOf(set, state.where.scope);
    const c = chosen();
    if (!hasLayer(set, c.layer)) return;
    const D = describe(c, set, scope);
    const { rules, typed } = D;
    const flags = !quizOf(c.layer).onMap;

    // The page's attributes, as main.js sets them during a round, so the
    // preview maps draw as in play (main.js clears them when a round starts).
    setRoundLook({ layer: c.layer, typed, plain: !rules.borders && !flags, hidePoints: Boolean(rules.place || rules.hidePoints) });

    const view = viewFor(set);
    for (const v of Object.values(views)) v.holder.hidden = v !== view || flags;
    $('#th-marks').replaceChildren();
    thumbText(c, D, set, scope);
    if (!flags) drawMap(c, D, view, set, scope);

    // The column's words.
    $('#menu-explain').innerHTML = `${taskOf(D.n, c)}<br><span class="muted">${D.tags.join(' · ')}</span>`;
    const unsaved = trackingPaused() ? "Tracking is paused: rounds aren't saved."
      : pausedLayers.has(c.layer) ? `${WHAT.find((w) => w.id === c.layer).name(D.n)} rounds aren't saved yet.` : '';
    $('#menu-unsaved').hidden = !unsaved;
    $('#menu-unsaved').textContent = unsaved;
  }

  function thumbText(c, D, set, scope) {
    $('#th-q').innerHTML = D.prompt;
    const box = (t) => `<div class="th-box"><span class="th-caret"></span><span>${t}</span></div>`;
    $('#th-in').innerHTML = D.input === 'type' ? box(textOf(c.layer).boxHint)
      : D.input === 'type-place' ? box('Name, then Enter') : '';
    $('#th-tags').replaceChildren(...D.tags.filter((t) => !PLAIN_TAGS.has(t))
      .map((t) => Object.assign(document.createElement('span'), { className: 'th-tag', textContent: t })));
    // Flags: four big flags in a square (the one asked hovered, one answered
    // and faded), or one very big one.
    const fl = $('#th-flags');
    fl.replaceChildren();
    fl.hidden = c.layer !== 'flag';
    if (fl.hidden) return;
    const img = (id, cls = '') => {
      const f = flagOf(set, id);
      const fig = document.createElement('figure');
      fig.className = 'th-flag ' + cls;
      if (f) fig.innerHTML = `<img src="${f.url}" alt="" style="aspect-ratio:${f.ratio}">`;
      return fig;
    };
    if (D.typed) { fl.append(img(D.sample, 'one')); return; }
    const others = shuffleFixed(placesInScope(set, scope.id, 'flag').map((p) => p.id).filter((id) => id !== D.sample && flagOf(set, id)));
    const pick = img(D.sample, 'hover');
    pick.insertAdjacentHTML('beforeend', `<svg class="th-ptr" viewBox="-6 -6 40 50" aria-hidden="true">${pointerSvg(0, 0)}</svg>`);
    fl.append(img(others[0]), pick, img(others[1], 'done'), img(others[2]));   // a 2 x 2 square (menu.css)
  }

  function drawMap(c, D, view, set, scope) {
    const { map } = view;
    const { rules, typed, sample } = D;
    const key = `${c.layer}:${sample}`;
    if (view.drawn !== key) {
      map.setView(thumbView(set, c, D));
      view.drawn = key;
    }
    map.clearMarks();
    map.clearStyles();
    map.setPin(null);
    const fades = rules.fadeLatest;   // the latest answer shows, then fades
    const done = (list) => (rules.tintFor === Infinity ? [[list[0], 'tint-1'], [list[1], 'tint-1'], [list[2], 'tint-2']] : [[list[0], 'tint-1']]);
    const markDone = (list) => {
      for (const [p, cls] of done(list)) {
        if (!p) continue;
        map.mark(p.id, cls);
        if (fades) map.setStyle(p.id, 'opacity', 0.28);
        if (rules.lockAnswered) map.mark(p.id, 'off');
      }
    };
    let points = null;
    if (c.layer === 'city') {
      const cities = placesInScope(set, scope.id, 'city');
      points = cities.map((x) => ({ id: x.id, lonLat: x.at }));
      markDone(nearest(cities, set.cityById.get(sample), 3));
      if (typed) map.mark(sample, 'asked');
    } else if (c.layer === 'capital') {
      const near = nearestDone(placesInScope(set, scope.id), set.byId.get(sample), scope.id);
      points = rules.points ? placesInScope(set, scope.id, 'capital').map((t) => ({ id: t.id, lonLat: t.capital.at })) : null;
      if (!typed) markDone(near);
      else { map.mark(sample, 'asked'); markDone(near.slice(0, 1)); }
    } else {
      markDone(nearestDone(placesInScope(set, scope.id), set.byId.get(sample), scope.id));
      if (typed && rules.pin) map.setPin(pinSpots(set, sample)[0]);
      else if (typed) map.mark(sample, 'asked');
    }
    map.setPoints(points);
    const drawnFor = drawSeq;
    requestAnimationFrame(() => {
      if (drawSeq !== drawnFor || !visible()) return;   // drawn again since
      $('#th-marks').replaceChildren();
      thumbMarks(c, D, set, map);
    });
  }

  // The big marks, at their places on screen. Click rounds: what the pointer
  // is on looks hovered, as in the game, and the pointer sits off to its side.
  function thumbMarks(c, D, set, map) {
    const svg = $('#th-marks');
    const el = (tag, attrs) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      svg.append(e);
      return e;
    };
    const at = (lonLat) => map.project(lonLat);
    const pointer = (xy) => xy && svg.insertAdjacentHTML('beforeend', pointerSvg(xy[0], xy[1]));
    const cross = (lonLat, km) => {
      const xy = at(lonLat);
      if (!xy) return;
      const kpp = map.kmPerPx(lonLat);
      const r = Math.max(20, kpp ? km / kpp : 20);
      el('circle', { class: 'th-ring', cx: xy[0], cy: xy[1], r });
      el('path', { class: 'th-cross', d: `M${xy[0] - 12},${xy[1]}h24M${xy[0]},${xy[1] - 12}v24` });
    };
    const { rules, typed, sample } = D;
    if (c.layer === 'city') {
      const city = set.cityById.get(sample);
      if (!typed && rules.hidePoints) cross(city.at, rules.placeKm);
      else if (!typed) {
        map.mark(sample, 'hovered');
        const xy = at(city.at);
        if (xy) pointer([xy[0] + 9, xy[1] + 8]);
      }
    } else if (c.layer === 'capital') {
      if (!typed) {
        map.mark(sample, 'th-hover');
        map.mark(sample, 'hovered');   // its capital's dot (the same id)
        const xy = at(set.byId.get(sample).anchor);
        if (xy) pointer(tipOn(map, sample, xy));
      } else if (rules.place) cross(capitalOf(set, sample).at, rules.placeKm);
    } else if (typed && rules.pin) {
      const xy = at(pinSpots(set, sample)[0]);
      if (xy) el('circle', { class: 'th-pin', cx: xy[0], cy: xy[1], r: 13 });
    } else if (!typed) {
      map.mark(sample, 'th-hover');
      const xy = at(set.byId.get(sample).anchor);
      if (xy) pointer(tipOn(map, sample, xy));
    }
  }

  // Where the pointer goes on a place: off towards its lower right, still inside it.
  function tipOn(map, id, from) {
    const dir = [0.8, 0.6];
    let edge = 0;
    for (let dist = 4; dist < 700; dist += 3) {
      if (map.distanceTo(id, [from[0] + dir[0] * dist, from[1] + dir[1] * dist]) > 0) { edge = dist; break; }
    }
    return [from[0] + dir[0] * edge * 0.6, from[1] + dir[1] * edge * 0.6];
  }

  // The thumbnail's view: close round the question, the question in the middle.
  function thumbView(set, c, D) {
    let lon, lat, w, h;
    if (c.layer === 'city') {
      [lon, lat] = D.place.at; w = 40; h = 22;
    } else {
      const f = set.shapes.features.find((x) => x.id === D.sample);
      const [[x0, y0], [x1, y1]] = d3.geoBounds(mainPart(f, d3));
      lon = (x0 + x1) / 2; lat = (y0 + y1) / 2;
      w = Math.max(3 * (x1 - x0), set.id === 'us' ? 34 : 20);
      h = Math.max(3 * (y1 - y0), set.id === 'us' ? 19 : 11);
    }
    return { id: 'thumb', center: lon, view: [[lon - w / 2, lat - h / 2], [lon + w / 2, lat + h / 2]] };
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

  // ----- the bottom: (i), Play, Stats, Settings -----

  $('#menu-info').onclick = () => {
    state.info = !state.info;
    $('#menu-explain').hidden = !state.info;
    $('#menu-info').setAttribute('aria-expanded', String(state.info));
    $('#menu-info').classList.toggle('on', state.info);
  };
  $('#menu-play').onclick = () => onPlay({ set: state.where.set, scope: state.where.scope });
  $('#menu-stats').onclick = () => onStats();
  $('#menu-home').onclick = () => onHome();
  // The title goes home too (Tyler, 2026-11-27); by mouse only, so the
  // menu's keyboard sections stay as they were (Home is in the foot).
  $('#menu-title').onclick = () => onHome();
  $('#menu-title').title = 'Home';
  const settings = $('#menu-settings');
  $('#menu-settings-btn').onclick = () => {
    const open = settings.hidden;
    settings.hidden = !open;
    $('#menu-settings-btn').setAttribute('aria-expanded', String(open));
    $('#menu-settings-btn').classList.toggle('pressed', open);
    if (open) { rove(); $('#menu-theme button[tabindex="0"]')?.focus(); }
  };
  document.addEventListener('click', (e) => {
    if (!visible()) return;
    if (!settings.hidden && !e.target.closest('#menu-settings, #menu-settings-btn')) $('#menu-settings-btn').click();
    // (A click that redrew the column hits a button no longer on the page: not "outside".)
    if (state.ddOpen && e.target.isConnected && !e.target.closest('#menu-what')) { state.ddOpen = false; buildColumn(); }
  });

  // ----- keyboard -----

  const GROUPS = '#menu-where, #menu-qtype, #menu-mode, #menu-theme, #menu-what-list';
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
      else if (!settings.hidden) { $('#menu-settings-btn').click(); $('#menu-settings-btn').focus(); }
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
    const items = [...document.querySelectorAll('#menu button, #menu a')].filter((b) => !b.disabled && b.offsetParent !== null && b.tabIndex >= 0);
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

  // A new size: the preview again (its maps refit, the marks move).
  let resizeTimer = null;
  new ResizeObserver(() => {
    if (!visible()) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      for (const v of Object.values(views)) v.drawn = null;
      if (visible()) drawPreview();   // (a round may have started meanwhile)
    }, 150);
  }).observe($('#menu-preview'));

  return {
    // The menu on screen: the column and the preview, focus on Play.
    show() {
      state.ddOpen = false;
      $('#menu-settings').hidden = true;
      $('#menu-settings-btn').classList.remove('pressed');
      for (const v of Object.values(views)) v.drawn = null;   // the window may have changed while hidden
      render();
      $('#menu-play').focus();
    },
    refresh: render,
    rove,
    get where() { return { ...state.where }; },
  };
}
