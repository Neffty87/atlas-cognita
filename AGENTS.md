# AGENTS.md: technical record for AI agents

Read `PLAN.md` first, then this. `README.md` is the human guide; this file is
the working record. State here is dated; re-verify before relying on it.

## Current state (2026-11-21)

- **2026-12-23: Tyler's list after a month of play** (branch
  `tweaks-december`; `docs/decisions.md`, "Changes after a month of play").
  World typing zoom by area (`src/zoom.js`, tuned on `sketch/zoom.html`);
  other accepted names shown after a miss; Stats button on the end screen;
  Ctrl keys everywhere; the % counts a miss at once; home map centred;
  export (`src/export.js`). Then, picked from mock-ups: the end screen, the
  mid-round example beside the menu, the side menu on every page, and a
  settings page ("Round 3 verdict, built"); a round can be
  removed from the history on the end screen (a `remove` line). Installer
  built with all of it 2026-12-23 (still 0.1.0, not released). **Keep explanations out of the
  screens** (Tyler): labels only, unless something can't be understood
  without a sentence.
- **2026-12-23: zooming made smooth** (`docs/decisions.md`, "Zooming made
  smooth"). In the app the land was painted again at every step of a zoom
  (about 100 ms each, nearly all of it the outlines, on the graphics chip).
  `map.js` now has two pictures in `.map-root`: `.map-land` (moved and
  stretched by CSS during a gesture, painted at its end: `moveLand`,
  `paintLand`) and `.map-marks` (dots, points, pins). **Don't change the
  land's look or the order of its paths during a zoom**: any such change
  paints it again.

- **Stage 1 is built and verified**; Tyler is playing it. Do not
  start Stage 2 without his go-ahead.
- Works: data build (197 askable places), server with click log, map with
  dots for tiny places, menu → round → end screen, replay misses, skip,
  "not saving" warning with retry, `play.bat`. 32 browser tests pass.
- Tyler's first fixes (2026-11-12): answer colour shows while hovering, a
  name box follows the mouse, softer reveal pulse, "was a guess" mark (a
  guess counts as a miss; marked only during the round, not from the end
  screen), keys for in-round buttons, Tab order for menus, normal/hard modes. 40
  browser tests pass.
- **Before building Stage 3, read "Notes for later" in `docs/decisions.md`**
  (guesses are failures; answers count less as the pool of countries left
  shrinks).
- Verified by script, not by eye: the session window wasn't visible, so no
  screenshot of the map was ever taken. Tyler's first look is the first visual
  check.
- Next: Tyler plays it and gives feedback on the placeholders (see
  `docs/decisions.md`, "Waiting on Tyler").
- 2026-11-12: a **Style stage** was added to `PLAN.md` (between Stage 1 and
  "Later stages"). Not started. It begins with a conversation with Tyler
  (Step 1, the brief), not with code.
- 2026-11-12: **Style stage started.** Step 1 (brief) is done: see
  `docs/decisions.md`, "Style brief". Step 2 done: Tyler's reactions to the
  reference board (`docs/style/survey.md`) and the builder's read-back are in
  `docs/style/inspiration.md` (Tyler to correct; open: how much depth). Step 3
  done: `docs/style/principles.md`. Depth: buttons and panels only.
  **Step 4 round 1 (wide) built**: `/style/` shows three candidate looks
  (A Natural, B Diagram, C Notebook) plus the placeholder, light and dark,
  on the real Europe map, with switches for text face, pixel numbers and a
  colour-blind view. `app.css` now uses only names from `src/tokens.css`;
  the game still shows the placeholder (no `data-look` on the game page).
  Round 1 verdict (in `docs/decisions.md`): Notebook, toned down; no dark
  mode worked. Round 2 (C1, C2) rejected. Round 3: Tyler's dial picks are
  now the Notebook base in `tokens.css`. Tyler added his own references
  (`visual-inspiration/`, uncommitted; read in `docs/style/inspiration.md`).
  **Round 4**: new dials on `/style/` (answer colours: one palette / single
  colour + accent; lat/long lines drawn by `map.js` (`.graticule`, hidden
  unless `--map-graticule` has a colour); a monospace labels face
  (`--font-ui`); keys as `[S]`; a pointer on the mouse box), presets Round 3
  pick / Single colour / Palette. Light only.
  **Round 5** (Tyler: the look felt stuck): instead of more dials, three
  whole-screen sketches of the round on `/style/sketches.html` (Plate, Page,
  Deck; see `docs/decisions.md`). Their values are the `[data-sketch]`
  blocks in `tokens.css`, set on each sketch's stage element, not on
  `<html>`. `map.js` gained `unproject(xy)` for the lat/long readout.
  42 browser tests pass.
  **Rounds 6 and 7** (2026-11-14; verdicts in `docs/decisions.md`): the
  sketches page is now the Deck layout only (full-screen map, title on it,
  one bar below), four ways: `data-tone="light|dark"`, with or without
  `data-nb` (notebook: drawn borders, lat/long lines, edge degrees). Tyler
  leans notebook. Round 7: neutral greys, a dark between rounds 5 and 6,
  bar text in full ink, and answer colours from published palettes
  (`data-palette`, switch at the top; Nord is first). The mouse box shows
  only the name. A "Show" switch gives the Hard-mode view (Hard will
  probably be the default). Earlier rounds are frozen at `/style/round5/`
  and `/style/round6/`, each with its own `tokens.css` copy: don't maintain
  them. Checked by screenshot at 1360 px wide; tests not rerun (no game
  code changed).
  **Round 8** (2026-11-17): Tyler chose **Notebook dark and light as the
  base looks**; colours are green (1st try only), three reds by lightness
  (2nd try, 3rd try, missed/guess) and blue for "look here" (revealed
  answer, focus ring, pressed toggles). The sketches page now shows only
  the two base looks in **Radix colours** (grass9 / red9 / blue9, in
  `tokens.css`, round 8 block; see `docs/decisions.md`); round 7 is frozen at `/style/round7/`.
  Accessibility is not a goal (personal site). **Next, decided:** restyle the real game
  in this look, with a settings section on the menu (remembered in the
  browser): light / dark / follow Windows, and toggles for country
  outlines, lat/long lines, latitude labels, longitude labels. Menu and
  end screen need designing in this direction (the end screen may get a
  review column). See `docs/decisions.md`, "Round 7 verdict".
- **2026-11-17: the game is restyled in the round 8 look** (Notebook light
  and dark). Map fills the window; caption, question and feedback on its
  top-left, progress (VT323) top-right; one bar below (mode tag, try,
  score, timer, lat/long under the mouse, `[G]` `[S]` `[Esc]`). Degrees
  along the left and bottom edges follow zoom (`src/ticks.js`, redrawn from
  `map.onZoom`). Menu has a Settings section (theme Follow Windows / Light /
  Dark; toggles for outlines, lat/long lines, lat labels, lon labels),
  remembered in localStorage (`atlas-cognita.settings`, `src/settings.js`),
  applied as attributes on `<html>`. End screen is a column on the right,
  so the round's colours stay visible. Menu and end screen layout are plain
  placeholders ("Waiting on Tyler"). The workshop pages (`/style/`,
  `/style/sketches.html`, `/style/roundN/`) are frozen on
  `style/stage1-app.css` and `style/workshop-tokens.css`: don't maintain
  them. 53 browser tests pass. Screenshots checked at 1360 and 760 px,
  both themes, toggles off, World zoomed. **Next:** Tyler plays it and
  reacts; then Style Step 5 (`docs/style-guide.md`) per PLAN.md.
- **2026-11-18: gameplay changes before Stage 2** (Tyler's list; see
  `docs/decisions.md`, "Gameplay changes"). Three modes: Easy (old normal),
  Normal (old hard), Hard (Normal with no borders and an 8 px click
  buffer). End screen column moved to the left; the bar stays under it.
  A place clicked by mistake for another, then got first try, is tinted
  2nd-try red at the end and reviewed. "Was a guess" and Skip are gone;
  in their place `[Z] Undo`, `[D] I don't know`, `[P] Pause`. Reveal text
  names the subregion (new `subregion` field in places.json). Wrong flash
  is red. **Log is now v2** (see Log below). 73 browser tests pass;
  checked by script and screenshot (end screen, pause, hard map).
  **Next:** Tyler plays it; then Stage 2 on his go-ahead.
- **2026-11-18: map fit and islands, sketches.** `/sketch/islands.html`
  compares Now / A (fit to what's asked) / B (A + inset panels) / C (A +
  zoom circles per small island) / D (A + Shift magnifier), on any region,
  with a small built-in quiz. Not in the game yet; waiting on Tyler's pick
  (see `docs/decisions.md`, "Map fit and islands"). `map.js` gained opt-in
  hooks for it (`view.fit`, `lookAt`, `k`, `mainPart`); the game doesn't
  use them yet. Checked by script only (the pane was hidden).
  **Round 2 (same day):** Tyler's verdicts recorded; sketches **E** and **F**
  added, built from three switchable parts (fit boxes/tight, zoom
  Space/scroll/off, islands marks/frames/dots) with a **Tune** panel
  (zoom rule, marks, frames). More opt-in map.js hooks: `setTransform`,
  `baseXY`, `sizeOf`, `transform`, `size`. Checked by script only (pane
  hidden, map measured at 579 px).
  **Round 3:** island shading cleaned up (no marks, even tone, neighbours
  cut apart by nearest islands); Space zoom animates `#stage` with a CSS
  transform and redraws once at the end; overlays follow during moves and
  redraw on `map.onZoomEnd`. Frames on hold (Tyler: not for World).
  **Round 4:** sketch **G** (panels in North America and Oceania only,
  after Tyler's "Island Preview" from another assistant): dashed-edged
  panels with no dots, small islands enlarged in place up to ×2, Tune for
  panel width, panel zoom, enlargement and click buffer; I hides them.
  First real screenshots (pane visible at 1024 px).
  **Round 5:** soft-coloured lines (dashed on the map, solid on panels),
  each panel shaped to its own box with its own zoom and enlargement
  factor, a tall North America panel, World centred; Tune `panelSize`
  replaces `panelWidth`. Checked by screenshot at 1360 × 800.
  **Round 6:** grey lines, bigger North America panel, stronger enlargement
  in Oceania, a four-panel Oceania (`PANELS_MORE`, "More panels"). Next
  if Tyler agrees: 1:10m shapes for the panels' small islands.
  **Round 7:** Tyler's three-panel Oceania, North America map nudged
  (`view.nudge`), per-country enlargement, 14 px click zone with a hand
  cursor, softer dark grey. Checked by screenshot at 1280 × 760.
- **2026-11-18: territories don't light up on hover** (a click on one is
  still a wrong click): France's, the Netherlands' and New Zealand's
  overseas pieces are split into territories (`SPLIT_OFF` in
  build_data.py), so hovering Martinique no longer lights up France.
  75 browser tests pass.
- **2026-11-18: island panels are in the game** (from sketch G; no zoom
  code ported). North America (Eastern Caribbean) and Oceania (three
  panels) rounds show small fixed maps over open sea, with dashed areas on
  the main map; World is centred on its countries and North America is
  nudged (`src/layout.js`). `src/panels.js` draws them, mirrors every
  highlight from the main map, and hands clicks back (logged `via:
  "panel"`). `[I] Panels` hides them (remembered, `atlas-cognita.panels`).
  78 browser tests pass. The sketch page stays as it was.
- **2026-11-19: Stage 2 planned** (PLAN.md, "Stage 2: the stats page"),
  with Tyler's answers: its own page `stats.html` off the menu, the map as
  the main view, Anki-style charts below, every ask counted (switch for
  first of the day), modes pooled. **Log review done by the builder** (no
  advisor: credits off; `docs/decisions.md`, "Log review"): lines now carry
  `replay`, `tz`, `round_ms`. 79 browser tests pass.
- **2026-11-19: Stage 2 built.** `src/history.js` (the one log reader;
  Stage 3 must use it), `src/stats.js` (numbers), `stats.html` +
  `src/stats-page.js` + `src/stats.css` (the page), a Stats button on the
  menu. 111 browser tests pass. Checked on a copy of Tyler's log (port
  5182) by script and screenshot, dark and light, World, Africa, Oceania;
  an independent Python count (`tools/check_stats.py`) cross-checks the
  numbers. Builder's calls and placeholders: `docs/decisions.md` ("Stats
  page built", "Waiting on Tyler").
