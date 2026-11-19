# Geography trainer: plan

## Context

Tyler wants a personal map-quiz game ("click on Somalia") that he owns the code
for, so it can grow. The reasons, from our discussion:

- Anki is good at keeping things in memory but slow and joyless for learning
  them in the first place. Geography is learned in groups (all of Africa at
  once) and by back-to-back reps.
- So the game comes first: play what you want, as much as you want. A memory
  tracker runs underneath, watches every click, and points out what isn't
  sticking. It advises; it never gates.
- It should later grow into other layers (capitals, flags, population, GDP),
  one at a time. Scope rule: **the map is the interface.** If a fact can't be
  asked or answered by pointing at the map, it doesn't belong.
- It should also be able to take on spatial data that isn't in the first map:
  smaller scales (US states and cities) and point data such as historical
  events (battles as red dots sized by deaths).
- Complexity is built into, not started with.

Decisions already made:

| Question | Decision |
|---|---|
| Platform | Web app, no build step, no Node (not installed). Same pattern as `personal-web`. |
| Devices | Laptop only for now. Phone and hosting are a later stage. |
| Country list | 193 UN members plus Kosovo, Taiwan, Palestine, Vatican City (197 askable). Western Sahara and other territories are drawn but never asked. |
| Where data lives | A plain append-only file in the vault, written by the local server. The browser stores nothing important. |
| Memory model | Our own tracker inside the app (not Anki's queue). |

## Where it lives

New folder `C:\Users\tyler\vault\technology\geo-trainer\` (placeholder name,
Tyler can rename). Own git repo via `git init`.

**Commits.** Commit after each working step (data files built, server
saving clicks, map drawing, a playable round, tests passing, docs), with a
short message saying what now works. Only commit a state that runs. These are
checkpoints so a session cut off by usage limits can be resumed or undone.
Never push, and never rewrite earlier commits, unless Tyler asks. Keep
`log/clicks.jsonl` out of git (`.gitignore`): it is Tyler's data, not code.

**Resuming.** Create `AGENTS.md` early and keep a "Current state" section in
it up to date after each step: what works, what is next, anything half done.
A new session starts by reading `PLAN.md` and `AGENTS.md`.

```
geo-trainer/
  index.html
  play.bat              double-click: starts the server and opens the game
  src/
    main.js             boot and switching between menu / game / stats
    map.js              draws the map, reports which place was clicked, highlights.
                        Knows nothing about questions.
    game.js             round logic: queue, attempts, timer, score. No drawing.
    questions.js        list of question types. Stage 1 has one: "locate".
    store.js            the only file that talks to storage (save events, load events)
    app.css
  data/
    sets/world/         one folder per map set; Stage 1 has only this one
      places.json       every place: id, kind, name, region, area or point, askable?
      shapes.geo.json   shapes, keyed by the same id
    layers/             empty for now; later one file per layer (capitals.json ...)
  log/clicks.jsonl      the click history, one line per click
  vendor/d3.min.js      map projection library, saved locally so it works offline
  tools/
    serve.py            local server: serves the files, appends to the log
    build_data.py       one-off: turns Natural Earth data into the two data files
  tests/index.html, tests.js    browser test page, as in personal-web
  .claude/launch.json   preview config
  AGENTS.md, README.md, docs/decisions.md
```

Why no build step: Node isn't installed and nothing here needs it, the Python
server is needed anyway to write the log, plain files cost the fewest tokens
to work on, and they are the easiest thing to host later. The cost is no
automatic type checking and no framework for busy screens. If the stats and
tracker screens outgrow hand-written interface code, move to a framework then:
`game.js`, `tracker.js` and `store.js` are plain logic and carry over
unchanged. Keep them free of any screen-drawing code so that stays true.

Patterns reused from `personal-web` (read these before writing the new ones):
`personal-web/tools/serve.py` (no-cache server, takes `PORT`),
`personal-web/.claude/launch.json`, `personal-web/tests/` (browser test page
exposing `window.testResults`), and the AGENTS.md working agreement: Tyler
owns look, feel and wording; anything creative I haven't been told is a
visible placeholder listed under "Waiting on Tyler" in `docs/decisions.md`.

## Which model does what

Tyler is on a $20 plan, so tokens are the scarce resource. The builder
(Opus) chooses, using these guidelines. The aim is the cheapest model that
will get the piece right the first time; a cheap attempt that has to be
redone costs more than doing it properly once.

**Opus does it itself, in the main session:**
- Anything where pieces must fit together: `map.js`, `game.js`, `store.js`,
  `main.js`, `serve.py`, and the log format. Don't split these across
  subagents; each would have to re-read the others' work.
- `build_data.py`. The data quirks (missing codes, folded territories,
  microstates) need judgment, and a wrong data file breaks everything after.
- Debugging anything that spans more than one file.
- Any decision that changes the plan.

**Hand to a Sonnet subagent** when the task is self-contained, can be fully
described in a short brief, and its result is easy to check:
- Writing `tests/tests.js` checks once the functions they test exist.
- `README.md`, and the first draft of `AGENTS.md` and `docs/decisions.md`.
- `app.css` and placeholder styling.
- Play-testing in the browser pane and reporting what happened.
- Contained changes after Tyler has played it ("make the dots bigger").

**Hand to a Haiku subagent** for mechanical work with no judgment:
- Looking things up in files (which countries are in a region, whether an id
  exists), and checking or counting lines in `clicks.jsonl`.
- Renames, wording changes, and one-line edits.

**Rules for delegating:**
- Don't delegate a task that is quicker to do than to brief. A subagent
  starts cold and pays to read its way in.
- Tell the subagent which files to read and which not to. No one should ever
  load `shapes.geo.json` or `vendor/d3.min.js` into context; use a script or
  a search to inspect them.
- Check a subagent's work before building on it or committing it.

### Calling the advisor (Fable 5.2)

Fable 5.2 wrote this plan and is the most capable and most expensive model
available. Use it as an advisor only: it gives a recommendation, and the
builder does the work. Call it as a subagent with the model set to `fable`.
If that model isn't available in the session, stop and tell Tyler, who can
take the question to Fable himself.

**Call the advisor when:**
- A design question has real trade-offs and the plan doesn't settle it. The
  clearest case is the Stage 3 tracker: how to turn the click log into a
  strength per place, how much to trust repeats, how fast strength fades.
- A choice would be hard to undo: changing the log format, place IDs, or how
  sets and layers are stored. Get a second opinion before committing to it.
- The plan seems wrong or impossible as written, and there is more than one
  reasonable way around it.
- The same bug has survived two real attempts to fix it.
- A stage is finished and about to be built on: ask for a review of the
  design (not a line-by-line code review) before starting the next stage.
- A new kind of layer or map set doesn't obviously fit the existing
  structure.

**Don't call the advisor for:**
- Anything the plan already answers, or that reading a file would answer.
- Ordinary bugs, syntax, library usage, or how to do something in D3.
- Wording, colours, layout or anything else that is Tyler's taste.
- Confirmation of a decision already made and working.

**How to call it:**
- One focused question per call. State the question, the options being
  weighed, the constraint that makes it hard, and what has been tried.
- Paste in the few lines of code or data that matter; don't tell it to read
  the project. It starts with no context, and every file it opens is paid
  for at the highest rate.
- Ask for a recommendation and its reasoning, not for code.
- At most one or two calls per stage. Needing more is a sign to stop and
  talk to Tyler.
- Record the question and the advice in `docs/decisions.md`. If the advice
  changes this plan, tell Tyler before acting on it.

### Stop and ask Tyler

The advisor answers technical and design questions. These are Tyler's, and
no model decides them:
- Look, feel, wording and naming.
- Scope: adding, dropping or reordering stages, layers or map sets.
- Anything that touches files outside `geo-trainer/`, or pushes or publishes
  anything.
- Going against the advisor's recommendation, or against this plan.
- Starting the next stage. Each stage needs Tyler's go-ahead.

## Five choices that keep it extensible

1. **Generic place IDs, standard where a standard exists.** Countries use the
   ISO three-letter code (`TGO`), states the ISO state code (`US-CA`).
   Anything else gets a prefixed ID (`city:santiago-cl`,
   `event:battle-of-stalingrad`). Code never assumes an ID is a country.
2. **Every place has a kind and a geometry type.** Kind is `country`, and
   later `state`, `city`, `event`. Geometry is `area` or `point`. `map.js`
   draws areas and points, not "countries". Stage 1 already uses both: the
   microstate dots are points.
3. **Map sets.** The world map is one set in `data/sets/`. A later set (US
   states and cities, a hand-made list of battles) is a new folder of data
   plus a menu entry, not a change to the game. A set can reuse another set's
   shapes as its background.
4. **Shapes separate from facts.** `map.js` and the shape files never know
   what is being asked.
5. **Set, layer and question type in every log line from day one**, even
   though the only values at first are `world`, `location` and `locate`.

One log line per click:

```json
{"v":1,"ts":"2026-11-12T19:04:11Z","session":"s-8f2","round":"r-3","set":"world","layer":"location","qtype":"locate","scope":"africa","target":"TGO","clicked":"BEN","correct":false,"attempt":2,"ms":1840,"first_today":true}
```

`clicked` is what makes the confusion data possible. `first_today` marks the
first time a place is asked that day, which the tracker will trust far more
than repeats.

## Stage 1: the playable game with logging (build this first)

**Data (`tools/build_data.py`)**
- Source: Natural Earth 1:50m countries (public domain), downloaded once from
  the `nvkelso/natural-earth-vector` GitHub repo (about 4 MB). D3 v7 from
  cdnjs (about 280 KB). These two downloads are the only outside files.
- The script trims it to id, kind, name, region and shape, rounds coordinates
  to shrink the file, and writes `data/sets/world/`.
- Known quirks to handle: some countries have a missing ISO code in this
  dataset (France, Norway, Kosovo), so fall back to its other code fields.
  Somaliland and Northern Cyprus are folded into Somalia and Cyprus.
- The script fails loudly unless all 197 askable places have a shape. Any
  microstate missing at this detail level gets its shape from the 1:10m file.

**Map (`src/map.js`)**
- SVG drawn with D3. Projection is a placeholder (Equal Earth) for Tyler to
  judge.
- Tiny places (microstates, small islands) get a dot marker with an enlarged
  click area.
- Region rounds zoom the map to that region. World rounds allow scroll-zoom
  and drag. No inset panels: zoom replaces them.

**Game (`src/game.js`, `src/questions.js`)**
- Menu: pick a scope (World, Africa, Asia, Europe, North America, South
  America, Oceania), then play.
- Round: shuffled queue of that scope's places. The prompt names one. Up to 3
  clicks. A wrong click flashes and names what you clicked. After the third
  miss the answer is highlighted and you click it to continue.
- Answered places are tinted by how many tries they took. Score is first-try
  accuracy, shown with a timer. End screen lists the misses and offers
  "replay misses" and "play again", so back-to-back reps are one click.
- These rules are defaults in one settings object, easy to change.

**Storage (`src/store.js`, `tools/serve.py`)**
- `serve.py` adds two things to the personal-web server: `POST /api/log`
  appends lines to `log/clicks.jsonl`, and `GET /api/log` returns the file.
  It listens on 127.0.0.1 only.
- `store.js` is the only caller. If the server is unreachable it holds events
  in memory, shows a visible "not saving" warning, and retries.

**Docs:** `AGENTS.md` (how it's built and run), `README.md` (how to play),
`docs/decisions.md` (decisions above plus "Waiting on Tyler").

Then stop so Tyler can play it before anything else is built.

## Style stage: a look and a guide to build on

Can run any time after Stage 1; it doesn't depend on Stages 2 to 4, and they
don't depend on it. Added 2026-11-12 at Tyler's request.

**Goal.** Replace the placeholder look with a style Tyler has chosen on
purpose, and write it down as a short guide plus a set of named values, so
every later screen starts from the same base. It is a base to modify, not a
rulebook for every future case.

**What it produces**
- `docs/style/inspiration.md` and `docs/style/refs/`: what Tyler likes and why.
- `docs/style/principles.md`: one page of design principles that apply here.
- `style/` (a workshop page at `/style/`): every element in every state,
  with switches between candidate looks.
- `src/tokens.css`: the named values. `src/app.css` uses only these.
- `docs/style-guide.md`: the guide.
- The game screen restyled. Menu and end screen take the new values but keep
  their layout (the home page is redesigned later, after the tracker).

**Out of scope:** reorganising the menu or home page, wording, new features.

### How the work is shared

- Tyler owns every taste decision. The builder never picks a look; it shows
  options side by side (at least two, never one) and explains the trade-offs.
- Show, don't describe. Any proposal is something Tyler can see in the
  workshop page, on the real map.
- Tyler reacts with keep / change / not sure, and says what he's reacting to.
  The builder records each decision and its reason in `docs/decisions.md`.
- One decision at a time, in this order, because each constrains the next:
  mood → map base colours → answer and state colours → type → shape
  (corners, borders, shadows) → motion.

### Step 1: brief (a conversation, no code)

Settle these with Tyler before anything is collected or built:
- Light, dark, or both. (Both doubles the colour work but long sessions may
  want dark.)
- Whether this should feel related to `personal-web` or be its own thing.
- Three to five words for the mood, and two or three for what it must not be.
- Where it sits between "atlas" and "game".
- How much movement: none, a little feedback, or lively.

Starting material already in the vault: `../colors.md` (Tyler's collected
palettes: Tokyo Night, the soft grey and off-white scratchpad themes, and the
Review Heatmap scales) and `../personal-web/docs/design-language.md`. Worth
knowing: the Review Heatmap scales Tyler likes come from ColorBrewer, which
was made for colouring maps.

### Step 2: inspiration (Tyler leads)

- Tyler collects 8 to 15 references and 2 or 3 things he dislikes. Screenshots
  go in `docs/style/refs/`; each gets a line in `inspiration.md` saying what
  exactly he likes (the colours, the line weight, the lettering, the mood).
- Look beyond map quizzes: printed atlases and wall maps, transit maps, game
  menus and interfaces, apps he enjoys using, data graphics.
- The builder adds a short survey of map styles Tyler may not have seen
  (described and linked, a few each of quiet, bold, vintage, technical), for
  him to react to.
- References are for qualities to borrow (a palette's warmth, a border
  weight), not a product's look to reproduce.
- End of step: the builder writes back, in a few lines, what the references
  have in common and where they pull apart. Tyler corrects it.

### Step 3: principles (builder researches, one page)

Only principles that lead to a decision in this project, each with the
decision it implies. Cover:
- **Maps:** the base map stays quiet so the things that carry meaning stand
  out; land against sea; border weight; which colour scales suit which data
  (stepped light-to-dark for amounts, two-ended for above/below, distinct
  hues for categories).
- **Colour carrying meaning:** the map already uses seven states (untouched,
  hover, first / second / third try, missed, wrong, revealed, locked). Later
  it must also carry amounts (population, GDP), sized dots (battles) and the
  tracker's strong-to-slipping scale. The base has to leave room for all of
  them.
- **Readability:** contrast between text and background; states that are
  still distinguishable to colour-blind eyes (today's first-try green and
  missed red is the classic failure), so never hue alone.
- **Game feedback:** right and wrong must read instantly and differently;
  feedback shouldn't slow the next click.
- **Type:** one or two faces; numbers that don't jump as they change.
- **Motion:** purposeful, short, and off when the system asks for reduced
  motion.

### Step 4: workshop (the main loop)

Build `/style/`, a page that shows on a real region of the map:
- every map state at once, shapes and dots;
- the top bar, a panel, buttons in each state, the mouse box, the warning;
- stand-ins for what's coming: a stepped colour scale across countries and a
  few sized dots, so the base is tested against them now;
- switches for candidate looks, light/dark, typeface, and a colour-blind
  preview.

Each candidate look is one block of values in `tokens.css`, so switching is
instant and nothing else changes.

Three rounds:
1. **Wide.** Three clearly different directions drawn from Steps 1 to 3.
   Tyler picks one, or parts of several.
2. **Narrow.** Tune the chosen direction, one decision at a time in the order
   above.
3. **Real.** Apply it to the game and have Tyler play a full round. Things
   that looked right on the workshop page often feel wrong in play; fix those.

### Step 5: tokens and guide

`src/tokens.css`, in two tiers:
- **Palette:** the raw colours, sizes and fonts, named for what they are.
- **Roles:** named for what they do (`--map-land`, `--answer-first`,
  `--text-muted`, `--surface-panel`), each pointing at a palette value.

Rules:
- `app.css` and any future stylesheet use role names only, never a raw
  colour. A test enforces this.
- A theme (dark, or a future variant) is a block that re-points roles.
- No web fonts loaded from the internet, no CSS framework. System fonts, or
  open-licence font files saved in `vendor/fonts/`, so it works offline and
  keeps working.

`docs/style-guide.md`, two pages at most:
- the few rules that define the look (in the spirit of personal-web's "the
  accent colour means you can interact with this");
- the role tables with their values, type, spacing, shape, motion;
- **how to extend it:** how to add a colour scale for a new layer, a new
  state, a new screen, without breaking the rules above;
- what was tried and rejected, briefly, so it isn't tried again.

When the palette is final, draft an entry for the vault's `../colors.md`
under `#app/geo-trainer`, following that file's template, and show it to
Tyler. That file is outside this folder, so he adds it or approves the write.

### Step 6: check

- All browser tests pass, plus the new one (no raw colours outside
  `tokens.css`).
- A contrast check on every text-and-background pair in the role tables.
- With the colour-blind preview on, all map states are still told apart.
- A screenshot of the game in each state, light and dark if both exist.
- Tyler plays a round in each mode and signs off.
- Remove the settled items from "Waiting on Tyler" in `docs/decisions.md`.

### Models for this stage

- **Tyler:** all taste decisions; collecting references.
- **Opus:** the workshop page, `tokens.css`, applying it to the game.
- **Sonnet:** the principles page and the map-style survey (web research),
  the contrast check, the screenshots, the guide's first draft.
- **Advisor (Fable 5.2), one call:** before Step 5 is applied, review the
  role list. It is the part later stages build on, so it should have room
  for amounts, sized dots and tracker strength without being renamed.
  Steps 1 and 2 are conversations; Tyler can have them with the advisor
  directly if he prefers.

## Stage 2: the stats screen (planned 2026-11-19, needs Tyler's go-ahead)

**Goal.** A screen that reads the click log and shows how each place is
going, what gets mixed up with what, and the rounds played. It writes
nothing and changes nothing about play. The map is the interface, so the
main view is the map itself, coloured by how each place is going; lists sit
beside it.

**Out of scope:** strength, fading and "slipping" (that's the Stage 3
tracker; don't build half of it here), practice rounds picked from the
stats (Stage 3's "weak spots" round), editing or exporting the log, a chart
library.

### What the log already holds

Checked 2026-11-19: 1,941 lines, 13 sessions, 50 rounds, all 197 places
asked at least once, 317 wrong clicks.
- **Per place:** times asked, attempts, first-try results, `ms`, what was
  clicked instead, `first_today`, mode, `near`, `via: "panel"`.
- **Per round:** scope, mode, first and last `ts`, size (the first line's
  `left`), score.
- **Not in the log:** whether a round was "Replay misses" (guessable: its
  first `left` is smaller than the scope; 3 rounds look like that), whether a
  round was given up, and the time spent on reveal clicks. 7 early rounds
  have no `left`.
- **`ms` is skewed:** median 2.7 s, 90% under 7 s, but some run to minutes
  (idle time before Pause existed). Use medians, never means.
- **Duplicates are possible:** the page-close beacon can resend a batch
  whose POST had already reached the server. Readers drop repeats.

### Part 1: one reader for the log (`src/history.js`)

Plain logic, no drawing, so the Stage 3 tracker reads the log through the
same code. It applies every reading rule in one place (today they're spread
across AGENTS.md and decisions.md):
- a missing `type` means `answer`; unknown types and damaged lines are
  skipped; repeats (same session and `seq`, or for v1 the same session,
  round, target, attempt and `ts`) count once;
- v1 modes are mapped (`MODE_IN_V1`);
- an `undo` drops the answer with the same session and `seq` = `of_seq`;
- v1 guess marks: latest wins; a right answer marked as a guess is a
  failure.

Output, built once per load:
- **asks:** one per place asked in a round: `{session, round, ts, set, layer,
  qtype, scope, mode, target, clicks, result, mixedWith, near, via,
  firstToday, left, ms}`, where `result` is `1 | 2 | 3 | 'miss' | 'idk' |
  'guess'` and `mixedWith` lists the places it was clicked for in the same
  round (the end screen's mix-up rule, so a mixed-up first try isn't a first
  try here either).
- **rounds:** `{session, id, scope, mode, start, end, size, asks, finished,
  replay}` (`replay` guessed as above unless the log says).

### Part 2: the numbers (`src/stats.js`)

Plain functions over asks, each taking a filter `{scope, modes, since}`:
- **Places:** asked, first-try rate, the last five results, median time on
  first-try answers, last asked, what it's most often clicked for.
- **Mix-ups:** pairs (asked A, clicked B), counted one way and folded both
  ways (A↔B). Territory clicks are listed but marked. Clicks on FRA, NLD or
  NZL before 2026-11-18 may have been an overseas piece (see "Territories
  don't light up").
- **Rounds:** newest first: date, scope, mode, size, first-try score, time,
  finished, replay; and each scope's score over time.
- **Small counts:** a place asked once and got right isn't "known". Every
  rate is shown with its count, and lists sort by a rule that respects the
  count (e.g. number of failures first). Anything cleverer is Stage 3.

### Part 3: the screen

- A **Stats** button on the menu opens a fourth screen (menu / game / end /
  stats) in `index.html`, so it reuses the map, theme and settings. No keys,
  like the menu: Tab order, Tab wraps, focus on the first control, a button
  back to the menu.
- **The map**, coloured by first-try rate in a few steps, plus "not asked
  yet", for the chosen scope. Hover shows the place's line in the mouse box
  ("asked 12, 9 first try, 2.4 s"); clicking a place opens its detail
  (recent results, what it's mixed up with, those places outlined on the
  map). Clicking a mix-up pair shows both.
- **A column on the left** (where the end screen sits) with Places /
  Mix-ups / Rounds, and filters: scope (the menu's regions), mode (all /
  easy / normal / hard), time (all / last 7 days / today).
- **Fresh on open:** it re-reads `GET /api/log` and adds anything still
  waiting to be saved, so the round just played is in it.
- **map.js gains "colour by value"**: a place gets a step class (`step-1` …
  `step-5`), with roles `--scale-1` … `--scale-5` in `tokens.css`. It's
  the hook PLAN already lists for numeric layers, so build it generally
  (no stats words in map.js). Island panels mirror it like other marks.
- Layout, wording, the scale's colours and the number of steps are
  placeholders, listed under "Waiting on Tyler". Tyler reacts to the real
  screen on his real data; sketch rounds (as in the Style stage) only if the
  placeholder feels wrong.

### Part 4: checks

- Browser tests: `history.js` against a fixture log that has one case of
  every rule above (v1 modes, undo, guess marks, typeless lines, an unknown
  type, a repeat, a replay round, an unfinished round); the `stats.js`
  numbers on the same fixture; the screen opens from the menu and goes back,
  Tab wraps, filters change the map; the existing no-raw-colours test covers
  the new styles. All earlier tests still pass.
- **Against Tyler's real log, on a copy only:** a launch config
  `geo-trainer-stats` on port 5182 with `--log .cache/stats-log.jsonl`,
  copied from `log/clicks.jsonl` before each check (never the file itself,
  never port 5180). A short independent Python count over the same copy
  (asks, first tries, top mix-ups) must match the screen's totals.
- Screenshots of the stats screen, light and dark, World and one region.

### Order, commits and models

0. Tyler answers the questions below and gives the go-ahead.
1. **Advisor (Fable 5.2), one call:** PLAN asks for a design review before
   building on a finished stage. Question: the asks/rounds shape and its
   reading rules (Stage 3 builds on it), and whether to add the replay field
   below. Record it in `docs/decisions.md`.
2. `history.js` + its tests → commit. (Opus)
3. `stats.js` + its tests → commit. (Opus; tests can go to Sonnet from a
   brief once the functions exist)
4. map.js step classes + tokens → commit. (Opus)
5. The screen with placeholder layout → commit. (Opus)
6. Cross-check on the copy, screenshots, README / AGENTS.md /
   decisions.md → commit. (Sonnet for the Python count and screenshots)
7. Stop. Tyler uses it and reacts.

### Questions for Tyler before starting

1. **Where:** a screen inside the game (recommended: it reuses the map), or
   a page of its own?
2. **Map first** (the coloured map is the main view, lists beside it;
   recommended), or lists first with the map as a picture?
3. **What a rate counts:** every ask (recommended, with a "first of the day
   only" switch), or only first-of-the-day asks, which say more about memory
   but are fewer?
4. **Modes:** pooled by default with a filter (recommended), or shown apart
   by default? Easy answers are inflated by elimination.
5. **One small log addition:** mark lines from a "Replay misses" round with
   `replay: true` (additive, no version bump). Stage 2 can only guess
   without it, and Stage 3's shrinking-pool note needs it. Recommended now,
   so the data starts building up, after the advisor's look.

### Later, not now

The whole log is fetched at boot. At the current pace (about 270 bytes a
line, ~300 lines on a busy day) that's around 25 MB after a year: fine for
Stage 2, worth a server-side summary or compression before it hurts.

## Later stages (outline only; each gets its own go-ahead)

- **Stage 2, stats screen.** Planned in detail above.
- **Stage 3, the tracker.** `src/tracker.js` computes a strength per
  place-and-layer from the log: first-of-the-day answers weighted heavily,
  repeats lightly, strength fading with time. Surfaces: a "slipping" list, a
  "weak spots" round, a fading-region notice, and optional quiet weighting of
  shaky places in normal rounds. Computed from the log each time, so the
  formula can change without losing anything.
- **Stage 4, second layer.** Capitals or flags as `data/layers/*.json` plus a
  new entry in `questions.js`. Adds the unlock rule: a layer opens for a
  region once the layer beneath it is solid there.
- **Stage 5 and beyond.** Not designed yet; order is Tyler's call.
  - *More map sets:* US states and cities. Natural Earth has both
    (states/provinces and populated places), so `build_data.py` gains a second
    recipe and nothing else changes.
  - *Numeric layers* graded by closeness (population, GDP). Adds "size or
    colour by value" to `map.js`.
  - *Historical events:* points with a date and a number (battles sized by
    deaths), drawn with the same size-by-value option. The work here is
    choosing and cleaning the data, not code. Historical borders (Europe in
    1914) would be separate map sets and need separate historical map data.
  - *Phone and hosting* (installable, with sync).

## Verification (Stage 1)

1. Run `python tools/build_data.py`; it reports 197 askable places, each with
   a shape.
2. Start the `geo-trainer` preview config and open `/tests/`. Every line says
   ok. Checks cover: queue and attempt rules in `game.js`, every askable place
   having a clickable element at least the minimum size, every place id in
   `places.json` matching a shape, and the game loading its set by name
   rather than assuming the world set.
3. In the browser pane, play a full Oceania round (the hardest for tiny
   places) and part of a World round: wrong clicks, three misses, skip, replay
   misses.
4. Open `log/clicks.jsonl` and confirm one well-formed line per click with the
   right target, clicked place, attempt and timing.
5. Stop the server mid-round: the "not saving" warning appears. Restart it:
   the held clicks are written and nothing is lost or duplicated.
6. Double-click `play.bat` from Explorer and confirm it opens the game.
