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

## Later stages (outline only; each gets its own go-ahead)

- **Stage 2, stats screen.** Read the log and show per-country accuracy and
  speed, the most-confused pairs, and round history. Read-only, no new data.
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
