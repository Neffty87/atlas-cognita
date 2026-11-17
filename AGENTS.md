# AGENTS.md: technical record for AI agents

Read `PLAN.md` first, then this. `README.md` is the human guide; this file is
the working record. State here is dated; re-verify before relying on it.

## Current state (2026-11-17)

- **Stage 1 is built and verified**, waiting for Tyler to play it. Do not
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
  remembered in localStorage (`geo-trainer.settings`, `src/settings.js`),
  applied as attributes on `<html>`. End screen is a column on the right,
  so the round's colours stay visible. Menu and end screen layout are plain
  placeholders ("Waiting on Tyler"). The workshop pages (`/style/`,
  `/style/sketches.html`, `/style/roundN/`) are frozen on
  `style/stage1-app.css` and `style/workshop-tokens.css`: don't maintain
  them. 53 browser tests pass. Screenshots checked at 1360 and 760 px,
  both themes, toggles off, World zoomed. **Next:** Tyler plays it and
  reacts; then Style Step 5 (`docs/style-guide.md`) per PLAN.md.

## Working agreement

Same as `personal-web`: Tyler owns look, feel, wording and naming; Claude owns
the technical side. Anything creative not yet decided is a plain, visible
placeholder listed under "Waiting on Tyler" in `docs/decisions.md`. Commit
after each working step (see PLAN.md); never push or rewrite history unless
asked. `log/clicks.jsonl` is Tyler's data: never commit it, never edit it.

**In a round, every action other than clicking the map has a key.** When
adding a button to the round, give it a `data-key` (see the top of
`src/main.js`); the key shows on the button and pressing it clicks the
visible button that has it. Current keys: G (was a guess), S (skip), Esc
(menu). **The menu and end screen have no keys** (Tyler doesn't want them);
they must work well with Tab / Shift+Tab instead: buttons in visual order,
Tab wraps inside the open panel, each screen focuses its likely button
(menu: the region last played; end: Replay misses, else Play again), and a
focus ring shows when moving by keyboard.

## Layout

```
index.html              the page: map (+ #ticks, #hud), bottom #bar, menu panel, #end column, saving warning
play.bat                double-click: starts the server if needed, opens the browser
tools/make_shortcuts.ps1  makes the Desktop + Start menu "Geography trainer" shortcuts to play.bat
                        (made 2026-11-12; rerun if the folder moves)
src/main.js             boot, screens, wiring (map ↔ game ↔ store), menu settings; ?set=<name> picks the map set
src/map.js              draws a set with D3 (Equal Earth), dots + click areas, highlights. No questions.
                        onZoom(fn) fires after every redraw; project/unproject; center
src/ticks.js            degrees along the map's left and bottom edges (thinned when crowded)
src/settings.js         theme + map toggles: load/save (localStorage, wrapped) and apply as <html> attributes
src/game.js             rounds: queue, attempts, skip, score, misses, log-event fields. SETTINGS lives here.
src/questions.js        question types (only "locate")
src/sets.js             loadSet(name), placesInScope(set, scope)
src/store.js            the only code that talks to storage (POST/GET /api/log)
src/tokens.css          named values: palette, then roles for Notebook light (:root) and dark
                        (prefers-color-scheme unless data-theme="light", and data-theme="dark"),
                        then the settings (data-outlines / data-graticule = off). Only raw colours here.
src/app.css             the game's styles, using token names only (a test checks)
style/                  FROZEN style workshop (don't maintain): /style/ dials, sketches.html (round 8),
                        round5/ to round7/; they load stage1-app.css + workshop-tokens.css
                        (copies of the game's CSS from before the restyle)
data/sets/world/        places.json (scopes + places), shapes.geo.json (built, don't edit by hand)
tools/build_data.py     Natural Earth → data/sets/world/ (downloads into .cache/, gitignored)
tools/serve.py          static server + /api/log + /api/ping, 127.0.0.1:5180
tests/                  browser tests (index.html, tests.js, fixtures/sets/mini)
vendor/d3.min.js        D3 7.9.0
vendor/fonts/           Silkscreen and VT323 pixel fonts (SIL OFL, licence files beside them)
```

Never load `shapes.geo.json` or `vendor/d3.min.js` into context; inspect them
with a script.

## Running it

- Python 3.13 and git are installed; Node is not. No build step.
- **Port 5180 is Tyler's** (play.bat, real log). Claude's `geo-trainer`
  config in `.claude/launch.json` runs on **5181 with a scratch log**
  (`--log .cache/preview-log.jsonl`). Never point a Claude-run server at
  5180: play.bat sees it answering, doesn't start its own, and when the
  session stops its server Tyler's clicks pile up unsaved (2026-11-17: 62
  held clicks).
- Server by hand: `python tools/serve.py [port] [--log path]` (default 5180,
  or `PORT`; `--log` is relative to the project, same as `GEO_TRAINER_LOG`).
- Tests: http://127.0.0.1:5181/tests/ (preview config). Every line should say ok;
  `window.testResults` is `{ passed, failed, failures }`.
- Rebuild data: `python tools/build_data.py` (fails loudly unless 197 askable
  places all have shapes).
- Debugging: `window.geo` is `{ set, map, store, round, startRound, showMenu }`.
- If the browser pane is hidden, screenshots time out and the map may measure
  itself at the wrong size until it's shown; use `javascript_tool` instead.
- `preview_start` reloads the tab. To test a server restart without a reload,
  stop the preview server and run `serve.py` from Bash instead.
- **Tyler plays for real now, so never test against his log.** The preview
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
- **Rounds.** Two modes (`MODES` in game.js). Normal: 3 tries, answered
  places locked (`lockedPlaces` in game.js → map class `off`,
  pointer-events none; game.js also ignores the click) and coloured all
  round. A revealed country waiting to be clicked is never locked. Hard: 2 tries, answered places
  clickable, only the latest coloured (`shownResults`). The last miss or Skip
  reveals the answer, and clicking it moves on (that click isn't logged). Score = first-try accuracy.
  World rounds zoom/drag; region rounds don't (`SETTINGS.zoomInRegions`).
- **Log.** One line per answer click (see PLAN.md for the format), plus
  `"type":"answer"`, `"mode"` (normal/hard) and `"left"` (places still to go
  in the round, this one included); missing `mode` means normal; lines from before 2026-11-12's fixes have no `type`.
  **Reader rule: a missing `type` means `answer`; skip any unknown type.**
  "Was a guess" (button or G) appends a `"type":"mark"` line:
  `{..., target, mark: "guess", value: true|false, of_ts: <ts of that
  question's last answer line>}`. It applies to the last question answered
  correctly; pressing again writes `value: false`; the latest mark wins.
  **A guess counts as a failure** (Tyler, 2026-11-12): in a round it turns
  red, leaves the first-try score and joins the misses (`markGuess`,
  `outcome` in game.js); the Stage 3 tracker must treat it as a failure too.
  Match marks to answers by session + round + target (+ `of_ts`), not by file
  order. Skip logs `clicked: null`. `ms` counts from the prompt, or from the previous wrong
  click. `first_today` uses the log read at boot plus this session's asks,
  keyed by set|layer|qtype|target, local date.
- **Saving.** The store POSTs each event; on failure it keeps events in
  memory, shows the warning, retries every 3 s, and removes events only after
  the server confirms. On page close it tries `sendBeacon`.
