# Code review 2 (2026-11-26)

Tyler asked, before the last few features: is the codebase sound after many
vibe-coding rounds? A general review (idiosyncrasies, complexity, inelegance)
then a brief antagonistic one, back end only: nothing on screen changes.
The first review (2026-11-21) covered the server, store and stats; this one
looked hardest at what changed since (main.js, menu.js, game.js's layer
rules, panels, names, flags).

## Status: done

All fixes below are in, one commit. 253 browser tests pass (242 before, 11
new in "code review 2: ..."), and the 9 server tests pass 40 runs in a row.

## Fixed

1. **Slow highlights** (map.js). Every mark or unmark of an outlined place
   raised every outlined place again and told the panels at once. A round's
   colours (syncMarks) touch every place several times, so with all 197
   coloured (World Easy late in a round, every end screen) one update took
   110 to 210 ms. `map.batch(fn)` now raises once and tells each changed
   place once, when fn is done; syncMarks, clearMarks, clearStyles and the
   stats page's paint use it. Measured: 5 ms.
2. **first_today could be wrong** (main.js). Today's asks were read from the
   log after the menu showed and after a `?play=` round had started, and a
   round fixes its first question's first_today as it starts, so the first
   question of a round started from the address (Play on the other map set)
   could be logged first_today: true when it wasn't. Rounds now wait for the
   read (`seenReady`). Also, the "asked today" set was reset only when a
   round started, so a round running past midnight kept yesterday's;
   `createSeenToday` follows the day itself.
3. **The server could drop the connection instead of answering** (serve.py).
   A POST refused early (other host or origin, wrong path) was answered
   without reading its body, and on Windows a socket closed with unread data
   is reset, so the client saw "connection aborted" instead of the 403. That
   was the flaky server test (about 1 run in 9). The body is now read before
   any reply (`read_body`).
4. **Flag board could recurse for ever** (flags.js). "A scrollbar appeared,
   fit again" had no limit; a scrollbar that a refit takes away again would
   go round until the stack overflowed. Now at most one refit.
5. **One rule, one place**:
   - the round a menu choice makes (capitals' rung picks the question type,
     flags run as normal) was worked out in main.js and again in menu.js:
     now `roundChoice` in game.js.
   - "Hard on plain land fades the latest answer" was written out in
     main.js and twice in menu.js: now the rule `fadeLatest` from
     `modeRules`.
   - the four page attributes a round is drawn by (data-map, data-layer,
     data-points, body data-q) were set by main.js and by the menu's
     preview, each its own way: now `setRoundLook` in ui.js.
   - mode, question type and quiz names were three pairs of tables: now
     `MODE_LABEL` (game.js), `QTYPE_LABEL` and `layerLabel` (questions.js).
   - remembered picks: eight copies of try/localStorage/catch: now
     `readKey` / `writeKey` in storage.js.
   - menu.js `update` and `render` were the same function twice: one
     `render({ keepSection })`.
   - Cities Hard's distance went from the click to its feedback through a
     module variable (`lastKm`): now an argument of `answer`.
6. **Names in HTML** (main.js, menu.js). Place, capital and city names went
   into innerHTML as they are; one with & or < would have broken the line.
   `esc` (ui.js) now escapes them; the boot error uses textContent.
7. **A guard for typed names**: a test that no name or alias means two
   places (or two cities) in either set, since the first would win unseen.
   None do today.

## Looked at, left as they are

- **main.js asks "which quiz is this?" all over** (`roundLayer() ===
  'capital'`, `cityRound()`, `flagRound()` in the prompt, feedback, reveal,
  end screen, typing). It works and the tests cover it, but each new quiz
  adds another branch to a dozen functions. The principled shape is one
  object per quiz (its prompt, feedback, reveal and end-screen wording, its
  points and reader), with main.js asking it. Worth doing before a fifth
  quiz; not done now because it touches every line of play and Tyler is
  about to add things.
- **Missing optional files show as 404s** in the console (us/lakes.geo.json,
  us/layers/city.json): loadSet probes for them by design. A list of the
  set's files in places.json would end the probing, but it means rebuilding
  the data; harmless as it is.
- **Panels are rebuilt on every screen change** (panels.show). Cheap enough
  at these sizes; left.
- **Server**: Host and Origin checks, the PUBLIC allowlist and the exclusive
  port (review 1) hold up; nothing else found.
- **store.js, history.js, names.js, game.js's round logic**: read through
  with an eye for edge cases (undo across steps, beacons, repeats, typed
  "I don't know"); nothing wrong found.

## Follow-up: one object per quiz (2026-11-26, done)

Tyler said yes, before the home page and the stats change. Nothing on
screen changed; 257 browser tests pass (3 new, "quizzes: ...").

- `src/quizzes.js` (no DOM): per quiz its label, `has(set)`, `onMap`,
  `dots`, `several`, targets and target lookup, `mapId` (the map place that
  shows a target), `points`, its typed-name `reader`, `name`, `entry` (how a
  list names it), `image`, and the words of the bar's mode tag. Also the
  shared helpers `cityLabel`, `capitalsList`, `severalCapitals`. `LAYERS`
  lives here now (no longer in questions.js).
- `src/quiz-text.js`: every sentence a round says, per quiz (right / wrong
  click, right / wrong typed, the line that shows the answer), the menu's
  task line, thumbnail question, rule tags and box hint, and the lines all
  quizzes share (`TEXT`). Wording moved word for word (tests pin samples).
- main.js asks `quiz()` and `words()` instead of testing the layer: no
  `roundLayer() === ...` left. The capital-only state (which of several
  capitals was named: `round.chosen`, `capitalsLeft`, `capitalShown`) stays
  in main.js, behind `quiz().several`.
- game.js `choiceMatters(layer)`: which How rows a quiz uses (the menu hides
  the rest), next to `roundChoice`.
- For the stats page: `quizOf(layer)` gives targets, `mapId` (colour the
  country for capitals and flags, the dot for cities), `points`, `entry`.
- Left: the menu thumbnail's drawing (`drawMap`, `thumbMarks`) still
  branches per quiz; it's an illustration of each quiz, not shared logic.