- **2026-11-19: stats page round 1** (Tyler's notes; `docs/decisions.md`,
  "Stats page, round 1"): Recall, smooth stretched colours (Excel red →
  yellow → green; one blue for amounts; red for slow), grey for no data,
  ranked times asked, speed = time until the right click, mix-up grid and
  great-circle lines, a by-day improvement graph. map.js gained
  `setStyle` / `clearStyles` / `pathOf` (panels copy styles). 117 browser
  tests pass; checked by screenshot on a copy of the log, both themes.
- **2026-11-19: stats page round 2** (`docs/decisions.md`, "Stats page,
  round 2"): rank switch for Recall, word-only key, mix-ups once per
  question and only from 3 times, faded Recall colours under straight
  lines, asks per day/week/month. `sketch/progress.html` + `progress.js`:
  four progress-graph mock-ups on real data, **waiting on Tyler's pick**
  (whatever he picks moves into stats.js / stats-page.js and replaces
  "time to the right click, by day"). 117 browser tests pass.
- **2026-11-19: Rolling Recall** (Tyler's pick, option 4) replaces the
  by-day time graph on the stats page: All in ink, regions faint; click a
  line or name to focus it (blue, readout follows). `stats.rolling`.
  The progress sketch is frozen. 117 browser tests pass.
- **2026-11-19: stats page round 3** (`docs/decisions.md`): the region
  filter is about countries everywhere (rounds seen through it are "part"
  rounds with only those questions and their time), Rolling Recall over
  200 named by region, Speed in Recall colours, views reordered, thicker
  mix-up lines. 117 browser tests pass.
  **Next:** Tyler uses it and reacts; Stage 3 on his go-ahead.
- **2026-11-20: stats page layouts sketched** (Tyler: disorganised, not
  intuitive). `sketch/stats-layout.html?layout=a|b|c|d`: A chapters,
  B tabs, C map is the page (drill-down column), D written report; all
  four rearrange the real page's sections and load `src/stats-page.js`,
  which gained opt-in hooks for it (`geoStats.onChange` and friends).
  **Waiting on Tyler's pick** (`docs/decisions.md`, "Stats page layouts,
  sketched"). Config `atlas-cognita-stats-2` (5184) also serves the log
  copy, for when 5182 is taken.
  **Round 2 of C** (Tyler's favourite; `docs/decisions.md`, "Stats layout
  C, round 2"): the column follows the view, a region switch on top,
  mix-up groups, a Map | Time switch (Time: calendar coloured by the view,
  a chart under it, days / time of day / modes in the column), raw tables
  behind Tables. stats-page.js gained `pickGroup` and `setDay` hooks.
  **Round 3:** no A–D bar on C, labelled trend line, Lately + By week on
  Time (no worst days), overlapping mix-up groups (cliques) that zoom the
  map. **Round 4:** no bottom bar; views as tabs over the picture with
  Map | Time, Tables, Stats; region switch + one filter line (opens the
  filters) in the column; By value / By rank on the map by its key.
  **Round 5:** the column is the same on Map and Time (By mode moved
  into it; the Time column is gone); view tabs on top of the column,
  Map | Time on the left over the picture; region and filters are icon
  buttons that open panels under the title; Time screen centred.
  **Round 6:** view tabs as plain joined buttons in a sticky bar; the
  title opens the region panel; a click outside closes panels; shorter
  captions; row hover keeps ink text.
  **Round 7:** Asks per day key and switch under the chart, shorter
  outcome words, centred view tabs, Rolling Recall / Rolling median
  captions.
- **2026-11-21: layout C is the stats page.** `stats.html` loads
  `src/stats-layout.js` (+ `src/stats-layout.css`), which moves the page's
  sections into place, imports `src/stats-page.js`, and draws the column and
  Time screen from `window.geoStats`. The sketch is frozen. `map.js` draws
  hovered places and places with an outline mark (`outlineClasses`) over
  their neighbours, so whole outlines show. 118 browser tests pass.
- **2026-11-21: code review** (Tyler asked: is the code sound after many
  rounds; back end only, no change to the look). Fixed: the server let any
  web page write to the log (now Host + Origin checks), served private files
  under other spellings (`/LOG/…`, `/src/../log/…`; now an allowlist,
  `PUBLIC`), and let a second server share its port on Windows (now
  exclusive). The store sends in batches, drops sent events by identity and
  splits page-close beacons. Session ids start with the time, so two can't
  clash. The game reads today's asks through `history.js`. Panels follow
  the main map through `map.onChange` instead of replacing its methods; a
  repeat flash restarts. One 60 s rule (`history.clickMs`), one rolling
  window (`stats.rollingWindow`), one scope filter (`sets.placesInScope`),
  shared page helpers (`src/ui.js`), `stats-page.js` exports `ready`, and
  remembered stats state is checked field by field. Launch configs take
  the port from `PORT`. 124 browser tests and 9 server tests
  (`python tools/test_serve.py`) pass; stats numbers match check_stats.py.
- **2026-11-21: typing mode** (Tyler's spec, worked out in conversation;
  `docs/decisions.md`, "Typing mode"). Question type `name`: the map shows
  the country (blue; a pin on plain land in Hard) and you type its name in
  a box in the bar. Menu row "Question: Click | Type". Easy forgives one
  letter; keys are Alt + the usual letter; World rounds zoom to each
  question (3x, or 8x for small places). Hard's pins come from
  `data/sets/world/pins.json` (`tools/build_pins.py`: 75 km from every
  other place, else one fixed spot), picked inside the region's frame.
  Round 2 (same day): Hard colours nothing during the round, no hover in
  typing rounds. After a miss the answer is the heading. The bottom bar
  is Tyler's B from `sketch/bar.html` (now frozen), for click and typing
  rounds: mode tag, first-try %, time on the left; the box in the middle;
  keys on the right. No lat/long readout and no tries shown any more.
  Oceania's south-east panel box is 24.4°S to 6°S (shorter).
  Round 3: typing modes are now Easy (2 tries, borders), Normal (plain
  land, only the asked country outlined), Hard (pin); only Easy forgives
  a letter (`QUESTION_MODES`, `modeRules`). A green ring (`map.ripple`)
  marks a right answer on plain land. Lines carry `tries`. The progress
  number is in Silkscreen. 159 browser tests pass. The stats page stayed click-only until 2026-11-27. 154 browser
  tests pass (156 after round 2); checked by screenshot. **Next:** Tyler plays it and reacts;
  a Click | Type switch on the stats page when he asks.
- **2026-11-21: capitals** (layer `capital`; `docs/decisions.md`,
  "Capitals"). Menu row "Quiz: Countries | Capitals". (First version:
  click the capital's dot, type with a pin on it; replaced the next day by
  the ladder, below.) Close-up panels for Rome/Vatican,
  Kinshasa/Brazzaville, Jerusalem/Ramallah (removed 2026-11-27).
  Data: `data/sets/world/layers/capital.json` from
  `tools/build_capitals.py`. **Capitals answers are not saved**
  (`PAUSED_LAYERS` in main.js) until Tyler says to start. 173 browser
  tests pass. **Next:** Tyler plays it; his calls on which capitals count,
  wording and look.
- **2026-11-22: small changes from play** (`docs/decisions.md`, "Small
  changes from play"). Typing: the pin shows on the main map and in a panel;
  a speck of an island asked gets a dot in its panel; region rounds can
  zoom and go back to the whole region for each question; Hard outlines the
  latest answer in its colour; Normal has no green ring. World typing zoom
  is now per country (`TYPING_ZOOM`: the main piece takes a quarter of the
  window, less zoom where there's no sizeable land near; Hard keeps 3x/8x
  with the same open-ocean limit). Keys: Esc pauses, M (Alt+M) is the menu,
  no P. Data: Somaliland and Northern Cyprus are merged into Somalia and
  Cyprus (`dissolve` in build_data.py), so no line runs through them. 176
  browser tests pass.
- **2026-11-22: capitals as a ladder** (`docs/decisions.md`, "Capitals as a
  ladder"). Capitals' modes are rungs and the Click | Type row is hidden:
  Easy names a capital and you click its country (every capital marked);
  Normal shows the country with every capital marked and you type it; Hard
  shows the country, you type the capital, then place it (the place step,
  `round.step` in game.js; within `placePx`, 12 px for now, undecided, or
  it's a miss). Placing clicks log as type `place` (readers skip it; still
  not saved). The Hague, Putrajaya, Cotonou, Abidjan and Bujumbura no longer
  count. 175 browser tests pass. Capitals are small land-coloured circles with a border edge
  (`pointShape`); in Easy the hovered country's grows and steps its colour (`hoverCapital`);
  the asked country looks hovered, its capital big, blue, white-edged. 176 browser tests pass.
- **2026-11-22: US states** (`docs/decisions.md`, "US states"). A second
  map set `us` (`tools/build_us.py`; 50 states + D.C. asked, ids `US-CA`,
  neighbours drawn), one scope `all`. Menu row "Map: World | US states"
  (`SETS`, `chosenSet` in sets.js: `?set=`, else remembered
  `atlas-cognita.set`, else World); switching reloads the page. Alaska and
  Hawaii are **insets** (`LAYOUT.us`, panel `inset: true`): drawn only
  there (the main map gets `mainShapes(set)`), always shown, not hidden by
  [I]. Wording uses the set's `noun`. 188 browser tests pass.
  **State capitals** (same day): `data/sets/us/layers/capital.json` from
  build_us.py (1:10m places); the capitals ladder works on it as is; D.C.
  has none, so 50 asked; not saved (`PAUSED_LAYERS`). Menu counts follow
  the quiz. 193 browser tests pass.
- **2026-11-22/23: flags** (`docs/decisions.md`, "Flags"). Tyler's call:
  two Seterra-like modes with **no map** (a deliberate exception to PLAN.md's
  scope rule). Menu: Quiz "Countries | Capitals | Flags" (Flags: World
  only); the Question row picks Click (a country is named, click its flag
  in a grid of the region's flags, shuffled once per round) or Type (a flag
  is shown, type its country; spelled right, no forgiveness; the grid has a
  minimum and maximum flag size, at most 8 columns, centred, and scrolls; the
  end screen marks each flag with a tick or cross in its corner). No mode row (rounds run
  as `normal`; `LAYER_MODES.flag`). `src/flags.js` is the board;
  `html[data-layer="flag"]` hides the map. Data: `layers/flag.json` +
  `layers/flags/<id>.svg` from `tools/build_flags.py` (flagcdn.com pack,
  true shapes). **Not saved** (`PAUSED_LAYERS`). 203 browser tests pass.
  **Next:** Tyler plays it; his calls on the look and wording.
- **2026-11-23: US state flags** (`docs/decisions.md`, "US state flags"):
  `data/sets/us/layers/flag.json` + `flags/` from `python -I
  tools/build_flags.py us` (Wikimedia Commons files in `.cache/us-flags/`;
  flagcdn has no state flags). 51 flags with D.C.; Flags wording follows the
  set noun. Not saved. 206 browser tests pass.
- **2026-11-25: world cities, candidate list only** (`docs/decisions.md`,
  "World cities: candidate list"). `python -I tools/build_lakes.py    Natural Earth ne_50m_lakes, a hand list (LAKES) -> data/sets/world/lakes.geo.json
                        (big lakes the map paints over the land; World only)
tools/build_city_candidates.py`
  writes `docs/cities/candidates.md`: Kearney GCI 2025 + Mori GPCI 2025
  (`tools/city_sources/*.tsv`, copied by hand from the reports' PDFs; the
  kearney.com web pages don't load for fetch tools), Natural Earth sizes,
  region shares, and a size top-up from everything outside the top 75
  (`CORE`, for reference). No game code. **Decided:** the combined top 75,
  nothing added by size, with Tyler's swaps (`picks.tsv`: + Cape Town,
  Nairobi, Lagos; - Düsseldorf, Lima, Bogotá).
- **2026-11-25: Cities is in the game** (layer `city`, World only;
  `docs/decisions.md`, "World cities: how it plays" and "built").
  `tools/build_cities.py` -> `data/sets/world/layers/city.json` (75; ids
  `city:<slug>`, each with `country`). sets.js gives `set.cities` /
  `set.cityById` (targets that look like places: name, anchor, region);
  `placesInScope(set, scope, 'city')` and `pinSpots` know them. Click:
  the cities are map points (`setPoints`) with click areas on (app.css,
  `data-layer="city"`); Hard judges by ground distance (`cityAt`,
  `placeKm`). Type: `createCityNames` (names.js) reads city + country in
  one box. `LAYER_MODES.city` in game.js. No island panels
  (`NO_PANELS`, layout.js). **Not saved** (`PAUSED_LAYERS`).
  Same day, Tyler's notes: city dots have their own tokens (`--map-city*`;
  they had vanished on plain land), Type Hard shows the asked dot instead of
  a pin. Round 2: dots in about the hovered land's colour with a grey edge,
  and the city a click would hit grows quickly (`hoverPoint`, shared with
  Capitals Easy; click areas `CITY_HIT_PX` via `map.setPointHitRadius`).
  Then Tyler's picks from `sketch/city-dots.html`: dot inside and hover
  colours and edge per theme in tokens.css (dark: a step lighter than the
  land; light: lighter than the land, white on hover; edges darker than the
  land, a little lighter on the light map). Colours decided. Tyler's answers
  on the placeholders: city-states named once (`cityLabel`), no distance
  before the last Hard miss, plainer typing feedback; Click Hard's rule
  waits on `sketch/city-hard.html`.
- **2026-11-25: small "Waiting on Tyler" items settled** (`docs/decisions.md`,
  "Small ... settled"). Cities Click Hard and Capitals Hard placing: 75 km
  or 6 px, whichever is more (`PLACE` in game.js, `placeReachPx` /
  `cityAt` in main.js, panels on their own scale). Capitals Hard spelled
  right; capitals feedback like Cities. US reveal line "Texas is in the
  South." (build_us.py, rebuilt). "I don't know" is "Skip" (S). 224
  browser tests pass.
- **2026-11-25: Atlas Cognita, and several capitals.** The game is called
  Atlas Cognita (page, menu, caption, stats, tests page, server window,
  README, shortcut script; not the folder, the storage keys or the launch
  configs). Six countries have several capitals (`also` + `role` in
  capital.json, `roles` in build_capitals.py): every capital is a round
  target and a dot (`set.capitalTargets`, ids `ZAF~cape-town`, `answer` =
  the country; `questions.answerId`; game.js locks and "go on" by the
  answer). Easy asks each; Normal and Hard ask the country once per
  capital in a row (`groupByAnswer`), any order (`round.chosen`,
  `capitalsLeft`, `capitalShown` in main.js; `createCapitalNames` gives
  `capital` and `done`). 229 browser tests pass.
  Then: storage keys `atlas-cognita.*` (`src/storage.js` moves the old
  ones), preview configs `atlas-cognita*`, shortcuts remade (Desktop, Start
  menu). In code the name is `atlas-cognita`. 231 browser tests pass.
  223 browser tests pass. **Next:** Tyler plays it; his calls on wording,
  the dots' colour and sizes, 100 km, spellings.
- **2026-11-25: one dot for capitals and cities** (`docs/decisions.md`,
  "Capital dots like the cities'"). Both use the cities' colours and edge
  at one size (`--map-point*` in tokens.css: 1.2x at rest, 1.8x hovered or
  asked; about 7.9 / 11.9 / 12.8 px across). Behaviour stays per layer.
  231 browser tests pass.
- **2026-11-25: muted colours, Hard fade, Exit** (`docs/decisions.md`,
  "Muted colours, Hard fade, Exit while paused"). Settings toggle
  `muted` (`data-colours="muted"`, 40% less chroma; a TOGGLES entry with
  `when` sets its attribute when on). Countries Hard (click and type) fills
  the latest answer, then fades it after 3 s (`fadeLatest`, class
  `faded`). Exit (key X) only while paused, replacing Undo and Skip.
  232 browser tests pass.
- **2026-11-25: big lakes** (`docs/decisions.md`, "Big lakes"). 21 lakes
  (Great Lakes, Victoria, Baikal, Titicaca, ...) from `tools/build_lakes.py`,
  painted over the land in the sea's colour (`createMap({ lakes })`), in
  every mode; a click on one is water. Game and stats maps, not panels.
  233 browser tests pass.
- **2026-11-25: menu redesign, sketched** (`docs/decisions.md`, "Menu
  redesign, sketched"; the builder's notes before comparing with Tyler's
  are `docs/menu/builder-notes.md`). `sketch/menu.html`: What / Where
  (United States is a Where) / Level / Play in a column, a live preview of
  the round on the right; Level as one scale per quiz or as Click | Type +
  Easy | Normal | Hard (corner switch, keys 1/2, `?v=`). No game code
  changed. **Round 2** (Tyler's notes): the US under North America
  ("Within"), Click | Type + modes only, the sentence behind an info icon,
  and the preview three ways (`?p=a|b|c`: game tuned, annotated close-up,
  diagram). Round 1 frozen at `sketch/menu-round1.html`. Tyler may add a
  separate home screen later. **Round 3:** Where is a tree (North America
  opens like a folder to the United States), switches for What as a
  dropdown and for the button style (Current / Marker / Raised), Play
  fixed at the bottom with the info line above it. **Round 4:** What is a
  dropdown (no captions); switches for the North America mark (chevron,
  on hover, arrow right, always open) and buttons (Current / Ink / Bar);
  Stats and Settings at the very bottom. **Round 5:** the chevron after
  North America's name (or before its count), a blue (i) alone, the
  original buttons only, switches for ruled headings and for Question /
  Mode's labels (beside, divided, above, none). **Round 6:** those picked
  and fixed (plain headings, chevron after the name, no labels); a plainer
  dropdown. **Round 7:** a line between the dropdown's pick and its
  options, a Boxed dropdown on a switch, and Tyler's keyboard scheme: Tab
  between sections, a lone Shift tap steps to the next option, Tab picks
  it and moves on (help line by the (i) while using keys). Dropdown: Plain
  only, corner notch fixed (2026-11-26). **Right panel, round 8:** a
  Thumbnail preview (question big, special signs enlarged on a close crop,
  typing box and rule tags big at the bottom); Diagram in the same frame.
  Round 9 (Tyler picked Thumbnail): one standard description (task +
  ordered rule tags, checked against the game's rules), thin caret,
  less zoom, all-sides vignette, Bibata-like pointer. Round 10: no side
  fade, example hovered with the pointer beside it, flags 2 x 2, Hard's
  last answer faded, five cursor looks on a switch; then the rounded one
  only, smaller and rounder. **Waiting on Tyler.**
- **2026-11-26: mode rules audit** (`docs/decisions.md`, "Mode rules
  audit"). Type Easy (Countries, Cities) now plays like click Easy: 3 tries,
  answers stay coloured and are locked; still one letter forgiven. Capitals
  Normal is spelled right, so only Type Easy forgives a letter. Proposals
  for the other irregularities wait on Tyler. 234 browser tests pass.
  Then built: one colour ladder (Easy all, Normal latest, Hard latest then
  fades; typing Normal no longer colours nothing), the fade in every Hard
  without borders (Cities too), a ring in Cities Type Hard, panel placing at
  the main map's reach, zoom in every mode and region
  (`SETTINGS.zoomInRegions` true). 237 browser tests pass.
  Flags Click is 2 tries (was 3).
- **2026-11-26: the new menu is in the game** (Tyler: "build the menu into
  the real game"; design from `sketch/menu.html`, now frozen;
  `docs/decisions.md`, "Menu built into the game"). `src/menu.js` +
  `src/menu.css`: a column (`<aside id="menu">`, left of the map) with What
  (dropdown), Where (tree; the US set sits under North America, `SETS`
  `under` in sets.js), How (Click | Type, Easy | Normal | Hard), the (i),
  Play, Stats, Settings; the thumbnail preview on its own maps in
  `#menu-preview` (the round's `#map` hidden while the menu is up). Play on
  the other set reloads with `?set=<id>&play=<scope>` (main.js
  `playElsewhere`; boot starts the round). Where is remembered
  (`atlas-cognita.where`). Keyboard: Tab between sections, a lone Shift
  tap steps, Tab picks (main.js `onKey` leaves the menu to menu.js).
  242 browser tests pass.
- **2026-11-26: code review 2** (Tyler: is the code sound before the last
  features; back end only). Record: `docs/review-notes.md`. Fixed: slow
  highlights (`map.batch`: one raise and one onChange per place; a World
  round's colours took ~200 ms per update, now ~5), first_today read before
  a round can start and following the day (`seenReady`, `createSeenToday`),
  the server reads a POST's body before any reply (Windows reset the
  connection: the flaky server test), one refit at most on the flag board.
  One place for each shared rule: `roundChoice` and `MODE_LABEL` (game.js),
  `fadeLatest` from `modeRules`, `QTYPE_LABEL` / `layerLabel`
  (questions.js), `setRoundLook` and `esc` (ui.js), `readKey` / `writeKey`
  (storage.js). Left, recommended before a fifth quiz: main.js branches on
  the quiz everywhere; one object per quiz would hold its wording. 253
  browser tests and 9 server tests pass.
- **2026-11-26: one object per quiz** (Tyler's yes to the review's
  recommendation; `docs/review-notes.md`, "Follow-up"). `src/quizzes.js`:
  the facts per quiz (targets, `mapId`, `points`, reader, names, label, tag
  words; no DOM: the stats page and a scheduler can use it).
  `src/quiz-text.js`: every sentence per quiz, and the menu's task, thumbnail
  question and rule tags. main.js asks `quiz()` / `words()`; no layer tests
  left there. 257 browser tests pass.
- **2026-11-26: Pause tracking** (`docs/decisions.md`, "Pause tracking").
  A Settings toggle (`trackingPaused`, remembered): while on, no line is
  saved (main.js `unsaved`), the menu note says tracking is paused and the
  mode tag says "not saved". 254 browser tests pass.
- **2026-11-26: home page, sketched** (`docs/decisions.md`, "Home page,
  sketched"). `sketch/home.html?v=a|b|c`: A Plate (the world drifting
  under the title, entries preview on the map), B Contents (a line globe
  beside a table of contents), C Specimens (every country's silhouette in
  Recall colours). Real data and the game's own settings; switches in the
  corner speck or keys 1 2 3, T. No game code changed. **Waiting on Tyler's
  pick**, and the repo URL (no remote yet).
  **Round 2** (Tyler picked Plate; `docs/decisions.md`, "Home page, round
  2"): still map, four entries (Play, Stats, Settings, Info) higher up, no
  hints or caption, days played + asks in all, Tab through the entries and
  the settings, dots switch (none / capitals / cities / both, keys 1-4).
  `sketch/info.html` + info.js: the Info page, with the credit. Round 1 is
  frozen at `sketch/home-round1.*`.
  **Round 3** ("Home page, round 3"): the bar back (lat/long only), round
  1's zoom turned so the least big land is cut (28°E at 1360 × 800), keys
  1-4 pick the entries, no streak, no dots by default, and hovering Play
  colours every region at once (`?play=regions`; `?play=last` is round 2's).
  **Round 4:** map zoomed out a little, lowered (gap above the Arctic),
  8° further west; no region names on Play's preview; Info's back link is a
  "Home" button; "Lat/long lines" in Settings (the game's menu too).
- **2026-11-26: warm colours, sketched** (`docs/decisions.md`, "Warm
  colours, sketched"). `sketch/warm.html`: a still Europe round on four warm
  light papers (Cream, Manila, Butter, Old atlas) and three answer-hue sets,
  by swapping tokens.css's raw palette names only. Tyler's picks: **Old atlas** paper, **Radix** answer hues.
  **Built as a fourth theme, Warm** (Settings: Auto | Light | Dark | Warm;
  `data-theme="warm"`, `--atlas-*` palette + a roles block in tokens.css;
  always light). Light and Dark unchanged. 258 browser tests and 9 server
  tests pass; checked by screenshot (menu, round, stats). **Tyler: don't implement
  until he has approved and tested the colours.** No game code changed.

- **2026-11-26: the home page is in the game** (`docs/decisions.md`,
  "Home page built"). `home.html` (+ `src/home.js`, `src/home.css`) is the
  server's `/`: the world map with 01 Play (menu), 02 Stats, 03 Settings
  (in place), 04 Info (`info.html` + `src/info.js`); keys 1-4; hovering
  previews on the map. The menu has Home. `sketch/home.*` and
  `sketch/info.*` are frozen. 265 browser tests and 10 server tests pass.
  **A running server must be restarted** to serve the new pages.
- **2026-11-27: stats page shows typed answers; dropdowns** (`docs/decisions.md`,
  "Stats page: Type answers and dropdowns", and its round 2). The column's
  bar has two dropdowns in the menu's style, What (only Countries counts
  yet: `STATS_LAYERS`) and the view; under it the old title, the globe, a
  clock and the filter button open lists in the same style (`#list-region`,
  `#list-time`, `#list-filter`); Click | Type is in the filters as ticks, either
  or both (state `qtypes`; both pools them). Fresh start
  (`DEFAULT_STATE`): Recall, World, all time, Click and Type, Easy and Normal. `.dd` is now in app.css; stats-layout.js `drawPicks`,
  `fillList`, `setPop`; stats-page.js exposes `toggleQtype`, `setView`,
  `setRange`, `toggleMode` on `window.geoStats`. No "First ask of the day" filter.
  `check_stats.py --qtype name --set world` cross-checks typed numbers.
  267 browser tests pass; checked by screenshot (dark, light, US set).
  Then (same day): the stats page opens on World (`?set=` only; the menu's
  Stats opens plain stats.html); the region list is a tree with United
  States under North America (`regionItems`, `geoStats.openSet` reloads on
  that set, carrying the filters); Rolling Recall is 420 px tall, draws the
  4 best and 4 worst places plus "..." (the rest) in a one-region scope, and
  its scale starts under the lowest line (`docs/decisions.md`, "Stats page:
  the United States, and Rolling Recall by country"). Rolling median time (Speed)
  is the same chart (`renderRolling` draws either, by the view); hovering a
  name lights its line (blue). In Recall, places never missed are one "..."
  line of their own; the other "..." is the rest. Rolling windows grow from the
  5th ask to 200 (all) or 40 (parts), then roll (`stats.js` `rolling`,
  `rollingMedian`, `ROLL_FROM`).
  **Next:** the other quizzes on the stats page (Tyler: easy ones first).
- **2026-11-27: US neighbours are backdrop** (`docs/decisions.md`, "US map:
  neighbours are backdrop only"). `"backdrop": true` on the US set's
  countries (build_us.py); map.js `idOf` / `isBackdrop`: a click on one is a
  click on the sea, no buffer reaches it, arrow cursor. 266 browser tests
  pass (with the default theme: a saved Warm theme fails one capitals
  colour test).

- **2026-11-27: Typing Hard's pin gap is 75 km again** (was 50;
  `docs/decisions.md`, "Pin gap back to 75 km"). Fixed pins: World 35, US 7.
  268 browser tests pass.
- **2026-11-27: Type Hard fades sooner**: the latest answer starts to fade
  after 1.5 s in typing rounds (`FADE_MS.typed`); click Hard keeps 3 s.
  268 browser tests pass.

- **2026-11-27: Capitals and Cities on the stats page, and saved**
  (`docs/decisions.md`, "Stats page: Capitals and Cities"). `PAUSED_LAYERS`
  is Flags only. Capitals lines name the capital their question ended up
  about (`capital`); history.js folds `place` lines into their question
  (too far = miss) and counts a capitals ask under the named capital.
  stats-page.js: `STATS_LAYERS` location/capital/city; per quiz targets
  (`targetById`, `targetsIn`), capitals' dots as `pt:<id>` on the map,
  countries filled with their capitals pooled (`countryStats`), mix-ups by
  country (`mixAsks`); `geoStats.setLayer`, `setHas`, naming helpers for
  stats-layout.js. `check_stats.py --layer capital|city --qtype all`.
  278 browser tests and 10 server tests pass.
  Same day: the game menu greys a quiz or place the other lacks but lets
  it be picked (`whereHas` in menu.js); **stats playground**
  `sketch/playground.html` frames `stats.html?fake&seed&days&skill`, which
  reads no log and draws made-up play from `src/fake-log.js`. Capitals'
  close-up panels (Rome, Kinshasa, Jerusalem; `layerPanels`) are removed;
  instead capital and city dots nearly on top of each other (under 4 px)
  are nudged apart just enough to show both (map.js `spreadPoints`,
  `setPointSpread`; clicks that place a spot are still judged by true spots).
- **2026-11-27: menu thumbnail wording**: "Last answer stays" (was "Last
  answer only", now shown on the thumbnail), "Random pin" (was "Pin only");
  Oceania Easy's thumbnail has Australia red (`SAMPLE_RED`, menu.js).
  284 browser tests pass.
- **2026-11-27: desktop app** (`docs/decisions.md`, "Desktop app"). Tyler:
  no browser tab, really installed, no Python running; friends (Windows
  and Mac) download it; public GitHub repo `Neffty87/atlas-cognita`,
  GPL-3.0. A Tauri 2 shell (`src-tauri/`) around the unchanged pages:
  `tools/build_app.py` copies the pages, src, data, vendor into `dist/`;
  the window opens `home.html`; `main.rs` has `log_append` / `log_read`
  on `clicks.jsonl` in the app data folder (Windows
  `%APPDATA%\com.atlas-cognita.game\`). `store.js` uses them when
  `window.__TAURI__` is there, else the server as before. **In the app a
  missing file comes back 200 with the start page**, so optional data goes
  through `fetchJson` (sets.js). Info links open in the system browser
  (opener plugin). Icon is a placeholder (`tools/build_icon.py`). Tyler's
  log was copied into the app folder on 2026-11-27 (5018 lines); from then
  on the app's file is his real log. Releases: tag `v*` →
  `.github/workflows/release.yml` builds Windows + Mac (universal, ad-hoc
  signed) into a draft release. 286 browser tests pass; the built app was
  checked over its debugging port (pages, US set, saving, stats).
  Same day: every commit's email rewritten to the noreply address (old
  history kept locally under `refs/original/`), **public repo
  https://github.com/Neffty87/atlas-cognita** (remote `origin`, branch
  `master`), tag `v0.1.0` built both installers; **v0.1.0 published
  2026-11-29** (https://github.com/Neffty87/atlas-cognita/releases). Tyler's app is installed (`%LOCALAPPDATA%\Atlas
  Cognita\`); the Desktop and Start-menu shortcuts open it, nothing runs
  play.bat (don't rerun `tools/make_shortcuts.ps1`: it would point them
  back). A `refs/codex/...` checkpoint ref holds a visual-inspiration
  image: push branches and tags by name, never `--all` / `--mirror`.

## Working agreement

Same as `personal-web`: Tyler owns look, feel, wording and naming; Claude owns
the technical side. Anything creative not yet decided is a plain, visible
placeholder listed under "Waiting on Tyler" in `docs/decisions.md`. Commit
after each working step (see PLAN.md); never push or rewrite history unless
asked. `log/clicks.jsonl` is Tyler's data: never commit it, never edit it.

**In a round, every action other than clicking the map has a key.** In
every round, Click and Type alike, the keys are Ctrl + a letter (Cmd works
too; since 2026-12-23), Esc is Pause, and in typing rounds Enter answers
and Tab goes round the box and the bar's buttons (`wrapBarTab`). When
adding a button to the round, give it a `data-key` (see the top of
`src/main.js`); the key shows on the button and pressing it clicks the
visible button that has it. Current keys: Ctrl+Z (undo; also Backspace in click rounds), Ctrl+S
(Skip; "I don't know" until 2026-11-25), Esc (pause / resume), Ctrl+I (island
panels, where a region has them), Ctrl+X (Exit) and Ctrl+D (Exit without saving; both shown only while paused, in
Undo and Skip's place; M until 2026-11-25). **The menu and end screen have no keys** (Tyler doesn't want them);
they work with Tab / Shift+Tab instead, with a focus ring when moving by
keyboard. End screen: buttons in visual order, Tab wraps inside the panel,
focus on Replay misses, else Play again; Tab goes on to the side menu. Menu (Tyler's scheme, 2026-11-25):
Tab moves between sections (What, Where, Question, Mode, Play, then the side
menu's links; since 2026-12-23), a tap of Shift alone steps to the next option in a section, Tab
picks it and moves on, Enter picks it and stays, Esc goes back; focus
starts on Play; a help line shows above Play while keys are in use.

## Layout

```
home.html               the home page, the server's "/": src/home.js draws the map (canvas), the four
                        entries (keys 1-4), the numbers; src/home.css styles it and info.html
settings.html           the settings page (theme, map, island panels, pause tracking, Export, keys, reset), laid out like
                        Info: src/settings-page.js + .css. Other open pages follow through the `storage` event
src/side.js             the section menu: a strip of symbols at the left edge of every page but the home page, opens on
                        hover, hidden during a round; mountSide(here, { go }). Looks: #side in app.css
src/example.js          the small picture of a round (menu, settings page): partway() plays a round ahead,
                        createExample(box).show(choice) frames index.html?example (main.js showExample:
                        no menu, focus, clock or log)
info.html               the Info page (quizzes, projection figure, sources, credit); src/info.js counts and draws
index.html              the menu and the rounds: #menu column, #end column, map (+ #ticks, #hud, #menu-preview), bottom #bar
                        (#mode-tag #score #timer, #answer, #keys), saving warning
src-tauri/              the desktop app (Tauri 2): main.rs (window + log_append/log_read), tauri.conf.json,
                        capabilities/, icons/ (from app-icon.png, a placeholder: tools/build_icon.py)
tools/build_app.py      copies the game's files into dist/ (what the app bundles); run by cargo tauri build
.github/workflows/release.yml  tag v* -> Windows + Mac builds on a draft GitHub release
LICENSE                 GPL-3.0
play.bat                double-click: starts the server if needed, opens the browser (the pre-app way)
tools/make_shortcuts.ps1  makes the Desktop + Start menu "Atlas Cognita" shortcuts to play.bat and
                        removes the old "Geography trainer" ones (rerun if the folder moves)
src/main.js             boot, screens, wiring (map ↔ game ↔ store, menu); ?set=<name> picks the map set,
                        ?play=<scope> starts a round on load (Play on the other set)
src/menu.js             the menu: What / Where (tree) / How, Play, its keyboard, and under the example
                        the colour key and the rules (quiz-text.js facts)
src/menu.css            the menu's styles (named values only; a test checks)
src/map.js              draws a set with D3 (Equal Earth), dots + click areas, highlights. No questions.
                        batch(fn): many marks at once (one outline raise, one onChange per place)
                        onZoom(fn) fires after every redraw; project/unproject; center;
                        distanceTo / resolveClick for Hard mode's click buffer
src/ticks.js            degrees along the map's left and bottom edges (thinned when crowded)
src/layout.js           presentation per set and scope: view changes (World fit, North America nudge)
                        and the island panels' areas, places and enlargement; US insets (Alaska,
                        Hawaii) and mainShapes(set) (the main map without what insets draw)
src/flags.js            flags rounds' board, in place of the map: the grid (Click) or one big flag
                        with a wrong country's beside it (Type); marks like the map's. No rules.
src/panels.js           island panels: small maps over the main map; copy its highlights (map.onChange);
                        clicks come back as place ids (main.js answers them)
src/settings.js         theme (system/light/dark/warm), map toggles, muted colours: load/save (localStorage, wrapped) and apply as <html> attributes
src/storage.js          storage keys are atlas-cognita.*; moves old geo-trainer.* keys on first load;
                        readKey / writeKey for one remembered value (blocked storage: not remembered)
                        (imported first by every module that reads a key)
src/zoom.js             World typing rounds: how far to zoom, by area (tuned on sketch/zoom.html)
src/export.js           Export (stats and settings pages; exportPlay): CSV rows (through history.js) and the raw log
src/history.js          THE log reader (Stage 2): raw lines -> asks + rounds, every reading rule
                        ("Log review" in docs/decisions.md). Stats and the Stage 3 tracker use it.
src/stats.js            numbers for the stats page from asks/rounds (filter, summary, streaks,
                        by day/week/place/region/mode/hour, speed, mix-ups, rounds). No drawing.
stats.html              the stats page, off the menu. src/stats-layout.js arranges it (column beside
                        the map, Map | Time; the column's What and view dropdowns, the region,
                        time and filter lists) and loads src/stats-page.js,
                        which fills it; src/stats.css + src/stats-layout.css style it on top of
                        app.css. Map views are the VIEWS list in stats-page.js, which exports
                        `ready` (resolves to window.geoStats) for stats-layout.js to wait on.
src/ui.js               el(), esc(), the number formats, CHEVRON, and setRoundLook (the page attributes a round
                        is drawn by, set by main.js)
src/names.js            typing mode: what was typed -> a place (normalising, ALIASES, AMBIGUOUS, one-letter typos);
                        createCapitalNames(set) for capitals (which capital, several per country),
                        createCityNames(set) for cities (city + country in one box)
src/game.js             rounds: queue, attempts, "I don't know" (skip), undo, pause, mix-ups, score,
                        misses, log-event fields. SETTINGS and MODES live here.
src/quizzes.js          one object per quiz (layer): label, has(set), onMap, dots, several, targets,
                        target, mapId, points, reader, name, entry, image, tag. No DOM, no rules.
src/quiz-text.js        every sentence a round says, per quiz (and its rules as facts, for the menu)
src/questions.js        question types: "locate" (click) and "name" (type; typed: true), per layer
                        (QUESTIONS for countries, CAPITAL_QUESTIONS; questionFor(layer, qtype))
src/sets.js             loadSet(name) (+ pins.json and layers/<id>.json if there), placesInScope(set, scope,
                        layer), capitalOf(set, id), pinSpots(set, id); SETS (the menu's Map row),
                        chosenSet / rememberSet; set.noun (country/state), set.regionNames
src/fake-log.js         made-up log lines for one set (the stats playground, stats.html?fake); seeded
sketch/playground.*     the stats playground: the stats page on made-up play, with switches
src/store.js            the only code that talks to storage (POST/GET /api/log); at-least-once delivery
src/tokens.css          named values: palette, then roles for Notebook light (:root) and dark
                        (prefers-color-scheme unless data-theme="light"/"warm", and data-theme="dark"),
                        and Warm (data-theme="warm": Old atlas paper, always light),
                        then the settings (data-outlines / data-graticule = off). Only raw colours here.
src/app.css             the game's styles, using token names only (a test checks)
style/                  FROZEN style workshop (don't maintain): /style/ dials, sketches.html (round 8),
                        round5/ to round7/; they load stage1-app.css + workshop-tokens.css
                        (copies of the game's CSS from before the restyle)
data/sets/world/        places.json (scopes + places), shapes.geo.json, pins.json (typing Hard's pins),
                        layers/capital.json (capitals), layers/flag.json + layers/flags/ (flags),
                        layers/city.json (cities), lakes.geo.json (big lakes); all built, don't edit by hand
data/sets/us/           US states: places.json, shapes.geo.json, pins.json, layers/capital.json,
                        layers/flag.json + layers/flags/; built
sketch/islands.*        comparison page for the map's fit and small islands (2026-11-18)
sketch/progress.*       four progress-graph options (2026-11-19; Tyler picked 4, Rolling Recall). Frozen.
sketch/stats-layout.*    four layouts of the stats page (2026-11-20); Tyler picked C, now the real page. Frozen.
sketch/bar.*            four bottom bars on a still round screen (2026-11-21); Tyler picked B (changed). Frozen.
sketch/capitals.*       capital markers on the capitals modes (2026-11-22); Tyler's pick is in the game.
                        Frozen (its CSS overrides the game's, so it may drift).
sketch/city-hard.*      Cities Click Hard's forgiveness on the World map (2026-11-25): km / px / either,
                        circles, scale readout, practice, H for just the map. Picked: 75 km or 6 px.
sketch/city-dots.*      the Cities dots' colours (2026-11-25), four tests: edge lighter vs darker;
                        dark map edge x inside; light map which way; light map edge x inside. Tyler's
                        picks are in the game; frozen. Uses the
                        game's CSS, overrides --map-city, --map-city-ring, --map-city-hover per map.
sketch/menu.*          the menu redesign (2026-11-25/26); built into the game as src/menu.js. Frozen
                        (menu-round1.* too).
sketch/home.*          the home page sketch (2026-11-26), round 4; built into the game as home.html. Frozen
                        (home-round1.* too: all three looks).
sketch/warm.*          warm light colour schemes (2026-11-26) on a still round screen: papers A-D,
                        answer hues, Hard / end screen / city dots; swaps --grey-* inline. Waiting on Tyler.
sketch/info.*          the Info page sketch; built into the game as info.html. Frozen.
sketch/capital-dots.*   capitals in the cities' dot look, capitals' behaviour (2026-11-25): Look switch
                        (now / cities' dots / cities' colours at capital sizes), modes, measured sizes.
                        Tyler picked the cities' dots for both at one size between; in the game. Frozen.
tools/build_data.py     Natural Earth → data/sets/world/ (downloads into .cache/, gitignored)
tools/build_us.py       Natural Earth admin-1 (lakes) + countries around + 1:10m places (capitals)
                        → data/sets/us/ (imports build_data.py)
tools/build_capitals.py places.json + Natural Earth capitals + hand FIXES/ALIASES → layers/capital.json
tools/build_flags.py    flagcdn.com's SVG pack (.cache/flagcdn/svg.zip) -> layers/flag.json + layers/flags/<id>.svg;
                        `us`: Wikimedia Commons files in .cache/us-flags/<id>.svg instead
                        (copied unchanged, true shapes; fails unless all 197 askable places have one)
tools/build_city_candidates.py  Kearney + Mori rankings (tools/city_sources/) + Natural Earth
                        -> docs/cities/candidates.md; its final list feeds build_cities.py
tools/build_cities.py   the final 75 -> data/sets/world/layers/city.json (Cities rounds)
tools/build_pins.py     built shapes + Natural Earth capitals → data/sets/<set>/pins.json (needs numpy;
                        run without -I, numpy is a user package). Rerun after build_data.py /
                        build_us.py: `python tools/build_pins.py [world|us]`
tools/serve.py          static server + /api/log + /api/ping, 127.0.0.1:5180. Serves only PUBLIC
                        (top-level names); refuses other Hosts, other Origins' POSTs, a shared port
tools/test_serve.py     checks for serve.py (stdlib unittest, scratch log, free port)
tests/                  browser tests (index.html, tests.js, fixtures/sets/mini)
vendor/d3.min.js        D3 7.9.0
vendor/fonts/           Silkscreen and VT323 pixel fonts (SIL OFL, licence files beside them)
```

Never load `shapes.geo.json` or `vendor/d3.min.js` into context; inspect them
with a script.

## Running it

- Python 3.13 and git are installed; Node is not. No build step for the
  browser version.
- **Desktop app:** Rust (`~/.cargo/bin`, not on Bash's PATH: `export
  PATH="$HOME/.cargo/bin:$PATH"`), VS 2022 Build Tools (C++), `cargo tauri`
  (tauri-cli 2) and `gh` (`/c/Program Files/GitHub CLI/gh.exe`, signed in
  as Neffty87) are installed. `cargo tauri build` (about 1-2 min after the
  first) → `src-tauri/target/release/bundle/nsis/*-setup.exe`. **The built
  app writes Tyler's real log** (the app data folder): to look inside it,
  start the exe with `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9229`
  and use the DevTools protocol, but never save test lines there (or copy
  the file aside first and put it back). Commits use
  `272967116+Neffty87@users.noreply.github.com` (repo config).
- **Timing the app itself:** build a copy with another `identifier` (its own
  data folder, so never Tyler's log), `cargo tauri build --no-bundle --config
  <file>` with `CARGO_TARGET_DIR` under `.cache/`; start it with the DevTools
  port as above and send `Input.dispatchMouseEvent` wheel events (a pinch is
  Ctrl + wheel). A script timing in the page misses the graphics chip's
  work; time the frames, or take a trace.
- **Port 5180 is Tyler's** (play.bat, real log). Claude's `atlas-cognita`
  config in `.claude/launch.json` runs on **5181 with a scratch log**
  (`--log .cache/preview-log.jsonl`). Never point a Claude-run server at
  5180: play.bat sees it answering, doesn't start its own, and when the
  session stops its server Tyler's clicks pile up unsaved (2026-11-17: 62
  held clicks). The configs give no port argument: the preview tool sets
  `PORT` (its configured port, or a free one when that's taken, as when
  another session holds 5181). A server can't share a port that's in use,
  so a stray one fails to start rather than joining Tyler's.
- Server by hand: `python tools/serve.py [port] [--log path]` (default 5180,
  or `PORT`; `--log` and `GEO_TRAINER_LOG` are relative to the project).
- Server checks: `python tools/test_serve.py` (own port, temp log).
- **Stats on real data:** the `atlas-cognita-stats` config runs on **5182**
  with `--log .cache/stats-log.jsonl`. Refresh that copy first
  (`cp log/clicks.jsonl .cache/stats-log.jsonl`); never point it at the real
  file. `python -I tools/check_stats.py .cache/stats-log.jsonl` counts the
  same numbers independently. `window.geoStats` on the page is
  `{ set, map, history, cur, placeStats, state }`.
  For long spans, `atlas-cognita-long` (5183) serves a 900-day synthetic log
  (`.cache/long-log.jsonl`; regenerate it if .cache was cleared).
- Tests: http://127.0.0.1:5181/tests/ (preview config). Every line should say ok;
  `window.testResults` is `{ passed, failed, failures }`. Quicker in three
  parts side by side, each on its own server: `?part=1/3` on 5181, `2/3` on
  5185 (`atlas-cognita-tests-2`), `3/3` on 5186 (`atlas-cognita-tests-3`).
  `?only=flags` runs the groups with that in their name. Load failures
  ("the game did not start", "did not load") were the server refusing
  connections (a queue of 5) until 2026-12-23; it now queues 128
  (`request_queue_size` in serve.py), so look into one if it comes back.
- Rebuild data: `python tools/build_data.py` (fails loudly unless 197 askable
  places all have shapes), then `python tools/build_pins.py` (about 30 s).
  US states: `python -I tools/build_us.py` (51 places), then
  `python tools/build_pins.py us`.
- Pages open the set last picked on the menu unless the address has
  `?set=`; the tests clear `atlas-cognita.set` first.
- Debugging: `window.geo` is `{ set, map, store, round, startRound, showMenu }`.
- If the browser pane is hidden, screenshots time out and the map may measure
  itself at the wrong size until it's shown; use `javascript_tool` instead.
- `preview_start` reloads the tab. To test a server restart without a reload,
  stop the preview server and run `serve.py` from Bash instead.
- **`playtest.bat` (5205) is Tyler's too** (2026-12-23): the working tree in
  his browser, with `.cache/playtest-log.jsonl`, first copied from the
  app's log. He plays there while changes are made, so leave its log alone
  and keep the working tree playable. **Tyler plays for real now, so never test against his log.** The preview
  config already uses a scratch log on 5181; from Bash use another port,
  e.g. `python tools/serve.py 5182 --log .cache/test-log.jsonl`.
- **Test clicks through real hit-testing.** `el.dispatchEvent(click)` goes
  straight to an element and ignores `pointer-events` and whatever is on
  top, which hid a bug where revealed countries couldn't be clicked. Find
  the element with `document.elementFromPoint(x, y)` over the place's
  on-screen area and dispatch the click on what it returns. Keep each
  `javascript_tool` call short (one region per call); a hidden pane is slow.

## How it works

- **Data.** `places.json` = `{set, name, scopes, places}`. A place:
  `{id, kind, name, region, geometry: "area", anchor: [lon, lat], askable}`.
  A scope: `{id, name, regions (null = all), center (projection longitude),
  view [[w,s],[e,n]] (may cross the date line), zoom?}`. Countries use ISO
  alpha-3; Kosovo is `XKX`; unnamed territories get `territory:<slug>`.
  Somaliland, Northern Cyprus and Åland are folded into SOM, CYP, FIN.
- **Map.** Each scope re-projects (Equal Earth rotated to `center`, fitted to
  `view`). An askable area whose √(projected area) × zoom is under
  `MAP_SETTINGS.dotBelowPx` gets a dot; dot click areas are circles cut by a
  Voronoi diagram so neighbours split the space. Dots are drawn in screen
  coordinates and redrawn on every zoom. Highlights are CSS classes
  (`tint-1/2/3/miss`, `wrong`, `reveal`) applied to both shape and dot.
- **Rounds.** Three modes (`MODES` in game.js; ids are what the log
  writes; a question type may change them, `QUESTION_MODES`, read with
  `modeRules(qtype, mode)`). Easy: 3 tries, answered places locked (`lockedPlaces` → map
  class `off`, pointer-events none; game.js also ignores the click) and
  coloured all round. Normal: 2 tries, answered places clickable, only the
  latest coloured (`shownResults`). Hard: Normal plus `borders: false`
  (main.js sets `data-map="plain"` on `<html>` during the round only;
  tokens.css paints borders, territories and hover in the land colour and
  hides the dots, keeping their click areas) and `bufferPx: 8`. A revealed
  country waiting to be clicked is never locked. The last miss or "I don't
  know" reveals the answer; clicking it moves on (not logged). Score =
  first-try accuracy. Every round zooms/drags
  (`SETTINGS.zoomInRegions`, on since 2026-11-26).
- **Click buffer (Hard).** `map.resolveClick(under, xy, {bufferPx, prefer})`:
  the asked place wins any overlap (a click on it or within bufferPx of its
  outline counts as it, even on a neighbour's land); else the place under
  the pointer; else, on the sea, the nearest place within bufferPx.
  Distances are screen pixels, from the projected outline (cached per view,
  `distanceToRings`), so zooming in tightens it. A buffer hit logs
  `near: true`.
- **Mix-ups.** `round.wrongFor[id]` = places this one was wrongly clicked
  for (only places in the round). `endOutcome` makes a first-try place with
  a mix-up `'mixed'`: tinted `tint-2` on the end screen, in `misses()`
  (Replay), listed "clicked for X", and not a first try in the score
  (Tyler, 2026-11-18). In the round it stays green.
- **Undo** (game.js `undo`): each click / "I don't know" pushes a snapshot
  to `round.history`; undo pops it (also restores `seenToday`), steps back
  one at a time ("go on" click, then the miss, …), never undoes a pause,
  and is off once the round is done. Paused time stays left out.
- **Pause**: `pause` / `resume` shift `startedAt` and `askedAt` by the
  paused time, so the clock and `ms` skip it. `body[data-paused]` blurs
  the map and ticks and turns clicks off.
- **Log.** One line per answer click (see PLAN.md for the format), plus
  `"type"`, `"mode"`, `"left"` (places still to go in the round, this one
  included). **v2 (2026-11-18):** every line has `seq` (1, 2, … per
  session) and modes are easy/normal/hard. **In v1 lines, mode "normal" (or
  missing) means today's easy and "hard" means today's normal**
  (`MODE_IN_V1` in game.js). Lines from before 2026-11-12's fixes have no
  `type`.
  **Reader rule: a missing `type` means `answer`; skip any unknown type.**
  - `answer`: may carry `near: true` (counted through a buffer) and
    `via: "panel"` (clicked in an island panel).
  - `place` (capitals Hard, 2026-11-22; read since 2026-11-27): the click
    placing the capital, same target as its answer lines; folded into that
    question (too far or skipped: a miss).
  - `capital` on a capitals line (2026-11-27): the capital the question
    ended up about, when not its slot's (`"ZAF~cape-town"`); count it there.
  - `undo` (v2): `{..., target, of_seq, of_ts}`. **Drop the answer line
    with the same session and `seq` = `of_seq`.** An undone answer is
    redone with a new line, same attempt number.
  - `mark` (v1 only, no longer written): `{..., target, mark: "guess",
    value: true|false, of_ts}` for the last correct answer; the latest mark
    wins; match by session + round + target (+ `of_ts`). **A guess counts
    as a failure** (Tyler, 2026-11-12); the Stage 3 tracker must treat it as
    one.
  - typing answers (qtype `name`, 2026-11-21): `typed` (the text),
    `typo: true` (forgiven, Easy), `pin: [lon, lat]` (Hard, also on "I
    don't know"); `clicked` is the place the text named, or null.
    **"I don't know" is `clicked: null` without `typed`**; with `typed` it
    is a wrong answer.
  "I don't know" (and the old Skip) logs `clicked: null`. `ms` counts from
  the prompt, or from the previous wrong click. `first_today` uses the log
  read at boot plus this session's asks, keyed by set|layer|qtype|target,
  local date.
  **2026-11-19 additions** (every line, still v2): `tz` (minutes east of
  UTC), `round_ms` (round clock, pauses left out), `replay: true` in a
  "Replay misses" round. Reading rules and rules for later changes:
  `docs/decisions.md`, "Log review".
- **Typing mode** (qtype `name`, main.js `onTyped`). `names.match(text,
  target, { forgive })` (src/names.js) says right / other / ambiguous /
  close / unknown; main.js turns it into `click(round, id|null, now,
  { typed, typo, pin })`. The asked place has the `asked` mark (Easy,
  Normal) or, in Hard, a pin (`map.setPin`, and `panels.setPin` in an
  island panel that shows it too). A panel draws a dot on the asked place
  when it's a speck there. Pins are picked per round at
  start (`pickPins`: `round.pins`, from `pinSpots`, inside the frame), so
  undo keeps them. World rounds zoom per question (`zoomToQuestion`,
  `src/zoom.js`: by the area of the world the question is in, so it says
  nothing about the country's size; Easy and Normal zoom out if the main
  piece, `map.boxOf`, doesn't fit); region
  rounds can be zoomed by hand and go back to k = 1 for each question. `body[data-q="name"]`
  turns pointer events on places off (app.css); map and panel clicks are ignored; the mouse box is
  hidden. After a miss, typing the shown name moves on (not logged).
- **Island panels** (`src/panels.js`, data in `src/layout.js`). Each panel
  is its own `createMap` (no dots) over the shapes near its box, shaped to
  the box. The main map is the one record of highlights: `createPanels`
  listens on `map.onChange(id)` and copies that place's `marksOf` /
  `styleOf` into each panel (and every place when a panel is rebuilt), so
  every highlight main.js or the stats page makes also lands in the
  panels. Small islands are
  drawn again, enlarged about their own middle (`PANEL_SETTINGS`, per
  panel `enlarge`, per country `enlargeById`). A panel click is resolved
  on the panel's map with a 14 px buffer (Hard's buffer and "asked place
  wins" when it applies) and handed to main.js `answer(id, near, 'panel')`.
  The dashed area on the main map is the panel's edge, unprojected and
  re-projected. Latitude labels skip the left edge behind panels.
  `view.fit` and `view.nudge` in map.js place the main map.
- **Saving.** The store POSTs each event (at most 200 per POST); on
  failure it keeps events in memory, shows the warning, retries every 3 s,
  and removes events (by identity) only after the server confirms. On page
  close it sends what's held in `sendBeacon`s of under 60 KB. Delivery is
  at least once: readers drop repeats by session + seq. The session id is
  `s-` + start time in ms (base 36) + 4 random characters.
