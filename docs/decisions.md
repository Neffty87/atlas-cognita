# Decisions

## Waiting on Tyler

Placeholders, chosen only so the game runs. Each is easy to change.

- **Changes after a month of play (2026-12-23):** built, for Tyler to react
  to: the zoom of each area (`sketch/zoom.html`), how the other names look
  and read ("or Ivory Coast"), where the home map sits, Export's place and
  wording. See "Changes after a month of play".
- **Choosing a game, side menu, settings page (2026-12-23):** built (see
  "Round 3 verdict, built"). Placeholders: which places the examples ask
  (`ASKED` in `src/example.js`), the names of the facts under the example
  (Tries, Map, Shown, ...), "Asked" in the colour key, the settings page's
  words and order.
- **Explanations on the Stats page (2026-12-23):** which notes to cut.
- **End screen (2026-12-23):** built (option A). Placeholders: "Right, but
  mixed up", what was answered instead beside each miss.

- **App icon (2026-11-27):** a line globe in ink on paper
  (`tools/build_icon.py` → `src-tauri/app-icon.png`, then `cargo tauri icon
  src-tauri/app-icon.png`). Also the release notes' wording
  (`.github/workflows/release.yml`).

- **Warm colours (2026-11-26):** `sketch/warm.html`, light only: which
  paper: **D Old atlas**, answer hues: **Radix** (Tyler, 2026-11-26).
  Built as a fourth theme, **Warm** (see "Warm theme built"). Open: Tyler
  plays it and reacts; a warm dark, if he wants one. Nothing goes into the game until Tyler has
  approved and tested it. See "Warm colours, sketched".

- **Home page (2026-11-26):** built into the game (see "Home page built");
  the region colours (Tyler kept the every-region preview); the map's placing; dots (none for now); the
  Info page's wording (all of it, `sketch/info.html`); the repo URL for the
  GitHub link (Info); whether the game opens on the home page.

- **Stats page: Type answers and dropdowns (2026-11-27):** round 2's
  column top (What and view dropdowns in the bar; the title, globe, clock
  and filter buttons opening lists; Click | Type in the filters), the Type
  wording ("typed", "right answer", "first try", "Typed answers" under the
  title). See
  "Stats page: Type answers and dropdowns".

- **Stats page: Capitals and Cities (2026-11-27):** the wording (names in
  lists, "km off", "not placed"), capitals' dot size (a single capital's dot
  takes its country's colour). See
  "Stats page: Capitals and Cities".

- **Pause tracking (2026-11-26):** wording, and whether it stays on
  after a reload (it does for now); see "Pause tracking".

- **Mode rules audit (2026-11-26):** item 9 only: Hard's 8 px edge buffer
  vs placing's 75 km / 6 px (see "Mode rules audit").

- **Menu (2026-11-26):** built into the game (see "Menu built into the
  game"). Its words are placeholders: the task sentences, the rule tags,
  "Name, then Enter", the keyboard help line.

- **World cities (2026-11-25):** built (Quiz: Cities, World only). Not
  saved. Placeholders: wording (menu notes, prompts, feedback), the
  dots' sizes (colours decided), the other spellings and short forms
  accepted. Click Hard: decided (75 km or 6 px, whichever is more). Listed under "World cities: built"
  below.

- **Flags (2026-11-22):** two Seterra-like modes with no map (grid,
  typing); the look, wording, World only; listed under "Flags" below.
  Flags answers aren't saved until Tyler says so.

- **US states (2026-11-22):** names, the reveal line, the insets' size
  and place; state capitals' names; listed under "US states" below.
  US capitals aren't saved either.

- **Capitals (2026-11-22):** wording; listed under "Capitals as a ladder"
  below. Placing: decided (2026-11-25, as Cities Hard). Capitals answers aren't saved until Tyler says so.

- **Look:** the round is in the chosen round 8 look (see "Restyle"
  below). Still the builder's, not designed by Tyler yet:
  - **Menu layout:** designed with Tyler (2026-11-25/26) and built; see
    "Menu built into the game". Not a placeholder any more.
  - **Settings wording and form:** "Settings", "Theme", "Auto / Light /
    Dark" (Tyler, 2026-11-18: "Auto", not "Follow Windows") (three buttons, the picked one blue), "Map", and the
    toggles "Country outlines", "Latitude/longitude lines", "Latitude
    labels", "Longitude labels" drawn as `[x]` / `[ ]` (the x in blue).
  - **End screen as a column** on the right (the map refits beside it, so
    the round's colours stay visible); full screen when the window is
    narrow. Caption, "Round done", score, buttons, the list of misses. A
    first step towards round 5's review-column idea; not a design.
  - **Small choices:** the hint "Scroll to zoom, drag to move." under the
    progress; the "Not saving" box low in the middle of the map; wrong-click
    feedback text in ink, the reveal text in blue; edge degrees thinned to
    every 20° / 30° / … when zoomed out. (Tyler accepted these, 2026-11-25.)
- **Projection and views:** Equal Earth; each region's centre and box are in
  `SCOPES` in `tools/build_data.py`.
- **Wording:** "Click on X", "That's Y.",
  "Not saving: …", menu and end-screen text. The title is **Atlas Cognita**
  (Tyler, 2026-11-25; was "Geography trainer").
- **Country names:** Natural Earth's long names with a few overrides
  (`NAME_OVERRIDE` in `tools/build_data.py`), e.g. "Czechia", "Eswatini",
  "Republic of the Congo", "Timor-Leste", "Côte d'Ivoire", "The Gambia".
- **Regions of borderline countries** (from Natural Earth): Russia in Europe;
  Turkey, Cyprus, Georgia, Armenia, Azerbaijan and Kazakhstan in Asia; Egypt in
  Africa. Each place is in exactly one region.
- **Dot crowding in World rounds:** at full-world zoom about 100 countries are
  dots (Europe, Caribbean, West Africa). Zooming in turns them back into
  shapes. Could raise or lower the threshold (`MAP_SETTINGS.dotBelowPx`).
- **Region rounds zoom** in every mode (Tyler, 2026-11-26: no real downside; was off as planned). `SETTINGS.zoomInRegions`.
- **Name of the project folder** ("geo-trainer").
- **Which keys:** Z / Backspace (undo), S (Skip), Esc (pause / resume),
  I (island panels), M (menu) in a round, shown on each button; Alt + the
  letter in typing rounds. The menu and
  end screen use Tab / Shift+Tab, Enter or Space (Tyler: no menu hotkeys).
- **Mode names and the menu wording** ("Mode", "Easy / Normal / Hard",
  the note under it, the mode tag in the bar).
- **Island panels (2026-11-18):** which regions have them (North America,
  Oceania), their areas, sizes, corners and enlargement (`src/layout.js`),
  the grey line and the panel island colour (`--panel-line`,
  `--panel-island` in tokens.css), the key I and the button word "Panels".
  World centred and North America nudged (×1.15, 5% left, 6% up).
- **Gameplay wording (2026-11-18):** "Skip" (was "I don't know"; Tyler,
  2026-11-25), "Undo", "Pause" /
  "Resume", a big pause symbol (two bars, Tyler) in the middle of the
  blurred map, "Took back X.", "X is in Eastern Africa." (Tyler dropped
  ": click it to go on"; Natural Earth's
  subregion names, "the Caribbean"), the end list's "To review" and
  "clicked for X".
- **Stats page (Stage 2):** still the builder's: the layout (sticky
  filters, the map about one screen tall, charts in two columns below),
  most words on it, the button word "Stats" and its place on the menu, the
  order of the charts, the day starting at midnight, mix-up lines only
  inside the region on a region's map, the grid's 20 places and its
  ordering, the improvement graph's label placement. Tyler's round 1
  verdict is below ("Stats page, round 1").
- **Hard mode's buffer:** 8 screen pixels (`MODES.hard.bufferPx`).
- **Typing mode (2026-11-21):** the menu row's words ("Question", "Click"
  / "Type") and its notes; "Name this country" / "Name the country at the
  pin"; the box's placeholder "Name, then Enter"; the mode tag "Type ·
  Normal" / "Click · Normal"; the green ring (0.7 s, grows 5x); the feedback ("Close: check the spelling.", "Which one?", "Not
  a country name.", "That's Iran.", "Right: it's spelled Niger.", "Type
  Niger to go on.", "X is already answered."), the end list's "typed for
  X"; the asked country in the reveal blue without the pulse; the pin (a
  5 px blue dot; an asked dot drawn at 6 px); the alternate names
  (`ALIASES` in `src/names.js`); the small-island list
  (`tools/build_pins.py`); the World zoom depths (by area since
  2026-12-23, `src/zoom.js`).
- **Pause look:** a 16 px blur; a revealed answer's blue still shows
  through as a blob.

## Logging a guess (2026-11-12, advisor consulted)

Question to the advisor (Fable 5.2): how should "the last one was a guess"
reach the append-only log? Options: (A) a separate mark line; (B) hold each
question's lines until the next question so `guess` goes on the click line;
(C) a "guessing" toggle pressed before answering.

Advice: **A.** B keeps clicks unsaved on purpose (data-loss risk, and the end
screen has no natural moment to save). C asks at the wrong moment: you only
know it was a guess after you see the result. Shape: add `"type"` to every
line (`answer` / `mark`); a missing type means answer, and readers skip
unknown types so new line kinds can be added later. Link a mark by
session + round + target plus `of_ts`, because retries can deliver lines out
of order. Allow un-marking with `value:false` (the latest wins). Don't bump
`v`: it versions each line's own shape. Built as advised. This adds to the log
format in PLAN.md.

**Tyler's call: a guess is a failure.** A right answer marked as a guess
turns red, is taken out of the first-try score, and goes into the misses (so
"Replay misses" includes it). The log still says the click was correct; the
mark line is what makes it a failure, so readers (Stage 2 stats, Stage 3
tracker) count it as one. Rule of thumb for marking: if you wouldn't have bet
on it, it's a guess; a hunch you'd have bet on counts as known.

## Modes (Tyler, 2026-11-12)

- **Normal:** 3 tries. Answered countries stay coloured for the whole round
  and can't be clicked again.
- **Hard:** 2 tries (one fewer wrong click). Answered countries stay clickable
  (clicking one is a wrong answer) and stay coloured only until the next
  answer, so you can't narrow it down by what's left. All colours come back
  on the end screen.
- Toggle in the menu (H); remembered in the browser. Replay and play again
  keep the round's mode. The rules are `MODES` in `src/game.js`.
- **Log:** answer and mark lines now carry `"mode"`; answer lines carry
  `"left"` (places still to go in the round, this one included). Both are
  additions, no version bump, as with `type`. Lines without `mode` are normal.

## Style brief (Tyler, 2026-11-12; Style stage, Step 1)

- **Themes:** light and dark, and maybe one extra theme later. So the
  tokens need themes as blocks that re-point roles (as PLAN.md already
  says), with room for a third. **Picking:** follows the Windows light/dark
  setting by default; a switch in the game picks any theme by hand
  (remembered) and can go back to following Windows.
- **Family:** its own thing. personal-web's look is not a constraint.
- **Atlas or game:** mostly atlas. It should look like a good map first;
  game feedback is understated.
- **Motion:** a little feedback. Short cues on right, wrong and reveal only,
  never in the way of the next click.
- **Words toward:** scholarly, friendly, refined, unpretentious, clean,
  geometric, dimensional, structured, balanced, natural, screen-native,
  pixel, field notebook, transit map, puzzle, flashcards.
- **Words away:** grand, minimal, monochrome, pencil, metal, leather-bound,
  antique, atlas, childish, cartoony, flashy, gamified, corporate, trendy,
  clinical.
- **What Tyler meant by three of them:**
  - *Atlas (away)* means map-first, but not the printed-atlas look (no aged
    paper, serif labels, hatching). "Mostly atlas" above means the map is
    calm and leads.
  - *Pixel* means a pixel-art touch: some deliberate pixel style (numbers or
    titles in a pixel face, chunky pixel icons), not pixel art throughout.
  - *Dimensional* means tiles you could pick up: countries and buttons with a
    visible edge or thickness, pressing down when clicked.
- **Read-back (builder, for Tyler to correct):** the "toward" words describe
  designed information on a screen (transit map, flashcards, field notebook,
  puzzle): ordered, geometric, approachable, with colour (away from
  monochrome and minimal) and some physical depth. The "away" words reject
  two things: the old-book look (antique, leather-bound, pencil, grand) and
  the app-store look (gamified, flashy, cartoony, trendy, corporate). The
  live tension is *pixel* and *tiles* (playful, game-like) against
  *scholarly* and *refined*; the look has to be game-like through the
  object itself (a tile, a puzzle piece), not through points and effects.
- **Depth (after Step 2):** buttons and panels only. The map stays flat; the
  "tiles you could pick up" feel lives in the interface (a visible edge, a
  press-down), not in the countries.
- **Step 2:** Tyler has no strong references this time, so the builder
  shows a board of example styles and Tyler marks keep / not on each.

## Style workshop, round 1 (Tyler, 2026-11-12)

Three looks shown on `/style/`: A Natural, B Diagram, C Notebook.
- **None of the dark modes worked**, mostly because the mix of colours
  didn't. Dark gets its own pass once light is settled.
- **Notebook is the favourite**, but it leaned too hard into its style.
  Keep: square corners (no rounding), the grid wasn't a complaint.
  Too much: the ink-dark lines (borders, rules, outlines). Hard dark edges
  are good but only on a few important objects. Keep the pixel font, but
  toned down.
- **Direction:** move Notebook a little toward Natural or the placeholder;
  light-mode colours need tweaking. Round 2 shows two variants, Notebook's
  interface on Natural's map and on the placeholder's map.

## Style workshop, round 2 (Tyler, 2026-11-12)

- **C1 and C2 rejected** (Notebook's interface on Natural's / the
  placeholder's map). What he meant in round 1: he likes Notebook's *style*,
  and liked that Natural and the placeholder were *more laid back*. So keep
  Notebook and relax it, rather than swap its map for another look's.
- **Round 3** turns Notebook into dials on `/style/`, one per element (map
  lines, map line weight, interface lines, paper, grid, hard edges, answer
  colours, pixel face), with three starting points: Round 1, In between,
  Laid back. Tyler says which elements get better or worse. Light only.

## Style workshop, round 3 (Tyler, 2026-11-12)

Tyler's preferred Notebook dial settings (light):

| Element | Choice |
|---|---|
| Text face | the look's own (Segoe UI) |
| Numbers and title | pixel, VT323 (both) |
| Map lines | charcoal |
| Map line weight | thin |
| Interface lines | charcoal |
| Paper | the placeholder's (warm off-white land, pale blue sea) |
| Grid | round 1 (20 px, full strength) |
| Hard edges | panels only |
| Answer colours | the placeholder's |

He also added his own references in `visual-inspiration/`; what they push
toward is in `docs/style/inspiration.md`, "Tyler's own references".

## Style workshop, round 4 (2026-11-12)

Tyler on his references: the drawn images were for their page layout (kept
for the later home-page redesign); the images aren't ranked, they serve
different purposes; **no map key**. He wants to see both **a single colour**
and **several colours in one cohesive palette**. Round 4 on `/style/` adds
those, an accent colour, latitude/longitude lines, a monospace labels face,
`[S]` keys and a pointer on the mouse box, all on top of his round-3 picks.

## Style workshop, round 5 (2026-11-12)

Tyler: the theme is a digital notebook with a touch of TUI / cyberdeck /
retro, but the design felt stuck. Builder's read: rounds 1 to 4 only changed
values (colours, line weights, faces) on the Stage 1 placeholder layout, and
the references get their character from layout, type scale and annotation.
So round 5 is three whole-screen sketches of the round on
`/style/sketches.html`, each with a budget of two neutrals and one accent:

- **Plate:** framed map with degrees in the margin, no top bar, the question
  as a title, progress as a big pixel number, one status line, controls as
  text in brackets. Greys for answered, orange for missed / revealed.
- **Page:** one gridded sheet; a margin column with the question, numbers
  and a running log of answers; the map in one coral ink. First try a pale
  wash, second and third try a pixel dither, missed solid. (Dither sits near
  the "hatching" Tyler ruled out for the printed-atlas look: his to veto.)
- **Deck:** dark, after the seat-picker. Slate tiles with gaps for borders,
  grey steps, one lavender; a crosshair with latitude and longitude; the
  name box points at the mouse; monospace throughout.

All wording is the existing wording. Waiting on Tyler's reactions (which
parts to keep from which sketch). Menu and end screen are not sketched yet.

### Round 5 verdict (Tyler, 2026-11-14)

- **Plate:** a good execution of the notebook style. Likes the latitude and
  longitude. Not a fan of single colour as built; prefers several colours if
  they can be done well in the style. The case for single colour is
  simplicity and modes where colour is mostly not needed.
- **Hard mode will probably be the default** (colour fades after each
  answer), so few answer colours are on screen at once.
- **The mouse box: as simple as possible.** It shows only the name to click.
  No leader line, no crosshair, no second line.
- **Page:** rejected (too visually stimulating; no to the yellow paper).
  One thing to keep in mind: its side column could become a **review panel
  on the end screen**.
- **Deck:** likes the vibe a lot: the full-screen map, the title sitting on
  top of it, the bar along the bottom. But too dark, even for a dark mode,
  and it doesn't feel connected to the notebook.
- **Round 6:** the Deck layout in a lighter dark and in a light version,
  each with and without notebook elements added back (four variants),
  several answer colours, the simple mouse box.

### Round 6 verdict (Tyler, 2026-11-14)

Moving in the right direction.
- **Full-screen layout beats Plate.** Plate is dropped.
- **Leaning toward notebook** (outlines on the countries, the longitude
  lines), not fully set on it.
- **Dark:** a little darker than round 6, not as dark as round 5.
- **Greys should be neutral**, not yellow-grey or blue-grey.
- The line along the bottom was too thick, and the softer dark cost the
  bottom bar its contrast.
- **Answer colours still not right: use a premade, well-liked palette.**
- **Round 7:** neutral greys, the in-between dark, a thin quiet rule above
  the bar, bar text in full ink, and a switch between published palettes
  (Nord, Catppuccin, Gruvbox, Solarized, Tableau 10, ColorBrewer RdYlGn,
  Okabe-Ito). Rounds 5 and 6 stay viewable at `/style/round5/` and
  `/style/round6/`.

### Round 7 verdict: the base look (Tyler, 2026-11-17)

"Essentially there" for the current game.
- **Base versions: Notebook dark and Notebook light** from round 7 (Deck
  layout: full-screen map, title on it, one bar below; neutral greys; thin
  drawn borders; latitude/longitude lines and edge degrees).
- **Colours: a simple scheme of green, red and blue.** Red may vary
  slightly in tone in the game to show different levels of error.
- **Visual toggles in the final design:** the player can turn individual
  elements on and off, e.g. country outlines, the grid, latitude labels,
  longitude labels.
- **Later, once the site has more structure:** more customisation,
  including extra colour profiles / themes.

Follow-ups (Tyler's answers, 2026-11-17):
- **Green = first try only.** Second try light red, third try mid red,
  missed (and a guess) deep red. Matches the score, which counts first tries.
- **Blue = "look here" everywhere:** the revealed answer, the keyboard focus
  ring, and pressed toggles (e.g. "Was a guess").
- **Hues: Radix Colors** (Tyler, 2026-11-17, replacing his own set from
  earlier that day): green grass9 `#46a758`, red red9 `#e5484d`, blue
  blue9 `#0090ff`, the same on light and dark. Red9 is the most-wrong red
  (missed / guess); the 2nd- and 3rd-try reds stay close to it (only a
  little lighter, same hue), made by the builder.
- **Accessibility is not a goal** (Tyler: a personal website). Colour-blind
  separation and contrast targets in `docs/style/principles.md` no longer
  bind; the builder's tuned sets and the colour-blind view were removed.
- **Visual toggles are built now, with the restyle,** in a small settings
  section on the menu, remembered in the browser, next to the light/dark
  switch. First list: country outlines, latitude/longitude lines, latitude
  labels, longitude labels. (Builder's reading: "grid" means the
  latitude/longitude lines; the old square grid is gone.)

## Restyle in the round 8 look (2026-11-17)

The game itself now uses the round 8 sketch (Deck layout, notebook):
Notebook light and dark from `src/tokens.css`, the map filling the window,
caption / question / feedback on the map's top-left, progress top-right in
VT323, one bar below with the controls as `[G] Was a guess`, `[S] Skip`,
`[Esc] Menu`, the lat/long under the mouse in the bar, and degrees along
the left and bottom edges that follow zoom and drag. The mouse box shows
only the name (its second line is gone; the message stays in the feedback
line). Wording, rules, keys and the log are unchanged; the progress reads
"12/49" instead of "12 / 49".

Builder's calls:
- **Settings** live on the menu, remembered in this browser
  (`geo-trainer.settings`); defaults: follow Windows, everything shown.
  "No outlines" is the sketch's plain variant (gaps in the sea's colour).
- **Edge degrees:** latitudes at the left edge at the parallel's height
  (parallels are straight in Equal Earth), longitudes where each meridian
  meets the bottom edge, or below its southern end when the globe stops
  short of the edge (World, zoomed out). Thinned to 20° / 30° / … steps
  when 10° labels would touch. Latitudes keep clear of the question.
- **Workshop pages frozen:** `/style/`, `/style/sketches.html` and the
  round copies now load `style/stage1-app.css` and
  `style/workshop-tokens.css`, copies of the game's CSS from just before
  the restyle, so they still show what Tyler judged. They aren't
  maintained.
- The bar has a fixed height, so a longer label never resizes the map
  (a resize would reset the zoom).

## Notes for later (Stage 3 tracker)

- **The shrinking pool (Tyler).** As a round goes on, fewer countries are
  left, so a right answer says less about memory: with 3 left, you can get
  it by elimination. In easy mode (called normal before 2026-11-18) this is stronger, because answered
  countries are coloured and locked. The tracker should trust an answer less
  as `left` gets small (below some threshold, or smoothly), and trust hard
  mode answers more, since nothing is locked and colours fade. The click is
  still logged in full; only how much it counts changes. `left`, `mode` and
  `scope` are in every answer line for this. The size of the scope (from
  `places.json`) gives the starting pool. In a "replay misses" round, the pool
  is the whole scope minus what's been answered that round, not just `left`.
- **A guess is a failure** (see above).
- **Strength goes on the stats page (Tyler, 2026-11-19).** Stage 3 turns the
  log into a memory strength per place. Once that formula exists, make it a
  **map view** on the stats page ("strength", beside first-try rate, times
  asked, …) and **part of the stats data** (a column in the places table,
  each region's average, and how it has moved over time). The stats page
  lists its map views in one place so this is one more entry. Strength is
  computed from the log each time, never written into it.
- **Read the log through `src/history.js`** (Stage 2), not by hand: it
  applies every reading rule in "Log review" below. Replay rounds now say
  so (`replay: true`), so the shrinking pool above can be worked out
  exactly for lines from 2026-11-19 on.
- **Learning flags: Type first, then Click on the weak ones (Tyler,
  2026-11-23).** Once the formula is working, the best way to learn flags is
  probably: a Type round to find out which flags are already known (typing
  is recall, with no list to pick from), then a Click round whose grid holds
  **only the flags you struggle with**, not every flag in the region. Today's
  Click grid always shows the whole region (a replay too, so misses can't be
  found by elimination); this would be a separate round built from the
  tracker's weak list. Note that a grid of only weak flags is a small pool,
  so the shrinking-pool rule above applies to it strongly. Flags answers
  aren't saved yet (`PAUSED_LAYERS`), so this also needs flags saving turned
  on first.

**Every in-round action has a key** (Tyler, 2026-11-12). Clicking the map
is the only thing done with the mouse alone. Menus use Tab instead of keys.
The "was a guess" button is not on the end screen, so the round's last
country can't be marked.

## Made while building Stage 1 (2026-11-12)

- **Kosovo's id is `XKX`** (the code the EU and IMF use; ISO has none).
  Other places without an ISO code get `territory:<name>`.
- **Åland is folded into Finland**, alongside Somaliland → Somalia and
  Northern Cyprus → Cyprus as planned.
- **Territories** (Greenland, Puerto Rico, Western Sahara, Hong Kong, …) are
  drawn and clickable, so a wrong click on one names it, but never asked and
  never get dots.
- **Scopes live in `places.json`** next to the places, so a new map set
  brings its own regions and views.
- **Tiny places are decided at draw time**, not in the data: anything smaller
  than 10 px on screen gets a dot, so Rwanda is a dot on the world map but a
  shape in the Africa view.
- **Log details:** Skip writes a line with `clicked: null`. The click on the
  revealed answer is not logged (it isn't an answer). Clicks on the sea are
  ignored. `ms` is time since the prompt, or since the previous wrong click.
  `ts` is UTC to the second; "today" for `first_today` is the local date.
- **Port 5180** (personal-web uses 5173).
- **All 197 askable places are in the 1:50m file**, so the 1:10m fallback
  exists in the script but wasn't needed.

## Gameplay changes (Tyler, 2026-11-18)

Asked for before Stage 2:
- **Three modes.** Easy = the old normal (3 tries, colours stay, answered
  places locked). Normal = the old hard (2 tries, only the latest colour
  shows). **Hard** = Normal with no borders on the map: you have to know
  where a country is, not its shape. A small buffer around each country
  forgives a slightly misaligned click.
- **End screen** on the left; the bar stays.
- **Mix-ups:** a country clicked by mistake for another (asked Cambodia,
  clicked Thailand) and later got right is tinted the first level of wrong
  (the 2nd-try red) on the end screen and goes into the review set.
- **Pause** that blurs the map. **"Was a guess" and Skip removed**, replaced
  by **"I don't know"**. **Undo**: takes back the last country click or
  button, never a pause.
- The blue reveal line names the region instead of "Here it is" (helps find
  islands on the world map). A wrong click flashes **red**, not black.

Builder's calls:
- **Mode ids and the log.** Renaming would have changed what "normal" and
  "hard" mean in lines already written, so log lines are now **v2** and the
  rule is written down: in v1, normal (or missing) = today's easy, hard =
  today's normal (`MODE_IN_V1`). The menu's remembered mode moved to
  `geo-trainer.difficulty` (the old key is read once with the old
  meanings).
- **The buffer.** Overlap is settled in favour of the country being asked:
  a click within 8 px of it counts, even on a neighbour's land or another
  buffer. Otherwise the click is what's under the pointer, or (on the sea)
  the nearest country within 8 px. Pixels on screen, so zooming in makes it
  tighter on the ground; tiny places also keep their dot click areas (the
  dots themselves are hidden in Hard). A buffer hit is logged `near: true`
  so the tracker can trust it less if it wants.
- **Hard's plain map is for the round only**: the end screen has borders
  back, for reviewing. Territories, hover and dots don't give shapes away.
  Lat/long lines stay (they're not a country's shape).
- **Mix-ups** count whichever order they happen in (in Normal and Hard you
  can click an answered country by mistake later). Only countries in the
  round are tracked. **Tyler: a mixed-up country leaves the first-try
  score** too (as a guess did). During the round it keeps its green; the
  bar's score drops when the mix-up is known.
- **Undo** steps back one action at a time, including the click that moves
  on after a reveal. The log is append-only, so an undo writes an `undo`
  line pointing at the answer it takes back (`of_seq`); every line now has
  a per-session `seq` for this, since two lines can share a second. After
  an undo, `ms` counts from that question's prompt again. No undo on the end
  screen (it has no keys).
- **Pause** stops the clock and leaves the paused time out of `ms`. While
  paused only Pause / Resume and Esc work. Not logged.
- **"I don't know"** logs exactly as Skip did (`clicked: null`). Guess
  marks already in the log still count as failures; none are written now.
- **Regions:** `places.json` gained `subregion` (Natural Earth's UN
  subregion, e.g. "South-Eastern Asia", "Polynesia"); shapes unchanged.

## Map fit and islands (2026-11-18, sketches, waiting on Tyler)

Tyler: the screen is unbalanced (World has empty bands above and below;
North America is mostly empty Pacific because of Alaska), and small island
countries are only dots whose relative positions you memorise. Measured at
1360 × 700: World's countries cover 77% of the screen, North America 70%,
Oceania 55%; 78 of 197 countries are dots on World, 9 of 23 in North
America, 9 of 14 in Oceania. On World, the Pacific islands sit on both
edges, so the map can't grow unless they're shown another way or the edge
moves.

Sketches at `/sketch/islands.html` (switches in the bar; a small quiz on
top, N shows the answer):
- **Now:** the game today.
- **A, fit to what's asked:** each asked country's main part (its biggest
  piece, so not Alaska or French Guiana), cut to the region's box, fills the
  screen below the question. On World the edge can go in the widest
  stretch of sea with no country (switch "World edge in Pacific"; it lands
  at about 149°W, so Oceania stays in one piece on the right).
- **B, A + inset panels:** fixed boxes with their own zoom: World
  (Caribbean, Pacific islands), North America (Lesser Antilles), Oceania
  (Micronesia; Fiji, Tuvalu, Tonga, Samoa). A dashed box marks each on the
  main map. Placed on open sea by measurement.
- **C, A + zoom circles:** one magnified circle per small island country
  that is a dot right now, tied to the map (follows zoom and drag); they
  push each other apart, with a line to the island when moved.
- **D, A + magnifier:** hold Shift; a ×5 lens follows the mouse; clicks in
  it count.

Builder's notes: the World map fills the screen top to bottom in A, so B's
insets on World have to sit on sea in the left half. In A the tall regions
(North America, Africa, South America) are limited by height and keep open
sea on both sides, now balanced rather than all on one side.

### Round 1 verdict (Tyler, 2026-11-18)

- **Don't move the World map's edge**: it looks odd.
- **World:** all too extreme. A is the least, so it's the baseline, though
  without the moved edge it does little. B's boxes are too big; the
  Caribbean one needs only Puerto Rico and east (not Cuba, Haiti, the
  Dominican Republic); the Pacific one isn't zoomed in enough. C is too
  cluttered, and wrong in kind: it shows one island per country, though
  many are several landmasses; squares may suit better than circles; some
  potential if mixed with B. D is cool but slow where time matters.
  Instead: **a zoom key** (like Shift) that zooms to a predefined area
  and zooms back when the right country is picked or the key is pressed
  again; leaning to every part of the map having an area.
- **Regions:** A is worse than Now (Now zooms in a little more). B is good
  in North America (lots of empty space; could be bigger, for more zoom),
  OK around Fiji, too zoomed out in Polynesia, does nothing elsewhere. C is
  fine in Africa and Asia, terrible in North America (clumped: you lose
  relative position), OK in Polynesia. D isn't useful in regions.
- Alaska and Hawaii leaving North America mostly empty: pinned, not urgent.
- **Wants one set of features for every mode and region**, so it feels
  cohesive, not an option per region.

### Round 2: E and F (2026-11-18)

Three parts, each switchable on the sketch page; E and F are presets:
- **Fit:** *boxes* (Now's region boxes; World fitted to its countries'
  main parts, edge where it was) or *tight* (every region fitted to its
  countries' main parts; the question may overlap the sea).
- **Zoom:** *Space* (Tyler: Space, toggle): the map zooms to the area under
  the mouse; Space again or the right answer zooms back. 38 hand-made
  areas cover the land (Eastern Caribbean is Puerto Rico to Trinidad); the
  smallest area holding the mouse wins, else the nearest. How far: until
  75% of the area's countries are 20 px, but by default never past what
  fits the whole area (tiny islands stay small and their marks carry
  them); at least ×1.5, at most ×16. All in the Tune panel. Or *scroll*
  (free zoom in every region), or *off* (as the game).
- **Islands:** *marks* (every island of a small island country gets a
  mark, inside a soft outline round them all; the outline is the click
  area, and where outlines overlap the nearest islands win; hidden in
  Hard unless coloured), *frames* (square magnified frames tied to the
  map with a dashed box and a line to the spot; a cluster shares a frame
  (Eastern Caribbean; Fiji, Tonga, Samoa, Tuvalu), a spread-out country
  gets its own, showing all its islands; no labels, since names would give
  answers away), or *dots* (as the game).
- **E** = boxes + Space + marks. **F** = tight + scroll + frames.

### Round 2 verdict (Tyler, 2026-11-18)

- **Frames don't work**, and won't on the World map. In North America and
  Polynesia B (insets) beats F. Frames or panels might still suit the
  regions (where you don't expect to zoom or pan): decide after seeing the
  changes below there, keeping it coherent with the rest.
- **The shading round island countries: liked a lot**, in principle, for a
  zoomed-out map. Not the little white marks on the islands, and not the
  darker patches where shapes overlap.
- **The zoom key: liked**, but how far it zooms varies a lot with where the
  mouse is (fine in principle; areas and zoom to be tuned later). It was
  slow and jumpy, and blurry at the edges for seconds afterwards: bad
  enough to spoil it, so performance has to be fixed first.

### Round 3 changes (2026-11-18)

- **Shading:** no island marks by default (Tune can bring them back); each
  outline is one even tone (opacity on the whole shape, so its fill and
  rounded edge don't stack); neighbouring outlines are cut apart where they
  meet (each spot goes to the nearest country's islands, the same rule as
  the click).
- **Zoom speed:** measured at 33 ms of script per zoom step at World
  (dots ~10 ms, the island shading ~10 ms, the rest), before the browser
  redraws the whole map, every step. Now a Space zoom animates the map as
  one picture (a CSS transform the browser just slides) and the map is
  drawn once at the end: in, the current view is blown up and then
  redrawn sharp; out, the new view is drawn first and shrinks into place.
  While a scroll or drag moves, the shading and boxes just follow; they're
  redrawn once it stops (new `map.onZoomEnd`). The map is a little soft
  during the 250 ms slide and sharp at the end.

### Round 3 verdict (Tyler, 2026-11-18)

- **Shading: less liked once seen**: too dark, or more splotchy and
  disorganised than a dot to click. An outline round Polynesia's spread-out
  countries looks odd; in the Caribbean everything is too close to tell
  what you're clicking without zooming. Builder: drop it, back to dots.
- **Zoom: the faster animation didn't help much.** Rather than animate,
  jump straight to the area (Tune: animation 0) unless real optimisations
  are found. Builder's read: the cost is the browser redrawing the whole
  detailed map (not measured yet); fixes if it still lags after a jump:
  coarser shapes when zoomed out, borders without non-scaling strokes,
  or a canvas map.

### Round 4: G, panels (2026-11-18)

Tyler got a version from another assistant ("Island Preview", a copy of
this game with an island chart). He liked: the rough look of the panel and
its level of zoom, in North America and Oceania only (not World); no dots
inside it; Australia and Hawaii partly covered is fine; a switch to hide
it; the main map's dots stay. Didn't like: World; paging between two
charts in Oceania (show both at once); a Cuba and Haiti zone in North
America; the enlargement of small landmasses (that version enlarges each
small island in place, up to about 24×: a little is fine, that much isn't);
the panel's degree labels, title and white frame. The dashed line marking
the area on the main map is good.

Sketch G, built from that:
- Now's fit; panels only in North America (Eastern Caribbean, Puerto Rico
  and east) and Oceania (Equatorial and South Pacific, both at once), using
  the preview's areas. No dots, title, labels or frame: just the map, edged
  with the same dashed line that marks its area on the main map (the
  dashed box there is exactly what the panel shows).
- Small islands enlarged in place by at most ×2 (Tune: 1 = off, up to ×6).
  A click within 10 px of an island in a panel counts. I (or the Panels
  button) hides them.
- **Finding:** the preview's areas are wide, so its panels barely magnify
  (about ×1 in Oceania and ×1.6 in North America at a 1024 px window);
  its islands looked big mainly because of the strong enlargement. With
  enlargement capped, Tune's "panel zoom" (1 = the preview's areas, 2 =
  half as wide) trades area covered for size.

### Round 4 notes and round 5 changes (Tyler, 2026-11-18)

Tyler: pretty good; thoughts on the magnification itself later. Changes:
- **Lines:** a softer colour; dashed on the main map for the area shown,
  the same colour solid round the panel. (Placeholder colour: the "look
  here" blue half mixed into the paper, `--panel-line` in the sketch.)
- **Oceania:** panels may differ in size and zoom to fit their countries
  (they aren't compared with each other). Now: Palau, Micronesia, Marshall
  Islands, Nauru and Kiribati's Gilbert Islands in one wide panel with
  1.5× the enlargement (the smallest islands); Vanuatu, Fiji, Tuvalu,
  Tonga and Samoa in the other. Each panel takes its box's shape.
- **North America:** a tall panel, Puerto Rico and east (about ×5 at
  1360 px).
- **World:** centred on its countries; the question may overlap the map.
  (G had been using A's fit with a 100 px top margin, regions included;
  regions are now Now's boxes, as intended.)
- Builder's note: at 1360 px the far-north panel covers 44° and is about
  the main map's scale, so only its enlargement (×3) makes islands bigger;
  the South Pacific panel magnifies about ×1.5. Splitting the far north
  (Palau and Micronesia / Marshalls, Nauru, Gilberts) would magnify more.

### Round 6 (Tyler's notes and changes, 2026-11-18)

- **Lines:** soft grey matching the map's greys (placeholder: the quiet
  ink a little more than half mixed into the paper), dashed on the map,
  solid round the panel.
- **North America:** bigger (the Pacific has room) with more sea round
  the islands.
- **Oceania:** much more enlargement for the tiny islands (far north ×6,
  south ×3.5 at the default Tune), keeping each island's own shape (it is
  scaled about its own middle); more sea inside the southern panel.
  **More panels** switch: Oceania in four (Palau and Micronesia as a long
  strip bottom-left; Vanuatu above it; Fiji, Tuvalu, Tonga, Samoa
  bottom-right; Marshall Islands, Nauru, Gilberts above that).
- Builder's note: the medium-detail map draws each small island with only
  6 to 16 points (Micronesia and the Marshall Islands as 5 pieces each), so
  enlarged islands look crude whatever the method. Natural Earth's 1:10m
  file would give real shapes for the panels (a download, waiting on
  Tyler's OK).

### Round 7 (Tyler's layout, 2026-11-18)

- Grey line softer in dark mode.
- **North America:** main map nudged left and zoomed in (×1.15, 5% left,
  6% up; Tune) so Panama stays and Canada and Alaska slip off the top;
  the panel unchanged. (New opt-in `view.nudge` in map.js.)
- **Oceania in three panels:** Palau and Micronesia (strip, bottom-left);
  Marshall Islands, Nauru and the Gilberts above it (where Vanuatu's
  panel was, enlargement down from ×3 to ×2.4 per Tune unit); Vanuatu,
  Fiji, Tuvalu, Tonga and Samoa bottom-right, 1.2 × the area in a 1.2 ×
  bigger panel (same zoom, more sea), with Tuvalu enlarged more and the
  rest less (`enlargeById`). The two- and four-panel versions are gone.
- **Clicks in panels:** counted within 14 px of an island (was 10), and the
  mouse becomes a hand wherever a click would count.

### Round 8 (Tyler, 2026-11-18)

- The Palau and Micronesia strip a little less tall (latitudes 4.5 to
  10.2: 95 px tall at 1280 px, was 114).
- **No country borders** (Tyler meant the map's country outlines, as the
  game's Settings > Map switch, not the panel's line; first read wrongly).
  The sketch now has an Outlines switch, off by default; the line round
  each panel is back (Tune switch).
- Less enlargement in the two northern panels: the strip ×2.4 and the
  Marshall Islands panel ×1.9 per Tune unit (were ×3 and ×2.4).
- With outlines off, the game edges each country in the sea's colour
  (gaps); on a tiny island that edge ate the island, so inside panels
  islands get no edge. They're pale then (light grey land on near-white
  sea). Tyler: darken them in light mode, lighten in dark: panel land is
  the land colour 18% of the way towards the ink (was 25%; answer colours
  still win).
- The stronger panel land colour is for island countries only (Tyler:
  Venezuela and the Dominican Republic keep the normal colour; unasked
  territories such as Puerto Rico keep theirs too).

## Territories don't light up (Tyler, 2026-11-18)

Territories (drawn, never asked) aren't highlighted on hover like
countries, but **a click on one is still a wrong click** (Tyler first asked
for clicks to be ignored, then changed his mind the same day; that version
was undone).
- **Data:** Natural Earth draws some territories as pieces of a country,
  so hovering Martinique lit up France and clicking it was "France".
  `SPLIT_OFF` in `tools/build_data.py` now makes them territories of their
  own: French Guiana, Guadeloupe, Martinique, Réunion, Mayotte (from
  France), Bonaire, Saba and Sint Eustatius (from the Netherlands), Tokelau
  (from New Zealand). Shapes unchanged; still 197 asked. Parts of a
  country proper stay with it (Alaska, Hawaii, the Canaries, Azores,
  Madeira, Galápagos, Easter Island). Older log lines with clicked FRA,
  NLD or NZL may have been one of these pieces. Hover already skipped
  separate territories (only asked places change colour).

## Island panels in the game (Tyler, 2026-11-18)

Sketch G moved into the game ("implement this, out of the trial; don't
port any code about zoom"). Ported: the panels (North America's Eastern
Caribbean; Oceania's Micronesia strip, Marshall Islands panel and South
Pacific panel), their enlargement, 14 px click zone with a hand cursor,
grey lines (solid round the panel, dashed round its area on the main map),
the stronger land colour for island countries in panels, I to hide them,
World centred on its countries, North America nudged. Not ported: the
Space zoom, its animation, the Tune panel.

Builder's calls: panels show on the round and on its end screen (so the
end colours show there too), not on the menu; they blur when paused; the
I setting is remembered in this browser; a panel click is logged with
`via: "panel"` (additive, no version bump); latitude labels are left out
where a panel covers the left edge. The sketch page is unchanged and
still uses its own copies.


## Stats page answers (Tyler, 2026-11-19)

Stage 2 is a **page of its own off the main menu** (`stats.html`), not a
screen of the game. **The map is the main view**, with charts and tables
after it, in the spirit of Anki's stats and its add-ons. Rates count
**every ask**, with a switch for first ask of the day only. **Modes are
pooled** where they ask the same thing (Easy, Normal and Hard all do); a
future set or layer that asks something else gets its own numbers, and
whether it shares the map is Tyler's call then. **Add `replay: true`** to
the log. The advisor isn't available (usage credits off), so the builder
reviewed the log format itself (next section). Plan: PLAN.md, "Stage 2".

## Log review (2026-11-19, builder; no advisor)

Done in place of the advisor's design review before Stage 2 builds on the
log. Question: is the log organised so the stats page, the Stage 3 tracker
and later sets and layers can read it without a format change? Checked on
the real log (1,941 lines). Verdict: **the shape holds**; three small
additions made now, because data only starts to exist from the day a field
is written. Everything else is a reading rule, to live in `src/history.js`.

**Kept as it is**
- **One self-describing line per event, append-only.** Each line repeats
  its round's context (set, layer, qtype, scope, mode), so any line can be
  read alone and a lost line costs only itself. No round-start or round-end
  lines: they'd depend on the page staying open to be written.
- **`v` changes only when an existing field changes meaning** (as v1 → v2
  did for modes). New fields and new line types don't bump it; readers
  treat a missing field as unknown and skip unknown types.
- **Identity:** `session` + `seq` names a v2 line uniquely. `session` is 6
  random base-36 characters (about 2 billion values), enough to merge logs
  from more than one device later without clashes. *(2026-11-21, code
  review: from now on it is `s-` + the start time in ms, base 36, + 4
  random characters. Random alone had about a 1 in 200 chance of one clash
  over 5,000 sessions, and a clash would silently drop lines as repeats
  and merge two sessions' rounds. Old ids stay as they are.)* v1 lines have no `seq`;
  for them the identity is session + round + type + target + attempt + ts.
- **`target` and `clicked` are place ids** and any future question that is
  answered by pointing at the map keeps them so. The tracker's key stays
  set | layer | qtype | target.

**Added (in every line, no version bump; built and tested)**
- **`replay: true`** on every line of a "Replay misses" round (Tyler).
  Absent means a normal round. Older rounds: guess from the first `left`
  being smaller than the scope.
- **`tz`**: minutes east of UTC at the time (-300 = UTC-5). `ts` stays UTC
  so lines still sort as text; `ts` + `tz` gives the local day and hour,
  which the calendar, streaks, hour-of-day chart and first-of-the-day all
  need, and which would be wrong after travelling without it. Older lines:
  assume the browser's time zone.
- **`round_ms`**: the round's clock at this line, pauses left out. The last
  line of a round gives its playing time, even if the round was dropped or
  the page closed, which a round-end line couldn't promise. Older lines:
  estimate from `ms`, each capped at 60 s.

**Reading rules (for `src/history.js`)**
1. Skip damaged lines; drop repeats by identity (none so far, but the
   page-close beacon can resend a batch whose POST already arrived).
2. A missing `type` means `answer`; skip unknown types.
3. v1 modes: normal (or missing) = easy, hard = normal (`MODE_IN_V1`).
4. An `undo` drops the answer with the same session and `seq` = `of_seq`.
   A `remove` line (2026-12-23) leaves its whole round out; the latest one
   wins (`value: false` puts it back).
5. v1 `mark` lines: latest wins; a right answer marked as a guess is a
   failure.
6. An ask = the answer lines for one target in one round, in `seq` (or
   `ts`) order; its result is its last line's attempt if right, 'miss' if
   it ran out of tries, 'idk' if `clicked` is null.
7. A first-try ask whose place was wrongly clicked for another place in
   the same round is a mix-up, not a first try (the end screen's rule).
8. **The day is worked out, not read:** local day = `ts` + `tz`, cut at
   midnight for now (a "day starts at" hour, as Anki has, can be a reader
   setting later). First-of-the-day comes from the asks, so it follows the
   same rule; the logged `first_today` stays as what the game believed.
9. Clicks on FRA, NLD or NZL before 2026-11-18 may have been an overseas
   piece (see "Territories don't light up"): counted as those countries.

**Rules for later changes**
- **Place ids are permanent.** Never reuse or rename one. If a split or
  rename can't be avoided, write it down with its date in a
  `data/sets/<set>/changes.json` that `history.js` applies to older lines.
  None needed yet.
- **Log what changes what a click means, not how the screen looked.**
  `near` and `via` are in; zoom level, window size, whether panels or
  outlines were showing are left out on purpose.
- **A question graded by closeness** (population, say) would add a
  `grade` from 0 to 1 beside `correct`, so readers that only know
  `correct` keep working.
- **Strength is never written into the log.** It's computed from it, so
  the formula can change.
- **Size:** the whole log is read at boot; at the current pace that's about
  25 MB after a year. When it starts to show, the server can send a
  summary or compress, without changing the log.

## Stats page built (2026-11-19)

Built as planned (PLAN.md, "Stage 2"). Builder's calls:
- **Mix-ups count against old rounds too.** The end screen's rule (a place
  got first try but clicked by mistake for another place in the same round
  isn't a first try) is applied to every round in the log, including those
  from before the rule existed. On the log as of 2026-11-19 that turns 185
  first tries into mix-ups: 73% first try overall instead of 84%.
- **A region filter keeps places, not rounds.** "Africa" shows African
  places asked in any round (World or Africa); the rounds list shows only
  Africa rounds (World shows every round).
- **The calendar ignores the time filter** (always the last year) and a
  click on a day filters everything to that day.
- **Long spans** show asks per week instead of per day (over 120 days);
  first try over time goes weekly beyond 35 days.
- **The map's colours come from CSS classes** (`step-1` … `step-5`, `few`,
  `selected`, `partner`) through `map.mark`, so map.js needed no change and
  the island panels mirror them like any other mark. A future numeric layer
  can do the same.
- **The Stats button waits** until every click is saved (up to 3 s), so
  the round just played is counted; if the server is down it says so and
  stays on the menu.
- Filters and the map view are remembered in this browser
  (`geo-trainer.stats`); a picked day isn't.

## Stats page, round 1 (Tyler, 2026-11-19)

- **"Recall"** replaces "first try" as the name of the rate (map view,
  tiles, tables). Outcome names ("first try", "2nd try") stay where they
  name a result.
- **Smooth colours, stretched from the lowest value in view to the
  highest**, not fixed steps. Recall: Excel's red → yellow → green
  (`--excel-*` in tokens.css, mixed in sRGB like Excel), never grey in the
  middle. Things that aren't good or bad (times asked) use one colour,
  pale to strong: the site's blue (Tyler may change it). Speed: red,
  redder is slower, with a By value / By rank switch.
- **No data is grey**, the territories' colour. No fainter colour for
  places asked under 3 times.
- **Times asked is ranked:** equal counts share a colour, the least and
  most asked set the ends (dense rank, `denseRank` in stats.js).
- **Speed is the median time until the right click** (wrong clicks before
  it included; misses left out). Places and Regions use it too. The
  "time to a first-try answer" histogram stays as it was.
- **Hover box:** the name, then asked, Recall, median time, one per row in
  grey. No "last asked" (only the Places table keeps it).
- **Removed:** the "Last asked" map view, the "First try over time" chart,
  Regions' "Places asked" and "Last played". Regions gained "Asks per
  country".
- **Mix-ups:** on a faint Recall map, stronger the more a place is mixed
  up; lines from hairline to the old thickest by count; drawn as great
  circles, so Pacific pairs leave one edge and come back on the other
  (map.js `pathOf`). Below: a grid (asked down the side, clicked along the
  top) and a by-country table, collapsed.
- **New: time to the right click, by day.** A faint line per country
  (that day's average), region averages in ink (one colour, named at the
  end), calendar days on the x axis, answers over 40 s left out, a box to
  include misses (counted with the time spent before giving up). Hover
  lights a country's line; a click shows it on the map.
- Builder's calls: colour by value goes through new map.js hooks
  (`setStyle` / `clearStyles`: per-place CSS values; island panels copy
  them), and stats.css mixes the colours, so both themes work without the
  page knowing any colour. The grid shows the 20 places in the most
  mix-ups, each next to the one it's most mixed up with.

## Stats page, round 2 (Tyler, 2026-11-19)

- **Recall gets By value / By rank** too (Speed already had it); the
  Mix-ups view follows Recall's choice. Remembered per view.
- **The map key is words only** (worst / best, least / most, fastest /
  slowest) on the colour bar: no numbers, no "no data" key.
- **A mix-up counts once per question**, however many times the same
  wrong place was clicked in it (stats.js `mixUps`, byPlace's clicked
  lists). The log check found seven such questions; the worst was Tonga
  on 2026-11-12 (Australia clicked on all three tries in about 2 s, before
  the island panels existed), which made the Australia–Tonga line. No
  sign of testing in the log.
- **Mix-ups are a pattern from 3 times up** (`MIX_MIN` in stats-page.js):
  lines, shading, grid and by-country table. A place's own history still
  lists every wrong click.
- **Mix-up colours:** exactly the Recall colours, faded towards the land
  (oklab, so no muddy browns): 25% for a place with no mix-ups, full for
  the most mixed up. No legend bar of its own.
- **Straight mix-up lines**; a pair whose short way round crosses the
  map's edge is drawn as two pieces, out of one edge and in at the other.
- **Asks per day scales:** per day up to 92 days, per week up to 730, per
  month beyond (heading says which). Checked on a 900-day synthetic log
  (`geo-trainer-long` config, port 5183, `.cache/long-log.jsonl`).
- Fixed: the "Include misses" box filled the row; table columns now have
  even 18 px gaps.
- **Progress graph options:** `sketch/progress.html` shows four
  candidates on real data (learning curve, countries known over time,
  most improved / slipping, rolling Recall), waiting on Tyler's pick. The
  current "time to the right click, by day" graph stays until then.

## Rolling Recall on the stats page (Tyler, 2026-11-19)

Tyler picked option 4 from `sketch/progress.html`. It replaces "time to
the right click, by day" (removed with its Include misses box and
`stats.improvement`).
- Recall over the last 100 asks, ask by ask, for the whole selection (the
  ink line: white in dark mode, always), and over the last 40 for each
  region (faint step lines). Short selections get a shorter window (a
  quarter of their asks, at least 5), and the note says which.
- **Click a line or its name to focus it:** it turns blue (`--look-here`)
  and the hover readout follows it; click it again, or All, to go back to
  All. Not remembered between visits (builder's call).
- `stats.rolling(list, w)` does the counting (tested). The sketch page
  stays as it was, frozen.
- Fixed in passing: the places table made the whole page scroll sideways
  in a narrow window; tables now scroll inside their own box.

## Stats page, round 3 (Tyler, 2026-11-19)

- **A region filter means that region's countries, everywhere on the
  page**, never the round's region. Asks already worked this way; now
  rounds do too (stats.js `applyFilter`): a World round shows up under
  Africa with only its African questions, marked "part", and its time is
  the time spent on those questions (each click capped at 60 s). Time
  played, minutes per day and the rounds list follow.
- **Rolling Recall:** the main line covers the last 200 asks (half the
  selection's asks when there are fewer than 400, at least 5), and is
  named after the region filter ("Africa"), or "All" on World.
- **Speed uses the Recall colours**, fastest green and slowest red, by
  value or by rank. Map views are now in the order Recall, Speed,
  Mix-ups, Times asked.
- **Mix-up lines one notch thicker:** 1.6 to 6.2 px (were 0.6 to 5.2).

## Stats page layouts, sketched (2026-11-20)

Tyler: the stats page is functional and interesting but disorganised and
not fully intuitive; reading it should be clear and organised. The
builder's read of why: the blocks alternate between four questions (how
much you play, whether you're improving, which places are trouble,
breakdowns); lists sit far from the map they belong to (mix-up grid and
places table about 3,000 px below); the headline numbers are under the
fold; a few things are said twice or under near-identical names (two
"speeds"; "First try" beside "Recall"); what each filter covers isn't
shown.

`sketch/stats-layout.html?layout=a|b|c|d` shows four answers **on the real
page**: `sketch/stats-layout.js` moves stats.html's sections into a new
arrangement, then loads `src/stats-page.js`, so filters, map views, picks,
tables and charts all work. Filters are shared with the real page
(`geo-trainer.stats`); the sketch remembers its layout and tab
(`geo-trainer.stats-sketch`).
- **A · Chapters:** one page under Overview (tiles, Rolling Recall),
  Places (map, regions, places, mix-ups), Habits (calendar, per day,
  rounds, hours), More (modes, first-try times); "Go to" links in the
  header, the current chapter lit.
- **B · Tabs:** Map / Progress / Habits / Tables, one screen each. The
  Map tab has a list beside the map ranked by the map's view (hardest,
  slowest, most asked, or mix-up pairs); picking from Tables jumps back to
  Map.
- **C · Map is the page:** like the game: the map fills the window, a bar
  below holds the view and time / mode filters, a left column drills down
  World › region › place (headline, small Rolling Recall line, regions
  weakest first, hardest places, mix-ups; the place card at the bottom
  level). The region filter is replaced by the drill-down. Everything else
  is behind "Charts and tables"; a pick there goes back to the map.
- **D · Report:** one column of sentences with the charts they talk about
  (Rolling Recall, the map, the calendar), every chart and table in a
  closed section at the end. Rules (placeholders): last 7 days against
  the 7 before (ignores the time filter); last N asks against the N
  before (N = 200, or half when fewer than 400); weakest and strongest
  region; five hardest places asked 3+ times; places always right (3+
  asks); top three mix-up pairs; busiest 3 hours; Recall by mode (modes
  with 30+ asks). Names in the text pick that place or pair on the map.
- The builder recommended C with D's sentences heading the column; A as
  the cautious option.
- **A "Layout sketches" link** sits beside the stats page's title
  (stats.html, `#sketch-link`) so Tyler can open them from play.bat's
  server; remove it once the pick is built.
- `src/stats-page.js` gained opt-in hooks for the sketch only
  (`geoStats.onChange`, `pick`, `pickPair`, `setScope`, `renderCharts`,
  `filterArgs`, `views`, and `selected` / `pair` / `mixPairs` / `today`
  getters); the page itself doesn't use them.
- Not settled whatever the pick: one name per speed, whether the calendar
  should follow the time filter, the duplicated streak line.
- Checked by screenshot at 1024 px (A, B, C dark and light, D) and by
  script (picks, tab and overlay switches, charts redrawn at full width
  when shown). 117 browser tests pass. **The test page plays a round
  through the server it's served from**, so running it on a stats config
  adds lines to that log copy: refresh the copy afterwards.

## Stats layout C, round 2 (Tyler, 2026-11-20)

Tyler likes C best (the map beside numbers that back it up). His notes and
what changed on `sketch/stats-layout.html?layout=c`:
- **The column follows the map view.** Recall: rolling Recall line,
  Regions, Worst places. Speed: rolling median time line, Regions by
  median time, Slowest places. Mix-ups: groups to work on, then Regions
  (or Countries) by mix-ups. Times asked: Regions by asks (asks per
  country on hover), Most asked. Lists are titled by what they are
  ("Regions", not "Regions, weakest first"); regions stay in their usual
  order.
- **In a region, just countries** (no subregions): the region's countries,
  all of them, worst first by the view (most asked first for Times
  asked), which also stands in for the standouts.
- **Standouts show only the worst** (8 places on World).
- **Mix-ups are totals, either way round**, joined into groups so a 3- or
  4-way mix-up shows as one row (Serbia · Slovakia · Slovenia, 11×): any
  two places that are a pair (3+ times) join the same group. The group's
  pairs are in the row's hover text; a click lights every place in it and
  the lines between them (stats-page.js `pickGroup`). Builder's note:
  groups chain, so on the log as of today the Eastern Caribbean group has
  seven places, São Tomé among them (one pair linked it).
- **Always-visible region switch** at the top of the column (World and the
  six regions); a place card has "‹ Back to <region>".
- **A separate Time screen** (Map | Time in the bar; if Tyler doesn't like
  it, it can become a scroll below the map). Same shape: column + big
  picture. The picture is a calendar of the last year coloured by the view
  (Recall and speed in the Recall colours, asks and mix-ups in the amount
  blue; grey = played but nothing to show), with a chart under it: Rolling
  Recall, rolling median time, mix-ups per day, or asks per day. A click
  on a day filters everything to that day (stats-page.js `setDay`). The
  column: days played, streak, time, rounds; worst days by the view
  (days with 20+ asks for Recall and speed; busiest for Times asked); time
  of day in 3-hour blocks; by mode. Nothing special for little data
  (Tyler; the calendar's look is his call after seeing it).
- **Tables** (a button in the bar) holds only the raw lists: places,
  regions, rounds, the mix-up grid, results by mode in full, hour of day,
  first-try times. The summary tiles and the old small calendar aren't
  part of this layout.
- Checked by script and screenshot at 1024 px, dark and light: every
  view on World and Europe, groups, the place card and back, Time in all
  four views, a day picked from the calendar, Tables and a pick from it.
  117 browser tests pass.

## Stats layout C, round 3 (Tyler, 2026-11-20)

- **The A–D switch is gone from C** (Tyler picked C); A, B and D are still
  reachable with `?layout=a|b|d`.
- **The calendar stays at the past year.**
- **Time column: no best or worst days** (a bad day doesn't tell you what
  to practise). In their place, current numbers and progress: Lately
  (today, the last 7 days, the 7 before, by the view, with the change in
  words; ignores the time filter like the calendar), then By week (newest
  first). Time of day and By mode stay.
- **The map column's line is labelled:** its scale on the left, the first
  and last day along the bottom, a tick at each day's first ask, a dot at
  the latest value, and the change in the caption ("88% (up 25 points
  since Nov 12)"; speed: "0.4 s faster").
- **A mix-up group zooms the map** to its places (padded box around their
  anchors, animated); clicking it again clears it and zooms back out.
- **Smarter groups (builder's call, for accuracy):** a group is a set of
  places every two of which have been clicked for each other at least
  once, where each place has a pattern pair (3+ times) inside the group.
  A place can be in more than one group. Found as maximal cliques of the
  "ever mixed up" graph, trimmed to places with a pattern pair inside;
  sets inside bigger ones are dropped. The total counts every mix-up
  between the group's places. On the log as of today: the old 7-place
  Caribbean chain becomes Antigua and Barbuda · Saint Kitts and Nevis ·
  Dominica · Saint Lucia · Trinidad and Tobago (25×), Saint Kitts and
  Nevis · Antigua and Barbuda · Trinidad and Tobago · São Tomé (14×) and
  Dominica · Jamaica (5×); Oceania splits into two overlapping groups.
  Rejected: groups where every pair is 3+ (only Serbia · Slovakia ·
  Slovenia survived as a 3-way).
- 117 browser tests pass; checked by script and screenshot at 1024 px.

## Stats layout C, round 4: controls (Tyler, 2026-11-20)

The builder's split, which Tyler's pick follows: **navigation** changes
what you're looking at (region, Map or Time, the view) and is switched
often; **filters** narrow which asks count (time range, modes, first ask
of the day), apply everywhere and rarely change. Tyler picked option 2 of
three:
- **No bottom bar.** A tab row over the map or calendar holds the views as
  tabs (Recall, Speed, Mix-ups, Times asked; the current one underlined in
  blue), then Map | Time, Tables and Stats on the right.
- **The column header:** the region switch, then one filter line ("All
  time · all modes · every ask ▾"). A part that narrows what's counted
  shows in blue ("Last month", "Normal and Hard only", "first ask of the
  day", "Only Nov 13"). Clicking the line opens the three filters below
  it, in place; clicking again closes them.
- **By value / By rank** moved onto the map, just above its colour key
  (it only changes the map's colours); hidden on Time.
- 117 browser tests pass; checked by script and screenshot at 1024 px,
  light (map, filters open, a filter changed) and dark (Time, Speed).


## Stats layout C, round 5 (Tyler, 2026-11-20)

- **The column says the same on Map and Time.** The Time column (Lately,
  By week, Time of day, the summary line) is gone: none of it was worth
  keeping except **By mode**, which now sits at the bottom of the column
  under every view. A place picked shows its detail on either screen.
- **The view tabs (Recall, Speed, Mix-ups, Times asked) are the top of the
  column.** Over the picture: Map | Time on the left, Tables and Stats on
  the right.
- **Region and filters are icon buttons** (a globe and a funnel) beside
  the region's name. Each opens a small panel under the name, one at a
  time; picking a region closes it. The funnel turns blue when a filter
  narrows the count, and the narrowed parts are named in blue under the
  name ("Last month · Normal and Hard only"; with a day picked, "Only Nov 13
  · show every day"). The tooltips name the current region and filters.
  (Builder's call: the blue line, so a filtered count is never hidden.)
- **The Time screen is centred top to bottom.**
- 117 browser tests pass; checked by script and screenshot at 1360 px,
  light (Time, filters open) and dark (Map, Mix-ups, region panel).

## Stats layout C, round 6 (Tyler, 2026-11-20)

- **The view tabs are ordinary buttons** (joined, like Map | Time), and
  their bar stays put at the top of the column while it scrolls. The line
  between the column and the map stays.
- **The region's name opens the region panel**, like the globe. A click
  anywhere outside the open panel (and its title row) closes it.
- **Over time** captions say only the latest value ("Recall over your last
  200 asks: 84%"), no change since the first day.
- **No note at the bottom of the column** (the map view's explanation that
  sat under By mode).
- **Row hover** (mix-up groups and every other list in the column): a
  light grey fill with the text in ink; no light underline. Before, the
  game's button hover turned the text paper-coloured and the bottom rule ink.
- **Shorter notes on Time:** "The past year. Click a day to see only that
  day." under the calendar; "Over your last 200 asks. Click a line to follow
  it." under Rolling Recall; "Over your last N right answers. Lower is
  faster." (Speed); "Questions with a wrong click on a place it's often
  mixed up with." (Mix-ups).
- 117 browser tests pass; checked by script and screenshot, dark.

## Stats layout C, round 7 (Tyler, 2026-11-20)

- **Asks per day (Time screen):** the colour key and the Asks | Minutes
  switch sit under the chart (key left, switch right).
- **Outcome key words** (stats page and sketch): "First try", "2nd or 3rd
  try", "Missed". The groups are unchanged: mixed-up first tries still
  count with 2nd/3rd tries, "I don't know" and guesses with missed.
- **View tabs centred** in their bar.
- **Mix-ups per day caption** (Tyler's pick of the builder's wording, with
  the definition spelled out): "Questions where a wrong click went to a
  place that has been clicked for the asked place, or the other way round,
  3 or more times."
- **Over time captions:** "Rolling Recall over 200 asks: 88%" and
  "Rolling median over 200 correct answers: 2.8 s".
- 117 browser tests pass; checked by script and screenshot, light.

## Stats layout C is the stats page (Tyler, 2026-11-21)

- **Outlines drawn whole.** Neighbouring countries share an edge, and a
  shape drawn later covers its half of an earlier shape's stroke, so a
  hovered or picked country's outline showed only in part (Brazil, Turkey,
  DR Congo). `map.js` now draws the place under the mouse, and every place
  with an outline mark (`MAP_SETTINGS.outlineClasses`: the game's tints,
  wrong, reveal; the stats page's partner, selected, in that order, the
  last on top), after its neighbours. Colour-only marks don't move a place.
  Applies to the game and the island panels too. A test checks it.
- **Layout C is the real stats page** (`stats.html`): `src/stats-layout.js`
  and `src/stats-layout.css` are sketch C after round 7, with A, B and D
  removed; the Menu button goes back to the menu. The "Layout sketches"
  link is gone. The sketch (`sketch/stats-layout.*`) is frozen.
- 118 browser tests pass; checked on a copy of the log by script and
  screenshot (dark, South America, Brazil picked; Time screen).

## Typing mode (Tyler, 2026-11-21)

A second question type, `name`: the map shows a country and you type its
name in a box in the bar. Picked on the menu with a new "Question: Click |
Type" row above Mode (remembered, `geo-trainer.question`). The log writes
`qtype: "name"`, so click and typing answers stay apart; the stats page
stays click-only for now (Tyler: later), and `tools/check_stats.py` counts
`locate` only, like the page.

Tyler's answers:
- **Modes mirror the click modes.** Easy: 3 tries, answered countries stay
  coloured (and naming one again does nothing). Normal: 2 tries, only the
  latest coloured. Hard: Normal on plain land with a pin instead of the
  country.
- **Typos:** Easy forgives an answer one letter off (missing, extra, wrong
  or two swapped), logged `typo: true`. Normal and Hard don't. Never when
  the text is exactly another place's name ("Iran" for Iraq is a wrong
  answer and a mix-up), and not when another country's name is just as
  close ("Ira"). Territories don't count as rivals ("Nige" is Niger, though
  Niue is as close).
- **Everything but the answer uses a try** in Normal and Hard, ambiguous
  names too ("Congo", "Korea": "Which one?").
- **Short forms don't count** ("Bosnia", "Trinidad", "Holland"); full
  alternate names do (`ALIASES`). Capitals, accents, punctuation, spaces,
  "&", "St" and a leading "The" don't matter.
- **After a miss or "I don't know"** the name shows and you type it to go
  on (not logged).
- **Keys:** Alt + the same letters (Alt+Z, Alt+D, Alt+P, Alt+I), Esc for
  the menu, Enter answers. Tab goes round the box and the bar's buttons;
  Undo, I don't know and Resume put the focus back in the box; a letter
  typed elsewhere goes into the box. Undo puts the taken-back text back in
  the box.
- **The box sits in the bottom bar.** No mouse box or hover highlight in
  typing rounds (they'd give the answer away); map clicks do nothing.
- **World rounds zoom in on every question**, all three modes.
- **Hard's pins** (after two rounds of proposals; no neighbour forgiveness,
  Tyler dropped it): a random spot at least **75 km** from every other
  place on the map (country or territory, across water too), so the pin
  is never ambiguous; a country with no such spot gets one fixed pin, its
  spot farthest from every other place (35 countries: the city states and
  microstates, Luxembourg, Singapore, Gambia, Israel, Belgium,
  Switzerland, Rwanda, …). City states therefore always show the same spot,
  and a big neighbour's pins stay 75 km from them (Italy's never near the
  Vatican). Small island countries (dots in their region) put the pin on
  the island with the capital; other island-only countries anywhere on any
  island, bigger islands more often; countries with a land border on their
  biggest piece.

Built:
- `tools/build_pins.py` (numpy) writes `data/sets/world/pins.json` from the
  built shapes and Natural Earth's populated places (capitals): per
  country up to 40 random spots (`[lon, lat, km to the nearest other
  place]`) or one fixed spot. Distances are on the globe, from points
  every 4 km along every other place's edge. Random spots keep 12 km in
  from the coast where they can. Seeded, so rebuilding gives the same file.
  Rerun it after `build_data.py`.
- `src/names.js`: reading what was typed (`createNames(places).match`).
- `game.js`: `MODES.*.forgiveTypo`; `click` takes `typed`, `typo`, `pin`;
  a typed answer naming no place is `clicked: null` with `typed` set.
- **Log (still v2):** typing answer lines add `typed` (the text), `typo:
  true` when forgiven, and in Hard `pin: [lon, lat]` (also on "I don't
  know"). **Reader rule: "I don't know" is `clicked: null` with no
  `typed`;** a line with `typed` and `clicked: null` is a wrong answer
  (history.js does this).
- `map.js`: `setPin`, `zoomAt`, `kmPerPx`, the `asked` mark (an outline
  class). `panels.js`: `setPin`; a pin on an island a panel shows is drawn
  there (moved with the island's enlargement), not on the main map.
- 154 browser tests and 9 server tests pass. Checked by screenshot at
  1360 x 800: Europe Normal (dark), Africa Hard (dark), World Easy and
  World Hard (light, zoomed to Luxembourg's pin), Oceania Hard (pin in the
  panel). Alt+D checked with a real key press in the app's preview browser,
  not in Tyler's own browser.

### Typing mode, round 2 (Tyler, 2026-11-21)

- **Hard colours nothing during the round**: an answered country stayed
  green, which showed its shape on the plain map. The end screen still
  colours them all. (The revealed answer and a wrong answer's flash still
  show their shapes, as in click Hard.)
- **Pins stay in the region's frame**: Russia's pins could be in Siberia on
  the Europe map. Pins are now picked after the map is drawn, from the
  spots at least 24 px inside the frame (`pickPins`, `PIN_EDGE_PX`); none
  inside → the spot nearest the middle.
- **The mouse doesn't touch places in typing rounds**: hovering still
  raised a place over its neighbours (map.js), which drew its outline.
  Places, dots and panel islands take no pointer events in typing rounds
  (app.css); zoom and drag still work.
- **Pin gap 50 km** (was 75; back to 75 on 2026-11-27, "Pin gap back to 75 km"): 16 countries now have a fixed pin (city
  states and microstates, Luxembourg, Singapore, Palestine, Gambia,
  Brunei, Bahrain, Saint Kitts and Nevis, Israel, Kosovo, Slovenia,
  Montenegro). 60 spots kept per country (was 40).
- **World zoom: two depths** (Tyler: consistent; Micronesia didn't zoom,
  Monaco and Liechtenstein zoomed far too much). 3x for most; 8x for a
  place drawn as a dot even at 3x, or in Hard a pin less than 8 px from
  another place at 3x. Centred on the label point, or the pin. The asked
  dot is drawn bigger (6 px), so Micronesia can be found at 8x.
- **After a miss, the answer is the heading** (Tyler's pick of three):
  "Name this country" turns into the country's name in blue; under it, in
  ink, "You typed Poland. Type Germany to go on." ("Type Germany to go
  on." after "I don't know"). The region line ("is in Western Europe") is
  for click rounds only.
- **Bottom bar: sketched, waiting on Tyler.** `sketch/bar.html` draws the
  round screen still (real map, the game's own styles; nothing plays) with
  four bars: Today; A Quiet (no lat/long, no first-try counter, tries as
  squares); B Box in the middle (wider box, one "Alt+" and short key
  words); C Box and keys only (mode, tries and time under the progress
  number). Switches for Click / Type, mode and moment (typing, after a
  wrong answer, after a miss), so the same bar can be seen in both kinds
  of round. Whether the pick applies to click rounds too is open (Tyler:
  compare first).

### Bottom bar B, in the game (Tyler, 2026-11-21)

Tyler picked B from `sketch/bar.html` (now frozen), with changes, for
click and typing rounds alike:
- **Left:** the mode tag ("Click · Normal" / "Type · Normal"), the tries
  as squares (filled as they're used; all filled after a miss), the
  first-try percentage as a bare number ("82%"; "–" before the first
  answer; the tooltip gives "9 of 11"), the time.
- **Middle:** the answer box in typing rounds (26em, shrinks).
- **Right:** the keys in today's style, "[Alt+P] Pause" (not B's compact
  keys). Below 900 px wide a typing round's keys drop their words
  (`[Alt+Z] [Alt+D] [Alt+P] [Esc]`; tooltips keep them) so the box fits.
- **Gone:** the lat/long under the mouse, "try 1 of 2", "first try: 9/11".
- **Hard asks "Name this country"** too (no "at the pin").
Checked by script and screenshot at 1360 and 760 px; 156 tests pass.

### Typing mode, round 3 (Tyler, 2026-11-21)

- **Modes reshuffled** (typing only; click modes unchanged), in
  `QUESTION_MODES` in game.js, read through `modeRules(qtype, mode)`:
  - **Easy** = the old typing Normal: 2 tries, borders, only the latest
    answer coloured, the spelling must be right.
  - **Normal** = the same on plain land: no borders, only the asked
    country outlined (filled blue, as before), nothing stays coloured.
  - **Hard** = the pin, as before.
  - **Easy forgives one letter** (Tyler, asked after the reshuffle took
    it away); Normal and Hard don't.
- **Log:** answer lines carry `tries` (how many tries the round gave), so
  a reader doesn't have to know which rules a mode had on a given day.
  Reader rule: `tries`, else the click modes' numbers (true of every line
  before it, typing included).
- **A green ring for right answers on plain land** (Tyler picked it from:
  green ring, a trail of dots, the country flashing green, a name tag): a
  ring grows out of the pin (Hard) or the country's label point (Normal)
  and fades in 0.7 s (`map.ripple`, `panels.ripple`, `.ripple` in app.css).
  It shows no shape. Easy keeps its colours and has no ring.
- **The big progress number is in Silkscreen** (VT323's 5 looked odd),
  64 / 28 px; the top-left text keeps 220 px clear of it.
- The keys never shrink now; the box gives way (it overflowed by 34 px at
  1024 px wide).

### Small changes (Tyler, 2026-11-21)

- **No tries in the bar.** The try squares are gone (Tyler doesn't need
  them); the bar is mode tag, first-try %, time | box | keys.
- **Oceania's south-east panel is shorter**: its box is 24.4°S to 6°S
  (was 26.35°S to 1.55°S; 23.4°S to 7.6°S first, then Tyler: a little
  taller), about a quarter less height for the panel and its dashed area.
  Every country in it still shows (Tonga reaches 21.5°S, Tuvalu 8.5°S);
  Kiribati's Phoenix Islands drop out (Kiribati is asked on Tarawa, in the
  panel above the strip).
- The ring tests count new rings, as a hidden test tab slows the timers
  that take rings away. 159 tests pass.

## Capitals (Tyler, 2026-11-21)

A second layer, `capital`, with the same click and typing rounds as
countries. Picked on the menu with a new "Quiz: Countries | Capitals" row
above Question (remembered, `geo-trainer.layer`). This is PLAN.md's Stage
4, built before the Stage 3 tracker on Tyler's word.

Tyler's answers:
- **Answers aren't saved yet.** Tyler is trying out the look; capitals
  lines are dropped before the store (`PAUSED_LAYERS` in main.js; the
  menu says so, and the bar's tag ends "not saved"). He says when to start
  saving: then empty `PAUSED_LAYERS`.
- **No gate.** PLAN.md's unlock rule (a layer opens once the one beneath
  it is solid) is dropped: the game advises, never gates.
- **Click mode clicks the capital's dot**, not the country. Countries have
  no dots in capitals rounds (nothing but capitals is ever clicked).
- **Capitals named like their country stay** (Djibouti, Singapore,
  Luxembourg, Monaco, San Marino, Vatican City…). **A capital with "City"
  in its name must be typed with it** ("Kuwait" is the country, not Kuwait
  City).
- **A close-up panel for Rome and the Vatican** ("try it"; may not stay).
  The builder added the same for Kinshasa and Brazzaville (9 km apart) and
  Jerusalem and Ramallah (13 km): each under 1.5 px apart on its region's
  map. Asia gets Jerusalem, Africa Kinshasa, Europe Rome, World all three
  (stacked on the left). Other pairs are at least 2 px apart on World and
  5.7 px on the region maps; World can zoom.
- **A Hard click on nothing is a wrong answer**, logged `clicked: null`
  with `at: [lon, lat]` (where the click was). Reader rule (history.js):
  "I don't know" is `clicked: null` with neither `typed` nor `at`.
- No list of famous non-capitals ("Sydney") for now.

How it's built (the builder's calls, for Tyler to change):
- **One question per country.** The log's `target` is still the country id
  (`KEN`), with `layer: "capital"`; history, first_today and the stats
  already split by layer, and the stats page and check_stats.py count
  `location` only. A country with more than one capital is still one
  question: the dot and pin show one capital, and the others are typed
  answers that count (`also`). This keeps one row per country per layer in
  the data, which the stats map and the tracker want. Another way, one
  question per capital, would need capital ids of their own.
- **Data:** `data/sets/world/layers/capital.json`, made by
  `tools/build_capitals.py` from Natural Earth's populated places plus a
  hand list (`FIXES`, `ALIASES`) of renamed or missing capitals and
  spellings. Layer files live in the set's folder (not PLAN.md's top-level
  `data/layers/`), as their ids are the set's.
- **Modes** (`LAYER_MODES` in game.js):
  - Click Easy: 3 tries, borders, every capital in the region a dot,
    answered dots locked and coloured. Normal: 2 tries, dots, only the
    latest coloured. Hard: plain land, no dots; a click within 12 px of a
    capital counts as it (the asked one wins), else it's a wrong answer.
  - Type Easy: 2 tries, borders, the country filled blue with a pin on its
    capital, one letter forgiven. Normal: plain land, the country outlined,
    the pin. Hard: plain land, only the pin.
- A replay round still shows every capital in the region as a dot.

Waiting on Tyler (placeholders):
- **Which capital counts** where there are several. Rule used: the
  official capital is shown; where the government sits elsewhere, or the
  constitution names more, those count when typed. Shown / also counts:
  Benin Porto-Novo / Cotonou; Bolivia Sucre / La Paz; Côte d'Ivoire
  Yamoussoukro / Abidjan; Eswatini Mbabane / Lobamba; Malaysia Kuala
  Lumpur / Putrajaya; Netherlands Amsterdam / The Hague; South Africa
  Pretoria / Cape Town, Bloemfontein; Sri Lanka Sri Jayawardenepura Kotte /
  Colombo; Burundi Gitega / Bujumbura. Old capitals don't count (Dar es
  Salaam, Cetinje). Israel: Jerusalem only. Palestine: Ramallah shown, East
  Jerusalem counts. Nauru: Yaren (no official capital). Palau: Ngerulmud.
  Kazakhstan: Astana (Nur-Sultan counts).
- **Other spellings that count:** Berne, Nur-Sultan, South Tarawa, Ulan
  Bator, Kiev, Washington (for Washington, D.C.), Prishtina.
- **Wording:** "Quiz", "Countries" / "Capitals", "Capitals rounds aren't
  saved yet.", the tag "Capitals · Click · Normal · not saved", "Click on
  Nairobi", "Name this capital", "No capital there.", "That's Kampala,
  Uganda.", "Nairobi is in Kenya.", "That's the capital of Uganda.",
  "That's the country: name its capital.", "That's a country, not a
  capital.", "Not a capital.", the end list's "Nairobi (Kenya)", the mode
  notes.
- **Look:** a capital is an ink dot ringed in the paper colour (3.5 px, 5
  px on hover); answer colours go on the dot, and the country stays plain
  during a click round (both are coloured on the end screen); a click on
  nothing gets a red ring. The pin on a filled country (typing Easy) is
  hard to see. The close-up panels' size and corners.
- **Hard's reach:** 12 px on screen (so more km on bigger maps, like
  countries' 8 px buffer), not a distance on the ground.
- The drawn Vatican sits about 1.5 km west of the real one (Natural Earth
  1:50m), so its dot is put on the drawn shape.

Checked: 173 browser tests pass (14 new for capitals: data, names, modes,
the log rule, every capital clickable on the main map or in a panel in
every region, panels, Hard, typing, nothing saved); 9 server tests pass.
Seen by screenshot at 800 x 600 (Europe, World, Asia, typing Easy).

## Small changes from play (Tyler, 2026-11-22)

Tyler's list after playing typing rounds:
- **The asked country shows in the panel as well as on the map** (typing
  Easy, Normal). It was marked there, but a speck like Tuvalu can't be seen
  even enlarged, while the main map gives it a dot. A panel now draws the
  same blue dot on the asked place when it's smaller than a dot's size
  there (`drawAskedDot` in panels.js). Not when a pin is on it (capitals).
- **Hard's pin shows on the main map too**, not only in the panel.
- **Region typing rounds can zoom** (scroll, drag), and go back to the
  whole region when the question changes (a wrong answer keeps your zoom).
  Click rounds in regions still don't zoom.
- **Typing Hard outlines the latest answer** in its colour once it's
  answered (Tyler: "potentially"; a builder's try): only the outline, the
  land stays plain, until the next answer. The end screen colours them all
  as before.
- **No green ring in typing Normal** (Tyler, for World; dropped in every
  region, as the ring is the same everywhere). Hard keeps its ring at the
  pin.
- **World typing zoom, per country** (Tyler: Micronesia, Nauru, Seychelles,
  Kiribati, Marshall Islands far too close; Maldives, Palau, Mauritius,
  Tuvalu, Tonga a little; Brunei and the Caribbean good; Russia framed
  oddly; the country should take a more even share of the screen, with an
  even amount around it). `TYPING_ZOOM` in main.js:
  - the country's main piece spans a quarter of the window (its longer
    side against the window's width or height), between 1.5x and 8x;
  - but no closer than keeps its two nearest sizeable places (√area at
    least 100 km, about Jamaica; territories count, Greenland and New
    Caledonia too) on average 36% of the way from the middle to the nearer
    edge. That's what zooms the open Pacific out.
  - centred on the main piece (on the label point for a country still
    drawn as a dot).
  At 1024 × 768: Brunei, Grenada, Barbados 8; Saint Lucia 7.8; Maldives 7.2;
  Saint Kitts 6.5; Palau 5.5; Tonga 5.2; Tuvalu 4.6; Seychelles 3.6;
  Mauritius 3.5; Nauru 3.4; Micronesia 2.8; Marshall Islands 2.0; Kiribati
  1.5; Russia, Canada, Chile 1.5 (Russia whole); France 6.6; Germany,
  Switzerland 8; Japan 5.5. The numbers are first guesses to tune.
  **Hard keeps 3x / 8x** (a zoom by the country's size would give it away),
  centred on the pin, with the same open-ocean limit.
- **Keys:** Esc pauses and resumes; M is the menu (Alt+M in typing rounds).
  P is gone.
- **The line through Somalia** was the old border with Somaliland: it was
  folded in as a second shape, not merged. `build_data.py` now merges
  folded-in places (`dissolve`: shared borders dropped), which also took
  the line out of Cyprus (Northern Cyprus). Åland is islands, unchanged.
  Only Somalia's and Cyprus's own pins changed on rebuilding pins.json.

176 browser tests pass. Checked by screenshot at 800 x 600 and 1024 x 768
(Nauru, Russia, Africa Hard with Somalia, Oceania Normal with Tuvalu).

## Capitals as a ladder (Tyler, 2026-11-22)

Worked out in conversation after playing the first version. Copying the
countries' modes didn't fit: for countries, harder modes take away context
(shapes, neighbours). For capitals the first and main skill is linking the
capital's name to its country, both ways; where it sits in the country is
secondary and harder, and builds on the link. Countries are assumed known.
The map stays in play so a feel for where capitals are builds early, and
everything stays a quiz.

So capitals' Easy / Normal / Hard are rungs, and the menu's Click | Type row
is hidden for Capitals (the mode picks the question type, `CAPITAL_QTYPE`
in main.js; `LAYER_MODES` in game.js):
- **Easy (rung 1):** a capital is named; click its country. Every capital
  in the region is marked as a dot while you choose (dots only to look at;
  the countries' own dots give way to them, their click areas stay).
  Countries' Easy rules otherwise (3 tries, answered locked).
- **Normal (rung 2):** the country is shown (filled) with every capital
  marked the same way; type its capital. 2 tries, one letter forgiven.
- **Hard (rung 3):** the country is shown with borders but not named, no
  capitals; type its capital, then click where it is (the place step).
  Placed within `placePx` (12 px on screen) keeps the name's result;
  farther (or "I don't know") makes the question a miss, the capital is
  shown, and clicking it goes on. A wrong name still goes on to placing.
  No borderless rung (Tyler: unnecessary).

Also decided: a city counts as a capital only if it's commonly called one,
not for hosting the government or being the biggest city. Dropped from
"also counts": The Hague, Putrajaya, Cotonou, Abidjan, Bujumbura. Still
counting: La Paz, Lobamba, Cape Town and Bloemfontein, Colombo, East
Jerusalem.

Built:
- `game.js`: the place step (`round.step`, `answerResult`; one try; the
  event has `step: 'place'`; undo goes back through it).
- `main.js`: `syncPlacing` draws only the capital being placed (hidden
  until answered) and judges a click by `map.resolvePoint`; panels the
  same (`clickRule().points: 'hidden'`). The box waits during placing.
- **Log (paused anyway):** a placing click is a line of type `place`,
  which readers skip as an unknown type. Before capitals are saved, decide
  how history.js reads the two steps of one question.
- Dot clicking from the first version is gone (points are only looked at);
  `map.resolvePoint` stays for placing.

Waiting on Tyler:
- **Undecided: how near counts when placing.** Pixels on screen for now
  (12 px, `placePx`), so more km on bigger maps; a distance on the ground
  is the other way.
- Wording: "Nairobi: click its country", "Name this capital", "Where is
  Nairobi? Click it.", "Too far. Nairobi is here: click it to go on.",
  "That's Uganda, capital Kampala.", the tag "Capitals · Hard · not saved",
  the three mode notes.
- Whether rung 2 should mark every capital (as now) or only the asked one;
  typo forgiveness in rungs 2 and 3 (on in both now).
- ~~The revealed capital is a pulsing blue dot on a blue country~~:
  settled by the diamond below.

175 browser tests pass. Seen by screenshot at 800 x 600 (Africa Easy and
Hard, Europe Normal).

### Capital markers: diamonds (Tyler, 2026-11-22)

A capital is a **diamond**, set apart from the countries' click dots by
shape and colour, in the map's own greys so it feels part of the same map:
the quiet ink (`--ink-mid`) edged in the paper colour (`--map-capital*` in
tokens.css; `map.diamond`, 4.5 px to each corner). **The asked country's
capital grows 1.5x and takes the asked country's outline colour**
(`--answer-reveal-line`: dark ink in light, near-white in dark), as the
country turns blue with an outline. A capital shown after a miss looks the
same and pulses. Checked by screenshot in both themes (Europe, Normal).

### Capital markers, sketched (Tyler, 2026-11-22; picked, see "Final" below)

Tyler: the grey diamonds are still too prominent; try a shape in the sea's
colour, or in the land's colour with an edge like a country's border. In
Easy, hovering a country should make its capital react as the country
does. `sketch/capitals.html` shows the capitals modes still (Easy with
hover, Normal, Hard after a miss, end screen) on the real map, with
switches for the marker (Sea; Sea with a border edge; Land with a border
edge; today's), size, how it reacts (like its country: a hover step toward
the ink and the answer's colour; or only when asked), region, theme,
outlines and lat/long lines. The asked capital grows and takes the asked
country's outline colour in every variant. The game is unchanged until
Tyler picks.

**Round 2 (Tyler):** land with a border edge, medium size, is the look.
Back to circles: the sketch's Shape switch has a plain circle, a circle
with a dot in the middle (`pointShape: 'ringed'`, a `.pip` in the border
colour) and the diamond to compare (`map.setPointShape`, opt-in; the game
still draws diamonds). Easy hover: the hovered country's capital gets
bigger, a thicker edge, or both, with its colour staying or stepping like
the country's (Tyler unsure about colour). Asked country: today's blue
fill, or diagonal blue stripes over the land "as if half filled in" with
the outline, its capital wholly blue. Answered capitals still take the
answer colour. Waiting on Tyler's picks; then they go into the game.

**Round 3 (Tyler, 2026-11-22), in the sketch only:** circle; smaller at
rest (2.8 px across), growing to 4.2 px (a little over round 2's medium)
when its country is hovered in Easy or asked; colour stays on hover. A
third asked look, the new default: the stripes with the country's
ordinary border (no outline), the outline on its capital only (blue).
(These were first put into the game by mistake and reverted: Tyler wasn't
ready to finalize.) Still waiting on Tyler.

**Round 4 (Tyler, 2026-11-22), sketch only:** stripes more grey than blue
(a third blue); after a miss the blue stripes pulse with the capital (new
mode "Normal, after a miss" to see it); in Easy the hover colour steps like
the country's (now the default); an answered capital keeps the land's
colour with its border edge, since a green or red one vanished into its
country with outlines on. Still waiting on Tyler.

**Round 5 (Tyler, 2026-11-22), sketch only:** a new asked look, now the
default: the asked country exactly as a hovered country in Easy (the
land's hover colour, its ordinary border), its capital bigger and the only
blue thing, with a white outline (`--on-look-here`). After a miss only the
capital pulses. Still waiting on Tyler.

**Final (Tyler, 2026-11-22): now in the game.** A plain circle in the
land's colour, edged like a border (`pointShape: 'circle'`, 2.8 px across
at rest). In Easy, hovering a country grows its capital 1.5x (to 4.2 px)
and steps its colour as the country's does (main.js `hoverCapital`, main
map and panels; `--map-capital-hover`). The asked country looks just like
a hovered one (the land's hover colour, its ordinary border, no outline);
its capital grows and is the only blue, with a white outline
(`--map-capital-asked*`). A capital shown after a miss looks the same and
pulses. Answered capitals keep the land's colour, so they show on green
or red countries. No stripes. The sketch is frozen.

## US states (Tyler, 2026-11-22)

Tyler: add US states, working much like countries. His answers to the
builder's questions: **Alaska and Hawaii in inset panels**; **no regions**
(one round of all of them); **state capitals later**; **D.C. is asked**.

Built:
- A second map set, `us` (`data/sets/us/`, from `tools/build_us.py`;
  pins from `python tools/build_pins.py us`). 51 asked places with ISO
  3166-2 ids (`US-CA`, `US-DC`); the countries around them (Canada,
  Mexico, the Caribbean, Russia for the Alaska inset) are drawn, never
  asked. States come from Natural Earth's 1:50m admin-1 file with the Great
  Lakes cut out (the neighbours from the matching countries file, so the
  lakes are water there too). One scope, `all`, "All states".
- **Menu: a Map row, World | US states** (`SETS` in sets.js). Picking one
  waits for unsaved clicks, then reloads the page with `?set=`; the pick is
  remembered (`geo-trainer.set`) and the stats page follows it. Logged
  lines say `set: "us"`, so the stats keep the two apart already.
- **Insets** (layout.js, `LAYOUT.us`; panels.js, `inset`): Alaska (as far
  west as Adak) and Hawaii sit bottom-left over Mexico and the Pacific,
  Hawaii beside Alaska. They are the only place those two are drawn (the
  main map leaves them out, `mainShapes`), always shown, untouched by
  [I], with no dashed area. Clicks, marks, the typing pin and the end
  screen's colours all work in them as in the island panels.
- Wording follows the set's noun (`noun` in places.json): "Name this
  state", "answered states …", "State outlines", "Not a state name.", and
  on the stats page "States", "By state", "Asks per state".
- Stats page: Census regions name the Rolling Recall lines and the region
  table (`regions` in places.json). The map key and rank switch move
  bottom-right when a set has insets, out of their corner.

Waiting on Tyler (placeholders):
- **Names:** "US states" (the set), "All states" (the round), "Washington,
  D.C." (typing also takes "District of Columbia", "Washington DC", "DC";
  no postal codes for the states). "Name this state" is asked for D.C. too.
- **Reveal line:** shortened (Tyler, 2026-11-25) to "Texas is in the
  South."; it was "Texas is in the South (West South Central)." (Census
  region and division).
- **Insets:** size and place; the far-west Aleutians (Attu to Kiska) are
  left out to make Alaska bigger.
- **The view:** the 48 states fill the window; the question at the top
  left sits over Washington and Oregon, as region rounds' questions do.
  Washington, D.C. is a dot; Rhode Island and Delaware are small shapes
  (all at least 10 px at 1024 x 700). No zoom in click rounds (as in
  regions); typing rounds can be zoomed by hand.
- **Typing Hard:** D.C., Rhode Island and Delaware have one fixed pin each
  (no spot 50 km from every other state; 7 states at 75 km since 2026-11-27).
- The menu's line "US states · pick a region" with one region.

188 browser tests pass (12 new). Checked by screenshot at 1360 x 800 (round,
end screen, stats page) and by script (clicks in both insets through real
hit testing, typing Hard with pins in the insets, the Map row switch).

### US state capitals (Tyler, 2026-11-22)

Tyler: "now do state capitals". The capitals layer for the US set,
`data/sets/us/layers/capital.json`, written by `tools/build_us.py` from
Natural Earth's 1:10m populated places (1:50m has only 32 of them). The
game's capitals ladder works on it unchanged: Easy names a capital and
you click its state (every capital marked), Normal shows a state and you
type its capital, Hard types it and then places it. Juneau and Honolulu
are clicked and placed in the insets.

- **D.C. has no capital**, so capitals rounds ask the 50 states; the menu
  count follows the quiz (51 for States, 50 for Capitals).
- Menu: the Quiz row now shows on the US map as "States | Capitals".
  Wording follows the set: "Austin: click its state", "A state is shown…",
  "That's the state: name its capital."
- **Not saved**, like world capitals (`PAUSED_LAYERS`), until Tyler says.

Waiting on Tyler (placeholders):
- "Saint Paul" (Natural Earth says "St. Paul"; typing either counts).
- Juneau and Annapolis sit just off the drawn 1:50m coast (under 5 km);
  their dots are left where they really are.
- No close-up panels (none of the state capitals are near each other).

193 browser tests pass (5 new). Checked by screenshot (Normal) and by
script (Easy and Hard through the insets).

## Flags (Tyler, 2026-11-22)

Worked out in conversation after looking at how flag games online work
(Seterra, JetPunk, Sporcle, Flagle, Worldle's bonus round, Anki's Ultimate
Geography deck). Tyler tried a few shapes first: one typing mode with the map
showing the answer, then flag-shown-click-the-country plus a flag grid. He
settled on copying Seterra's two flag modes, **neither using the map**.

**An exception to PLAN.md's scope rule** ("the map is the interface"), made on
purpose: flags are a quiz beside the map, not on it. Don't put the map back
into these modes without asking Tyler.

Both modes:
- Menu: Quiz gets **Flags** (Countries | Capitals | Flags). The existing
  **Question: Click | Type** row picks the mode (Click = the grid, Type =
  typing). **No Easy / Normal / Hard row**: Seterra's modes have none.
- The region still picks which flags are in the round (World 197, Europe
  about 45, …).
- The map area is replaced by the mode's screen; the bottom bar stays
  (first-try %, time, keys: Z undo, D I don't know, Esc pause, M menu; Alt +
  the letter in Type, as in typing rounds).
- **Flags at their true shapes**, never stretched to one ratio: shape is a
  real clue (Indonesia vs Monaco, Qatar, Switzerland, Nepal).
- The log keeps the asked country and the answer the same way as today
  (place ids), so mix-ups work and the stats page can later show flag results
  on its map.
- **Not saved at first**, like capitals (`PAUSED_LAYERS`), until Tyler has
  played it and says to start.

**Click: a country is named, click its flag in a grid** (Seterra's Pin):
- The name top-left; below it a grid of every flag in the region, shuffled
  each round and then fixed for the round. Cells all the same size, each flag
  at its true shape inside its cell.
- No names on hover.
- 3 tries. A wrong flag flashes red and shows its country's name for a
  moment. After the third miss the right flag is outlined; clicking it goes on.
- Answered flags fade and can't be clicked, so the grid empties as the round
  goes on.

**Type: a flag is shown, type its country** (Seterra's Type):
- One big flag where the map was; the typing box in the bar.
- 2 tries; ~~one letter always forgiven~~ **the spelling must be right**
  (Tyler, 2026-11-23, after playing: no forgiveness). Names, aliases and "ambiguous" come from `names.js`, as in
  typing mode.
- A real but wrong country typed (Romania for Chad): its flag shows beside
  the asked one, both named. With no map, this side-by-side is the main way
  to learn the difference.
- After the second miss the name is shown; typing it goes on (not logged), as
  in typing mode.

Parked (a novelty, not planned): a Hard Type where the flag is blurred or
partly hidden (tiles, one strip).

Waiting on Tyler (placeholders once built):
- **Look:** flag size in Type, grid spacing and cell size, how a faded flag
  and the outlined answer look, the side-by-side after a wrong name.
- **World map only** for now (no US state flags), the builder's default.
- **Big grids:** decided (Tyler, 2026-11-23): a minimum flag size, and the
  board scrolls. The sizes are the builder's (see "Flags, round 2").
- Wording ("Click its flag", "Name this flag's country", …) and the mode
  names on the menu.

### Flags built (2026-11-23)

Tyler said to build it. What there is now:
- **Data:** `tools/build_flags.py` copies flagcdn.com's SVG pack (Flagpedia,
  built on Wikimedia Commons; public domain; downloaded with Tyler's OK into
  `.cache/flagcdn/svg.zip`) unchanged into `data/sets/world/layers/flags/<id>.svg`
  (3.1 MB, with `LICENCE.txt`), and writes `layers/flag.json` (`file`, `ratio`
  = width / height). The pack keeps true shapes (26 different ratios; Nepal
  0.82, Switzerland 1, Qatar 2.55; Indonesia 1.5 and Monaco 1.25). The
  script fails unless all 197 askable places have a flag. Alpha-2 codes come
  from Natural Earth's countries file.
- **Code:** layer `flag` (`FLAG_QUESTIONS` in questions.js: qtype `locate` =
  the grid, `name` = typing), rules in `LAYER_MODES.flag` (game.js, the same
  for every mode), `src/flags.js` draws the board, main.js wires it
  (`syncBoard`, `onFlagPick`). On flags rounds `html[data-layer="flag"]`
  hides the map, its degrees and panels; the board sits under the question.
- **Log:** the same answer lines, with `layer: "flag"`, `mode: "normal"`
  (rounds always run as normal, since there are no modes). Paused anyway
  (`PAUSED_LAYERS`); the stats page already reads only `layer: "location"`.

Builder's calls, beyond the plan above (each easy to change):
- **The asked flag isn't named while you can still answer.** The plan said
  "both named"; naming it after the first wrong name would give the answer
  away for the second try. It's named once the answer is shown.
- **Text that names no country leaves the last flag beside** (so after "Romania",
  then a typo, Romania's flag stays for comparison).
- **A Replay misses round of Click still shows every flag in the region**
  (only the misses are asked), so they can't be found by elimination.
- The grid is shuffled apart from the question order, so a flag's place
  says nothing about when it's asked.
- **The end screen** shows the round's flags as a grid edged in their
  colours (Click: the grid as it was; Type: in the order asked), with names
  under the mouse; the list of misses has a small flag before each name.
- Big grids: ~~World's 197 flags all fit at 1360 x 800 (17 columns of 69
  px)~~. Changed 2026-11-23 (Tyler: too small adds complexity): cells are
  never narrower than 120 px (`BOARD_SETTINGS.minCellPx` in flags.js), with
  18 px between them; World's grid scrolls (9 columns at 1360 px).
- Wording: "Click the flag of France", "Name this flag's country", "That's
  the flag of Germany.", "No: Romania's flag is beside it.", "Its flag is
  outlined: click it to go on.", menu notes under the Question row.
- Near-identical pairs stay in (Chad and Romania are the same shape and
  nearly the same colours); the mix-ups will show them.

203 browser tests pass (10 new). Checked by script through real hit
testing and by screenshot at 1360 x 800 (Europe and World grids, the end
screen, Type with a flag beside), dark theme only. A typing test ("a World
typing round zooms…") failed once and passed on the rerun: it depends on a
randomly picked pin in Brazil, nothing to do with flags.

### Flags, round 2 (Tyler, 2026-11-23)

After playing:
- **Type needs the right spelling** (no letter forgiven).
- **The grid:** a minimum flag size, then the board scrolls; a maximum size
  too; flags a little larger; **at most 8 columns on any screen**; the same
  gaps always; when every flag fits, a roughly rectangular block, centred
  (the last row too).
- **The review** (end screen): a small square on each flag's top right
  corner, joined to its coloured edge and the same colour, with a tick or a
  cross.

Built (`BOARD_SETTINGS` in flags.js; numbers are the builder's):
- Cells 140 to 210 px wide (flags fitted inside at their own shape), 18 px
  apart, at most 8 columns. When they all fit, the biggest size any column
  count allows, and among the counts that give (nearly) that size, the one
  whose block is closest to 1.6 wide to 1 tall (South America at 1360 x 800:
  4, 4, 4; Oceania: 4, 4, 4, 2). Otherwise as many columns as fit at 140 px,
  at most 8 (8 of 148 px at 1360; 7 in a 1200 px window), as wide as the
  board allows, and the board scrolls; the fit is redone when the
  scrollbar appears, so it doesn't push the 8th column down.
- The grid is centred on the board, flex rows so the last row is centred too.
- Type's big flag is at most 520 px wide.
- The corner square: ~~18 px~~ 24 px (Tyler, 2026-11-23: slightly bigger),
  on the outer corner of the 3 px edge. Its tick and cross were font
  characters; now (Tyler: match the site's look) they're drawn in CSS with
  straight 3 px square-ended strokes, like the pause symbol (`.flag-mark`).
  **Tick for
  a first try (green), cross for every red** (2nd try, 3rd try, a mix-up, a
  miss): the builder's reading of "an x or a check", following the colours.
  A new token, `--on-answer` (white), for the mark.

203 browser tests pass. Checked by script (every region's rows and gaps at
1360 x 800) and by screenshot (South America's end screen).

### US state flags (Tyler, 2026-11-23)

Tyler: "do the same for the US". Flags rounds (Click and Type) now work on
the US map too: 51 flags, D.C.'s included. The game needed no new code
for it (a set with `layers/flag.json` gets Flags); only the wording now
follows the set ("A state is named: click its flag…", "Name this flag's
state", "Each state's flag (no map)").

- **Source:** flagcdn's pack has no state flags, so they come from
  Wikimedia Commons ("Flag of <State>.svg"; Georgia's is "Flag of Georgia
  (U.S. state).svg", D.C.'s "Flag of the District of Columbia.svg"), the
  current designs, so Minnesota's and Utah's 2024 flags. Tyler OK'd the
  source. Commons rate-limited the download (429, then a 10-minute block);
  Tyler saved South Dakota and Vermont from Commons himself. The files sit
  in `.cache/us-flags/<id>.svg` and `python -I tools/build_flags.py us`
  copies them unchanged (true shapes; it refuses a file that isn't an SVG
  or has scripts or outside links). To fetch again, space requests well
  apart.
- **Size:** 8.1 MB for 51 flags (several Commons files carry detailed
  seals); the grid loads them all. Fine on the local server.
- **Not saved**, like world flags (`PAUSED_LAYERS`).

206 browser tests pass (3 new). Checked by screenshot (the Click grid) and
by script (all 51 images load; Click and Type answered).

### Flags end screen order (Tyler, 2026-11-23)

The end screen's flags are re-ordered, misses first, then the right ones,
in every flags mode (`END_ORDER` in main.js): missed, 3rd try, 2nd try,
mixed up, then first tries; within a group, the order asked. In a Click
replay the region's flags that weren't asked come last, uncoloured. The
list of misses on the left keeps the order asked. 206 browser tests pass.

### Typing on plain land: "Not X" (Tyler, 2026-11-23)

In typing Normal and Hard, a wrong country's name said "That's Iran.",
which points at a place often off screen. The red flash already shows
where it is, so the line now says "Not Iran. One more try." (the tries
left, as the bar no longer shows them). Easy too (Tyler, same day);
capitals and flags keep their own lines. Wording is a
placeholder. 207 browser tests pass.

## World cities: candidate list (Tyler, 2026-11-25)

Tyler is considering a mode for the world's major cities, "generally
aware": the kind of city where knowing it would mildly impress, not
surprise. Population alone gave too many unfamiliar names, GDP too
US-centred. His pick: a composite of **Kearney's Global Cities Index**
and **Mori's Global Power City Index** (both 2025), topped up by size.
Length: about 100, cutoff to be set by reading the names around 90-110
and 130-150. **Capitals are included** even though the Capitals quiz
covers them.

`tools/build_city_candidates.py` builds `docs/cities/candidates.md` from
the two rankings (copied by hand into `tools/city_sources/*.tsv`, with
sources) and Natural Earth's 1:10m places (UN urban-area figures for
2025). Mori ranks only 48, so its rank is put on Kearney's scale before
averaging; a city in one index gets that index's rank. The size top-up
lists the 40 largest UN urban areas in neither index (Hanoi, Kabul, Dar
es Salaam, Brasília, Athens...). The region table shows Europe at 29% of
the top 100 against 7% of people in million-plus cities, Africa at 3%
against 12%: the skew the top-up is for. Not game data yet; no layer,
no menu row.

Tyler's read of the ranking (same day): he recognises nearly all of the
top 75, about 40% of 76-100, about 10% after that, and a few of the
big cities in neither index. So the list is now built as **the combined
top 75, then a size top-up from everything else** (`CORE = 75`): the
indexes' lower places compete on size with cities in neither. The first
25 of the top-up are Dhaka, Kolkata, Karachi, Lagos, Manila, Kinshasa,
Tehran, Lahore... up to Hanoi, Kabul, Shenyang. 75 + 25 is Europe 25%,
Africa 6%, Asia 42% (against 7%, 12%, 56% of people in million-plus
cities). Length still Tyler's call.

**Decided (Tyler, same day): the top 75 of the combined ranking, nothing
added by size.** London to Düsseldorf in `docs/cities/candidates.md`.
37 of the 75 are capitals; Europe 25, Asia 22, North America 17,
South America 6, Oceania 3, Africa 2 (Cairo, Johannesburg). How the mode
plays is not decided yet.

**Tyler's swaps (same day):** added Cape Town, Nairobi, Lagos; removed
Düsseldorf, Lima, Bogotá, so the list stays at 75 (`tools/city_sources/
picks.tsv`; the final list is at the top of `docs/cities/candidates.md`).
Africa 5, Asia 22, Europe 24, North America 17, South America 4,
Oceania 3; 36 capitals.

### World cities: how it plays (Tyler, 2026-11-25; not built)

- A city is linked to one country, so questions only go **city ->
  country**, never country -> city (a country may have several cities).
  Capitals' ladder doesn't fit for that reason.
- Quiz "Cities", with the Click | Type row.
- **Click Hard:** a city is named; click its spot on plain land (no
  dots). No country step first: Tyler, placing a city without borders
  already means knowing the country.
- **Type, every mode: city and country in one box** ("Osaka, Japan"),
  either order, comma optional; short forms count (builder's proposal:
  full names, US/USA/UK/UAE, ISO alpha-3; not alpha-2). A city-state
  alone counts (Singapore); Hong Kong alone or with China. Right city,
  wrong country is a miss. Tyler: the country being easy in Easy and
  Normal is intended; typing it is practice (muscle and auditory
  memory).
- **Type ladder** (Tyler): Easy = borders on, every city's dot, the
  asked one blue (one letter forgiven; show the right spelling anyway).
  Normal = **borders off**, every dot, the asked one blue (the other
  dots give context, the country is less obvious). Hard = plain land,
  only a pin on the asked city. No "a city in Japan" hint.
- **Click ladder** (Tyler, matching Type): Easy = borders on, the round's
  dots, 3 tries, answered dots coloured and locked. Normal = **borders
  off**, the same dots, 2 tries, answered dots stay clickable (only the
  latest coloured). Hard = plain land, no dots, click the spot. How near
  counts in Hard is a placeholder (builder's proposal: a ground distance,
  about 100 km, not pixels). Feedback names the country ("Osaka,
  Japan").
- **Regions stay the game's six**, none merged or dropped (Tyler: keeps
  the simple organisation).
- Needs: city ids of their own (`city:<slug>`) with a country each; today
  every question is a country and the capital layer is keyed by country.

### World cities: built (2026-11-25)

Quiz row "Countries | Capitals | Flags | Cities" (World only: the US set
has no `layers/city.json`), with Click | Type and the three modes as
decided above. `tools/build_cities.py` writes
`data/sets/world/layers/city.json` from the candidates builder's final
list (rerun both after changing `picks.tsv`). A city has its own id
(`city:osaka`) and its country; rounds ask cities, so logs would carry
city ids as `target` / `clicked` (layer `city`). **Not saved**
(`PAUSED_LAYERS`) until Tyler says.

Builder's calls, all placeholders:
- Dots are the capitals' small circles; answered ones take the answer
  colours; a hovered one grows (Click Easy, Normal). The land does
  nothing when clicked. No island panels in Cities rounds.
- A right click says "Osaka, Japan." (Hard adds "N km off."); a wrong
  one "That's Kyoto, Japan."; too far "Too far: N km away."; after the
  last miss the city pulses blue and the line names its country.
- Typing: "Osaka" alone says "Add its country." and "Japan" alone "Add
  the city." without using a try; another city is a mix-up ("Not
  Tokyo."); the right city in the wrong country says "Osaka isn't in
  South Korea."; "Korea" asks "Which one?". After a miss the heading is
  "Osaka, Japan", typed to go on.
- Short forms: the countries' existing ones (US, USA, UK, UAE, ...) and
  every ISO alpha-3 code (JPN). City spellings: Peking, Bombay, Canton,
  New York City, Washington / Washington DC, Delhi, Tel Aviv-Yafo,
  Frankfurt am Main, München. Hong Kong may be "Hong Kong, China";
  Singapore and Hong Kong may stand alone.
- Click Hard: within 100 km of the city counts; within 100 km of another
  city of the region counts as that city (a mix-up). In World rounds
  100 km is about 4 px unzoomed, so zooming in is needed there.
- World Type rounds zoom to each city as countries' typing rounds do.

222 browser tests pass (15 new). One older test (World typing Hard
zoom on Brazil) failed once and passed on the rerun: its pin is random,
and the zoom depends on where it lands; not touched by this change.

### World cities: Tyler's first notes (2026-11-25)

- **Bug fixed:** in Normal (Click and Type) only the asked city showed.
  The dots borrowed the capitals' look (land fill, border edge), and on
  plain land the border is the land colour. Cities now have their own
  tokens (`--map-city*` in tokens.css), untouched by plain land.
- **Type Hard** shows the asked city as the same blue dot as Easy and
  Normal, on its own, not a pin (Tyler: no reason for the look to change).
- **Quicker to find** (Tyler: nearly invisible; learn from Capitals; a
  colour apart from land and sea; bigger near the mouse). Builder's
  picks, placeholders:
  - Colour: ink with a paper edge (near-white on dark, near-black on
    light), so green, red and blue keep their meanings; amber was the
    other candidate. About 3.6 px across, a little bigger than a capital.
  - Near the mouse (Click Easy, Normal): every city within 90 px grows
    smoothly the closer it is (to about 6.2 px), and each city's click
    area reaches 20 px (cut between neighbours), so the city a click
    would hit is the full size. Of Tyler's options (closest city, a big
    radius, all within a radius): all within a radius, with the closest
    full size. Type rounds don't use the mouse, so their dots don't grow.
- The box that follows the mouse (it names the city to click) is now
  always hidden when a typing round shows.
- An older test (World typing Hard zoom on Brazil) failed twice: its pin
  is random, and Hard zooms to at most 3x, less far from other land. It
  now checks a range. 223 browser tests pass.

### World cities: dots, round 2 (Tyler, 2026-11-25)

Tyler: ink dots stood out too much (nothing on the map is that high
contrast); use the hovered country's colour, with an eye on contrast at
small sizes. And the gradual growth didn't catch the eye: Capitals' quick
grow on a still map is what draws attention; easier clicking is second.

- Colour: about the hovered land's colour, edged in about the borders'
  grey (both mixed from land and ink in tokens.css, so plain land can't
  hide them), about 3.6 px across. The edge is what keeps a small dot
  visible, as with the capitals.
- Growth: no gradual swelling. One city at a time, the one whose click
  area the mouse is in, grows quickly (the capitals' 90 ms) to about
  5.6 px and steps its colour (main.js `hoverPoint`, shared with
  Capitals Easy). Click areas reach 30 px (`CITY_HIT_PX`), cut between
  neighbours, so the city that grows is the one a click would hit.
- The asked city keeps the blue with a white edge (the cities' grey edge
  had been covering it).

223 browser tests pass; checked by screenshot in both themes.

Same day: Tyler liked round 2 and asked to try the edge **darker, not
lighter**. It is now the land mixed 55% with near-black (grey-14), darker
than the land in both themes (it was the land mixed with ink: lighter on
the dark map). To go back, the old value is in the comment in tokens.css.

Same day: `sketch/city-dots.html` compares the two edges side by side
(Tyler asked): six small maps of Western Europe at about game scale, rows
lighter edge (land + ink) and darker edge (land + near-black), columns a
step less visible / current / a step more visible (land 68/55/42% and
70/55/40%), with Theme (light, dark) and Borders (lines, gaps, none)
switches; hover grows the city as in the game. **Waiting on Tyler's
pick**; the game keeps the darker edge meanwhile.

City dots sketch, round 2 (Tyler, same day): on the dark map the darker
edge looks much better on the map (the lighter one only in the abstract);
he is between the current edge and a touch more visible, and wants the
inside tried more visible too. On the light map both current options are
the same, so: should dots be darker than the land and darken on hover,
lighter and lighten, or a mix? `sketch/city-dots.html` now has a Test
switch: 1 (round 1, edge lighter vs darker), 2 (dark map: darker edge at
land 55 / 48 / 40% across, inside at land 86 / 80 / 74% + ink down; the
hovered inside always 18 points lighter), 3 (light map: darker/darker
(now), lighter/lighter, lighter then darker, darker then lighter; lighter
is land 50% + white, hover white; Edge switch 55% or 45%). "Hovered: Paris
on every map" shows the grown look everywhere at once. **Waiting on
Tyler's picks.**

**Tyler's picks (same day), now in the game** (tokens.css: the inside and
hovered colours are per theme; the edge is shared):
- Dark: test 2's inside +1 with the current edge: inside land 80% + ink,
  hovered land 62% + ink, edge land 55% + near-black.
- Light: test 3's "lighter, lighter on hover": inside land 50% + white,
  hovered white, edge land 55% + near-black.

Sketch test 4 (light map, lighter dots): edge across (land 62 / 55 / 48%
+ near-black: a touch less, current, a touch more; on the light map the
edge is already strong), inside down (land 50 / 35 / 20% + white). Hovered
is always white, so a whiter inside has a smaller colour step.

**Light picked (Tyler, same day): inside current, edge a touch less**
(inside land 50% + white, hovered white, edge land 62% + near-black). The
edge is now per theme too (dark keeps land 55%). The dots' colours are
decided; `sketch/city-dots.*` is frozen. Sizes (3.6 px, 5.6 px hovered,
30 px click areas) are still placeholders.

### World cities: Tyler's answers on the placeholders (2026-11-25)

Unmentioned items are accepted as they are (Tyler: assume approval).
- **Click Hard's 100 km:** Tyler couldn't picture 12 px on the whole
  world, so `sketch/city-hard.html` shows it: the World map as a World
  round draws it, circles of what would count around every city (km only,
  pixels only, or whichever is more generous), sliders, a scale readout
  (in a 1440 px window: 1 px is about 36 km, so 12 px is about 430 km and
  100 km under 3 px), and a practice mode. **Waiting on Tyler's pick.**
- **Short regions (noted, not done):** if South America (4), Oceania (3)
  and Africa (5) feel too short, Tyler would make them one round, a
  category like "Southern Hemisphere".
- **Singapore and Hong Kong are named once** ("Singapore.", not
  "Singapore, Singapore."), in feedback, the typed answer and the end
  screen (`cityLabel` in main.js).
- **Menu, notes and everything on it:** Tyler will handle them later.
- **Click Hard:** a far click says only "Too far." The distance comes with
  the last miss (before it, it would say where the city is). A right click
  still says how far off it was.
- **Type feedback:** the right city in another country says "Wrong
  country." (no name); a misspelling says which part ("Close: check the
  city's spelling." / "... country's ..."); a forgiven typo says what was
  typed ("Right: you typed Osak, Japn; it's spelled Osaka, Japan.");
  anything naming no city says "Incorrect." (Cities only; Countries typing
  is as it was.)
- **Not saved yet** (Tyler).

224 browser tests pass.

## Small "Waiting on Tyler" items settled (Tyler, 2026-11-25)

Tyler went through the list; anything he didn't mention is accepted as it
is (country names, borderline regions, dot threshold, Countries Hard's
8 px buffer, region rounds not zooming, the in-round wording and small
look choices, island panels, Flags' look and wording, the US names,
insets, pins and "Saint Paul"). Changed:
- **Placing, Cities Click Hard and Capitals Hard:** within **75 km or
  6 px, whichever is more generous** (`PLACE` in game.js; from
  `sketch/city-hard.html`). On the whole world 6 px decides (about
  160 km in a 1440 px window); zoomed in, the 75 km do. Island panels
  use the same rule on their own scale. The playground's round 2: the
  map has the whole window (the game has no side panel), the controls
  float, and H shows just the map.
- **Capitals Hard:** the capital must be spelled right (no letter
  forgiven), as in Countries typing; Normal still forgives one.
  Capitalization and accents never matter anywhere (Tyler asked).
- **Capitals feedback, like Cities:** "Incorrect." where it said "Not a
  capital."; a forgiven typo says what was typed.
- **US states:** the line after a miss is "Texas is in the South."
  (`tools/build_us.py`; the data was rebuilt, only that field changed).
- **"I don't know" is now "Skip"**, key S (Alt+S in typing rounds). The
  log is unchanged (clicked: null without typed).
- **Kept for now, with details asked:** which capital counts where a
  country has several (Tyler: keep; the builder explained each case).
- **Noted:** US inhabited territories as a possible add-on (wording it
  would need was explained, not done); a few alternative titles for
  "Geography trainer" were offered.
- The list's stale bits were corrected (P no longer pauses; the lat/long
  readout went with the bar redesign).

224 browser tests pass.

## Name: Atlas Cognita (Tyler, 2026-11-25)

Tyler picked "Atlas Cognita" (from the builder's list: Atlas Drill,
Graticule, Terra Cognita, Waypoint, Mapwise, Pin & Place). It is the page
title, the menu heading, the round caption ("Atlas Cognita · Europe"), the
stats page title, the server's start line, the README and PLAN.md. The
folder stays `geo-trainer`. `tools/make_shortcuts.ps1` now makes "Atlas
Cognita" shortcuts and removes the old "Geography trainer" ones; it has
not been run (Tyler's Desktop still has the old shortcut until he runs it).

Also asked, answered in conversation (no change yet):
- **Tiny countries in Countries Click Hard** are judged in pixels only: a
  dot's hidden click area (11 px, split with neighbours, while the country
  is under 10 px across) or 8 px from its outline (`MODES.hard.bufferPx`).
  At full World view (about 27 km a pixel in a 1440 px window) that is
  about 300 km, against Cities' 6 px (about 160 km); zoomed in 4x, 11 px is
  about 75 km, the same as Cities. Same kind of rule, a larger floor.
- **Several capitals per country:** built the same day (below).

## Capitals: several per country (Tyler, 2026-11-25)

Bolivia (Sucre, La Paz), Eswatini (Mbabane, Lobamba), the Netherlands
(Amsterdam, The Hague: new), Palestine (Ramallah, East Jerusalem), South
Africa (Pretoria, Cape Town, Bloemfontein) and Sri Lanka (Sri
Jayawardenepura Kotte, Colombo) have several capitals; Israel keeps
Jerusalem only (Tyler). Each capital has a role (`roles` in
build_capitals.py; placeholder wording): constitutional / seat of
government, administrative / royal and legislative, executive /
legislative / judicial, legislative / executive and commercial,
administrative / proclaimed.

- **Every capital is a dot and a round target** (`set.capitalTargets`:
  the first keeps the country's id, the others are `ZAF~cape-town`; each
  is answered by its country, `answer`). Menu counts count capitals
  (World 204).
- **Easy (Tyler):** each capital is its own question ("Cape Town: click
  its country"), all answered by the country, which locks only once all
  its capitals are answered. A right click says which one it was: "Right:
  Cape Town is South Africa's legislative capital; all three: Pretoria
  (executive), Cape Town (legislative) and Bloemfontein (judicial)." A
  wrong click on such a country lists its capitals.
- **Hard (Tyler):** the country is asked once per capital, one after
  another: "Name one of this country's three capitals", type any, place it;
  then "Name one of its other two capitals" ... "Name its other capital".
  Typing one already named says "Cape Town is done: name another." without
  using a try. **Normal works the same, without the placing (builder's
  call; Tyler didn't say).** A right name says its role ("Right: Pretoria,
  the executive capital."); after a miss the line says "Cape Town is in
  South Africa (its legislative capital)."
- Not saved, as before.

## Atlas Cognita everywhere (Tyler, 2026-11-25)

The name is now also the test page's title and the server window's title
(play.bat, "Atlas Cognita server"). Left as they are, because they aren't
the game's name: the folder `geo-trainer` (Tyler), the browser storage
keys `geo-trainer.*` (renaming them would forget the remembered settings
and picks), the preview server configs (`geo-trainer`, `geo-trainer-stats`,
...), and the frozen sketches. Earlier entries in this file keep the old
name where it was history.

229 browser tests pass.

Same day, Tyler: the storage keys too, keeping his settings, and in code
the name is written `atlas-cognita` (both words in full). Done:
- **Browser storage keys** are `atlas-cognita.*` (settings, set, layer,
  question, difficulty, panels, stats, stats-layout). `src/storage.js`
  moves each old `geo-trainer.*` key to its new name on the first page
  load (an already-set new key wins) and removes the old one; every
  module that reads a key imports it first. The pages' early theme line
  reads the new key, then the old one. Checked: old-style settings (dark,
  outlines off, Hard) were moved and applied after one reload. The frozen
  sketches keep their own keys.
- **Preview configs** are `atlas-cognita`, `atlas-cognita-stats`,
  `atlas-cognita-long`, `atlas-cognita-stats-2` (same ports).
- **Shortcuts:** `tools/make_shortcuts.ps1` was run: "Atlas Cognita" on
  the Desktop and in the Start menu; the "Geography trainer" ones are gone.
  A taskbar pin of the old one (if any) needs pinning again.
- Still `geo-trainer`: the folder (Tyler), and history in this file.

231 browser tests pass.

## Capital dots like the cities' (Tyler, 2026-11-25; sketched, not built)

Tyler: capitals and cities should look the same, with the cities' look
and each layer keeping its own behaviour (capitals: hovering a country
grows its capital, answered capitals stay uncoloured on their coloured
country; cities: the dot is clicked and takes the answer colour).
`sketch/capital-dots.html` shows it on the real map: Look switch (keys 1,
2, 3) between capitals now, the cities' dots exactly, and the cities'
colours at the capitals' sizes; Easy (hover, click to paint), Normal and
Hard after a miss (N for another country), End screen; every region,
both themes. Above the map, the dots side by side at 7x and real size,
measured from the page (width across, edge included):

| | at rest | hovered | asked |
|---|---|---|---|
| Capitals now | 6.6 px | 9.9 px | 10.7 px |
| Cities (proposed) | 8.6 px | 13.2 px | 14.2 px |

The sizes written earlier in this file and in tokens.css ("2.8 px across",
"4.2 px", "3.6 px", "5.6 px") are the circle's radius scaled, not its
width: the mark is a circle of radius 2.8 px (`pointMark`, 0.8 x
`pointRadius` 3.5), so 5.6 px across before the edge.

**Picked (Tyler, same day): the cities' dots for both, at one size a
little smaller than the cities' and bigger than the capitals'.** Built:
tokens.css has one set, `--map-point*` (the `--map-capital*` and
`--map-city*` names are gone): the cities' colours and edge per theme,
`--map-point-size` 1.2 and `--map-point-big` 1.8 (hovered or asked).
Measured with the edge: 7.9 px at rest, 11.9 px hovered, 12.8 px asked.
app.css draws every point from those; only behaviour stays per layer
(Capitals: hidden while placing in Hard, uncoloured when answered;
Cities: click areas, answer colours, hidden in Hard). Two tests now read
the grow size from the token. `sketch/capital-dots.*` and
`sketch/city-dots.*` are frozen: their overrides use the old names, so
their looks no longer differ from the game's. 231 browser tests pass;
checked by screenshot (Capitals Easy dark, Cities Click Easy light).

## Muted colours, Hard fade, Exit while paused (Tyler, 2026-11-25)

- **Muted colours** (a menu setting, Colours row, off by default;
  remembered with the others as `muted`): `data-colours="muted"` on
  `<html>` gives the palette's colours (green, red, blue, and the stats
  page's Excel scale) 40% less chroma, same lightness and hue (tokens.css).
  Everything made from them follows. Wording "Muted colours" is a
  placeholder.
- **Countries Hard, click and type:** the latest answer is filled in its
  colour (typing Hard used to outline it only, from 2026-11-22), then fades
  back into the plain land after 3 s (`FADE_MS` in main.js, a 1 s fade in
  app.css). Builder's call: a miss fades too, once it has been clicked or
  typed to go on (nothing fades while the answer is waiting); Capitals and
  Cities Hard are unchanged.
- **Exit** (was Menu) shows only while the round is paused, in Undo and
  Skip's place (they hide while paused). Key X (Alt+X in typing rounds):
  a placeholder; M is free again.

232 browser tests pass; checked by screenshot (paused bar, muted and
normal colours on a Europe round).

## Big lakes (Tyler, 2026-11-25)

Why they were missing: Natural Earth's 1:50m countries (the World set's
source) keep lakes as land; only the Caspian and the Black Sea were water.
The US set already used the "lakes" variant (border lakes cut out).

Tyler's first set, 21 lakes: Superior, Michigan, Huron, Erie, Ontario,
Great Bear, Great Slave, Winnipeg; Victoria, Tanganyika, Malawi, Turkana,
Volta; Ladoga, Onega, Vänern; Baikal, Balkhash, Issyk-Kul; Titicaca,
Nicaragua. Shown in every mode, Hard included (Tyler). Left out on
purpose: the Aral Sea, Lake Chad, Lake Urmia (Natural Earth's outlines
are far bigger than the lakes are now). Possible later: Kivu, Albert,
Kariba, Geneva, Constance, Peipus, Ohrid, Prespa, Van, Tonlé Sap.

**Drawn on top, not cut out** (builder's call, explained to Tyler): the
country shapes stay as they are, so nothing built from them changes (dot
sizes, Hard's buffer distances, typing zoom boxes, pins.json, the stats
map's shapes), no geometry library is needed, and the list can change by
rerunning one small script. `tools/build_lakes.py` -> 
`data/sets/world/lakes.geo.json` (ne_50m_lakes; 75 KB); `loadSet` reads it
if the set has one (`set.lakes`); `createMap({ lakes })` paints them over
the land in the sea's colour, edged like a coast (`.lake` in app.css). A
lake has no id, so a click on one is a click on the water (Hard's buffer
still reaches the shore). The game map and the stats map draw them; the
island panels don't (no listed lake is in a panel). 233 browser tests
pass; checked by screenshot (North America light, Africa Hard dark).

## Menu redesign, sketched (Tyler, 2026-11-25; waiting on Tyler)

The menu was a placeholder from Stage 1; Tyler asked for a clean redesign
in the game's look. The builder wrote its own notes first
(`docs/menu/builder-notes.md`), then compared them with Tyler's.

**Tyler's aims:** clear and approachable first (a strong flow, clear
visuals, useful information without overload). It should feel like one or
two decisions with clear options, not ~100 combinations. Each combination
should be clear before playing: ideally a visual from the real game that
changes with the settings and shows what is about to happen. A region
click must not start a round before the rest is set. Room for perhaps one
more quiz (physical geography: seas, gulfs, rivers, mountains, deserts),
without bloat ("do one thing and do it well").

**Sketch:** `sketch/menu.html`. A column on the left: **What** (Countries /
Capitals / Flags / Cities), **Where** (World, the six regions, and
**United States**, which brings its own map, so there's no separate Map
row; Countries reads "States" there; Cities is greyed out), **Level**, a
sentence saying what the round does, **Play** (with the choice in one line
under it), and Stats / Settings as quiet words at the bottom (Settings
opens a small panel; in the sketch it changes only the preview). On the
right, the **preview**: the round's first moment on the real map with the
game's own rules and styles (borders or plain land, dots, a pin, island
panels, the flag grid, the question, the progress, the bar), with a few
earlier answers coloured as that mode would colour them.

Level two ways (switch: a small square in the top-right corner, opens on
hover; keys 1 and 2; `?v=1|2`):
1. **One scale per quiz**, easiest first (Capitals already works this way).
   Countries: Click · borders · 3 tries / Click · borders / Name · borders /
   Name · no borders / Click · no borders / Name · at a pin. Cities likewise
   (six rungs, Click its spot last). Capitals: its three rungs. Flags: Click,
   Name. The order is the builder's (typing above clicking with the same
   help; taking the borders away is the bigger step), for Tyler to judge.
2. **Two choices**, as the game has them now: Question (Click | Type) and
   Mode (Easy | Normal | Hard), each hidden where a quiz has no such choice.

Not wired to the game (Play says what it would start); nothing is saved.
All words are placeholders. Checked by screenshot at 1360 × 800 and
760 × 700, light and dark, both versions, every quiz, the US.

### Menu round 1 verdict, round 2 (Tyler, 2026-11-25)

"Decent." Tyler's notes:
- **The US as part of North America:** picking North America offers the
  whole region or just the United States. Easier to add another such
  region later (none planned).
- **Two choices, not a list:** Click | Type and Easy | Normal | Hard
  (round 1's version 2). The one-scale ladder is dropped.
- **The sentence explaining the round is redundant with the preview** and
  adds noise: it goes behind an info button.
- **The preview is right in principle but not useful enough.** Directions:
  tune the game state it shows; or something stylized and simplified that
  isn't exactly the game but more useful (icons / a graphic; or cut the
  extra information and move things, e.g. the typing box, so the mode's
  distinctive features read at once).
- **This is a play screen, not a home screen.** Tyler may add a home screen
  later: a nicer introduction to the game, with room for the stats and
  anything else that would clutter this page. Not built.

**Round 2** (`sketch/menu.html`; round 1 frozen at `menu-round1.html`):
What / Where (North America opens "Within: All | United States") / How
(Question, Mode; an info icon by "How" opens the sentence) / Play. The
repeated summary lines (under Play, on the card) are gone. The preview
three ways (corner switch, keys 1 2 3, `?p=a|b|c`):
- **a Game, tuned:** the real first moment, minus what is the same in
  every mode (edge degrees, progress, score, timer, keys); the bar keeps the
  mode tag and the typing box.
- **b Annotated:** close up on the real map around the question; a card
  top-left with the question and its input together (the typing box sits
  under the question), the rules as small tags (tries, borders, spelling,
  near misses, what stays coloured), and one label with a thin line to
  what's special (the country to name, the pin, the capital, your latest
  answer).
- **c Diagram:** a made-up map of straight-edged tiles drawn with the
  game's own classes, so borders, plain land, colours, dots and pins look as
  in play; a pointer for clicking, a dashed edge for near misses, a
  crosshair in a ring for placing; schematic grey flags for Flags. Same
  card as b.
Checked by screenshot at 1360 × 800, light and dark, all three previews.

### Menu round 2 notes, round 3 (Tyler, 2026-11-25)

- **The US under North America: keep the idea, not round 2's "Within"
  row.** Tyler pictured a file browser: North America opens like a folder
  and the United States drops down under it, so it reads as a region like
  the others, one level down. Built: Where is a one-column tree; a chevron
  opens and shuts North America (picking North America opens it too); the
  United States row is indented under a thin guide line.
- **Dropdowns:** Tyler asked where they could help without hiding
  anything important. Builder's view: not for Where (changed most; the tree
  shows it all), not for Question or Mode (two or three options: a visible
  toggle is one click), possibly for What (four options, changed less often,
  and a dropdown has room for a line about each). Built as a switch ("What
  as: Buttons | Dropdown").
- **Another button style:** switch "Buttons: Current | Marker | Raised".
  Marker: no boxes; the pick is full ink with a small blue square before
  it, the rest quieter, hover underlines. Raised: tiles with a hard edge
  below and right (the brief's "tiles you could pick up"); hover lifts, the
  pick is pressed in (no edge, moved down and right) in blue ink.
- **Layout:** Play always at the bottom of the column; above it the "How
  this round works" line (the info button, opening the sentence above
  Play), and above that Stats and Settings (Settings opens upward). Title
  bigger (Silkscreen 32 px); column 380 px (was 340).
- **The right panel:** Tyler has thoughts; to come after these.
Checked by screenshot at 1360 × 800 and 760 × 700, light and dark, every
switch. At 700 px tall with the sentence open the column scrolls, so Play
can drop below the fold.

### Menu round 3 notes, round 4 (Tyler, 2026-11-25)

- **What is a dropdown** (it also leaves room for a natural-features quiz
  later), **without the captions** under the options: they're
  self-explanatory and the lines were noise. The buttons version is gone
  from the switches (`?dd=0` still shows it).
- **The US nested under North America: liked.** The chevron looks out of
  place when no other row has one, but no mark at all is less clear. Round
  4 switch "North America": Chevron (left gutter, as round 3) / On hover
  (the gutter chevron only while the mouse is over the list, or when open;
  like a code editor's file tree) / Arrow right (no gutter; the arrow after
  the count) / Always open (no arrow; the United States always shown
  indented under it).
- **Raised: too visually stimulating. Marker: neat but reads like a form's
  multi-select.** Two new styles: **Ink** (the pick fills ink, no blue;
  hover a faint tint; list rows unboxed) and **Bar** (no boxes; the pick is
  full ink with a short blue bar, under the word in a row of choices, at the
  left of a list row; hover a faint tint). Builder's note: in Ink the pick
  looks like the Play button (both ink-filled).
- **Stats and Settings at the very bottom**, Play just above them, the
  info line above Play.
Checked by screenshot at 1360 × 800, light and dark, every switch.

### Menu round 4 notes, round 5 (Tyler, 2026-11-25)

- **Chevron:** best to the right of North America's name (or left of its
  count; probably the name). Built both (switch "Chevron: After the name |
  Before the count"); the gutter is gone. A click on the chevron opens or
  shuts the folder; a click on the row picks it and opens it; picking it
  again (click or Enter) opens or shuts it. With the United States picked
  and the folder shut, North America shows in blue (builder's call, so the
  pick is never hidden).
- **Info:** just the (i), in blue, no caption, above Play.
- **Hierarchy:** What / Where / How and Question / Mode looked like the same
  level. Switch "Headings: Plain | Ruled" (ruled: the section headings in
  ink with a hairline to the right; the default now) and "Question/Mode
  labels: Beside | Divided (a rule between the word and its choices) |
  Above (the word on its own line) | None (no words)".
- **Button styles: back to the original** (Ink and Bar dropped, with
  Raised and Marker before them).
Checked by screenshot at 1360 × 800, light and dark, every switch.

### Menu round 5 notes, round 6 (Tyler, 2026-11-25)

- **Picked:** plain headings, the chevron after North America's name, no
  labels for Question and Mode. These are fixed now (the switches are gone).
- **United States:** indented, without the guide line.
- **The What dropdown, simpler** (Tyler's screenshot: too many edges and
  rectangles, more so with rows highlighted). Now one thin outline round the
  current pick; open, the list hangs from it inside the same outline; no
  filled rows: the pick is in blue, the row under the mouse or the keyboard
  a faint tint; the chevron in the quiet ink.
- **Without a mouse** (Tyler: must be very intuitive). Builder's design,
  **a change to the rule "the menu works with Tab / Shift+Tab" (AGENTS.md),
  for Tyler to confirm:** Tab moves between sections (What, Where,
  Question, Mode, (i), Play, Stats, Settings; it wraps), the arrow keys move
  within one and pick as they go (the preview follows):
  - What: Enter, Space or ↓ opens it on the current pick; ↑ ↓ move; Enter
    picks; Esc shuts it; Tab shuts it and moves on.
  - Where (a tree): ↑ ↓ pick; → opens North America, or steps into it; ←
    steps out to North America, or shuts it; Enter on North America opens
    or shuts it.
  - Question, Mode (and the theme row in Settings): ← → (or ↑ ↓) pick.
  - Settings opens with the keyboard on the theme row; Esc shuts it.
  - A small hint shows at the right of a section's heading while the
    keyboard is in it ("↑ ↓ to choose · → ← to open, shut"), and only after
    a key was pressed (a mouse click hides them again).
  These are the standard keys for a list, a tree and a row of choices, not
  shortcuts: nothing happens unless the keyboard is already on the group.
Checked with real key presses (every step above) and by screenshot, light
and dark.

### Menu round 6 notes, round 7 (Tyler, 2026-11-25)

- **Dropdown:** a line between the current pick and the options when open
  (the list's top edge, in the quieter rule colour). A second look on the
  switch "Dropdown: Plain | Boxed": round 3's (the pick in its own box, the
  list a separate box under it, options as the game's buttons: the pick
  blue, hover ink), without the captions.
- **Keyboard, Tyler's scheme (replaces round 6's arrow keys):** Tab moves
  between sections (wraps; Shift+Tab goes back). **A tap of Shift on its
  own** steps the keyboard to the next option in the section, round and
  round; **Tab then picks it** and moves on; Enter picks it and stays; Esc
  goes back to the pick. On What, the first Shift opens the dropdown. In
  Where, Shift from North America opens it and steps to the United States.
  (Shift held with Tab is still Shift+Tab: only a Shift pressed and let go
  with nothing else counts as a step.)
- **Keyboard help** by the (i), only once a key has been pressed (a click
  hides it): "Tab next · Shift change · Enter pick". The heading hints from
  round 6 are gone.
Checked with real key presses (each step above) and by screenshot, light
and dark.

### Menu round 7 notes (Tyler, 2026-11-26)

- **Dropdown: Plain** (Boxed dropped, with its switch).
- **The notch where the divider met the outline:** the divider was the
  list's top edge in a lighter colour than its sides, and a browser cuts
  the corner between two border colours on a slant. Now the line over the
  options is the current pick's own bottom edge, in the outline's colour,
  and the list hangs below with no top edge: one colour, no notch. Checked
  at 10x.

### Menu: the right panel, round 8 (Tyler, 2026-11-26)

Tyler: the diagram is still interesting but too abstract; the box in the
annotated preview isn't wanted. "Move elements around" meant: take the
important visual signs and enlarge them in the middle, like a video
thumbnail that blows up parts of a screenshot so it scans at once, even if
it isn't exactly how the game looks.

Preview switch now: **Game, tuned | Thumbnail | Diagram** (Annotated is off
the switch; `?p=b` still shows it).
- **Thumbnail** (the default): the real map, close round the question; the
  question big at the top, centred; what makes the round different drawn
  big on the map (a large pointer on the place to click, a large pin, a
  dashed ring and crosshair for placing, showing the 75 km reach, bigger
  capital and city dots); the typing box big at the bottom ("then click
  where it is" under it for Capitals Hard); up to four large rule tags in
  the pixel face, only the ones that differ from the plainest round
  ("Borders" and "Only the latest coloured" are left out); the map's top
  and bottom fade into the paper behind the words, so there is no box.
  Flags: four big real flags in a row (the pointer on the one asked, one
  answered and faded) or one very big flag with the typing box.
- **Diagram:** the made-up map in the same frame and with the same big
  pointer, pin and ring, so the two differ only in what's underneath.
Checked by screenshot (every quiz, Easy to Hard, the US; light and dark).

### Menu: thumbnail tuning, round 9 (Tyler, 2026-11-26)

Tyler likes the Thumbnail best. Changes:
- **Typing caret:** a thin line before the placeholder, as in a real box
  (was a block).
- **Descriptions checked against the game's rules** (game.js `modeRules`,
  main.js for colours). Wrong before: Cities typed with no borders (Normal,
  Hard) colour nothing during the round (main.js `plainTyping`), but the
  preview showed the latest answer in green and no tag said so. Fixed.
- **One standard description:** the task in two short sentences ("A
  country is named. Click it on the map."), then the rules as tags, always
  in this order and wording: tries · borders · what's marked · spelling ·
  how near counts · colours. The thumbnail shows only the tags that differ
  from the plainest round (Borders, Capitals/Cities shown and Last answer
  only are left out); the (i) shows the task and every tag. Every
  combination now (World):

  | Round | Tags |
  |---|---|
  | Countries Click Easy | 3 tries · Borders · Answers stay |
  | Countries Click Normal | 2 tries · Borders · Last answer only |
  | Countries Click Hard | 2 tries · No borders · Near misses OK · Last answer fades |
  | Countries Type Easy | 2 tries · Borders · One typo OK · Last answer only |
  | Countries Type Normal | 2 tries · No borders · Exact spelling · No colours |
  | Countries Type Hard | 2 tries · No borders · Pin only · Exact spelling · Last answer fades |
  | Capitals Easy | 3 tries · Borders · Capitals shown · Answers stay |
  | Capitals Normal | 2 tries · Borders · Capitals shown · One typo OK · Last answer only |
  | Capitals Hard | 2 tries · Borders · No capitals · Exact spelling · Within 75 km · Last answer only |
  | Flags Click | 2 tries · Answers fade |
  | Flags Type | 2 tries · Exact spelling |
  | Cities Click Easy | 3 tries · Borders · Cities shown · Answers stay |
  | Cities Click Normal | 2 tries · No borders · Cities shown · Last answer only |
  | Cities Click Hard | 2 tries · No borders · No dots · Within 75 km · Last answer only |
  | Cities Type Easy | 2 tries · Borders · Cities shown · One typo OK · Last answer only |
  | Cities Type Normal | 2 tries · No borders · Cities shown · Exact spelling · No colours |
  | Cities Type Hard | 2 tries · No borders · Only its dot · Exact spelling · No colours |

- **Zoom** a little less deep (3x the country's box, was 2.2x; at least
  20° x 11°, the US 34° x 19°); **cities** framed wider (40° x 22°) so their
  dots don't look tiny on a big country; dots 2.6x / 3.6x (were 2.3 / 3.3).
- **Dot edges:** the asked dot's white edge looked thick because it grew
  with the dot (same proportion as in the game, but 5 px across on screen).
  Now the edges stay as thin on screen as in the game (about 1.2 px and 2.7
  px) while the dots grow.
- **Vignette on every side** (Tyler likes it: it says this isn't the game),
  stronger at the top and bottom behind the words; the top's flat band is
  gone.
- **Pointer modelled on Bibata Modern Classic**, the cursor theme in Tyler's
  Emacs (WSL Ubuntu, `bibata-cursor-theme`, GPL-3.0): a tailless rounded
  arrow, black with a white edge and a soft shadow. Our own path drawn after
  its shape; no file copied.
Checked by screenshot (Countries, Capitals, Cities, typing and clicking;
light and dark).

## Mode rules audit (2026-11-26)

The builder compared every quiz x Click/Type x Easy/Normal/Hard for rules
that looked like errors (list given to Tyler in conversation). Tyler's calls:

- **Type Easy is click Easy** (Countries and Cities): 3 tries (was 2),
  every answer stays coloured (was the latest only). Builder's call, to
  match click Easy: answered places are also locked, so naming one again
  says "X is already answered." and costs no try. One letter still
  forgiven. Capitals has no Type Easy (its Easy is a click round).
- **Capitals Normal: spelled right** (was one letter forgiven). Now only
  Type Easy forgives a letter, in every quiz.
- **Noted, not changed (item 9):** two near-miss distances on plain land.
  Countries Click Hard counts a click within 8 px of the asked country
  (`MODES.hard.bufferPx`); placing a city (Cities Click Hard) or a capital
  (Capitals Hard) counts within 75 km or 6 px, whichever is more
  (`PLACE`). One is about a shape's edge and the other about a point, so
  they may stay apart; listed under "Waiting on Tyler".
- **Built (items 1-6, Tyler: "build it"):**
  - **One colour ladder in every quiz:** Easy keeps every answer, Normal
    the latest, Hard on plain land the latest until it fades (3 s). Typing
    Normal (Countries, Cities) used to colour nothing during the round, a
    rule left over from round 2's pin mode; the asked country is already
    shown filled, so colouring it afterwards shows nothing new.
  - **The fade for every Hard without borders:** Cities Click Hard and
    Type Hard too (the dot fades out, `.point.faded`), so the last city is
    no landmark for the next. Capitals Hard keeps its borders and colours.
  - **A green ring in Hard wherever the answer is a point:** Cities Type
    Hard gains one (the pin, Cities Click Hard and placing had one).
  - **Placing in a panel or inset** counts as near as on the main map
    (75 km or 6 px); the islands' 14 px floor is only for hitting islands.
  - **Zoom in every mode and region** (Tyler changed item 6: "no real
    downside"). Typing rounds still go back to the whole region for each
    question; click rounds keep the player's zoom.
  237 browser tests pass. The menu sketch's tags follow ("No colours" is
  gone).

The menu sketch's tags read game.js, so they follow (Countries Type Easy:
3 tries · Borders · One typo OK · Answers stay; Capitals Normal: Exact
spelling; Cities Type Easy: 3 tries · ... · Answers stay). 234 browser
tests pass.

### Menu: thumbnail, round 10 (Tyler, 2026-11-26)

- **No fade at the sides**: the map runs into the paper at the top and
  bottom only, behind the words.
- **The pointer beside the example, the example hovered** as in the game:
  the country one step lighter (the game's hover colour; none on Hard's
  plain land, as in play), the pointer's tip inside it but off towards its
  lower right instead of on its middle. Cities: the dot grows in its hover
  colour, the pointer just beside it. Capitals Easy: the country hovered and
  its capital's dot grown. Flags: the flag edged in ink.
- **Flags Click: four flags in a 2 x 2 square.**
- **Hard: the latest answer mostly faded** (28% strength), for "Last answer
  fades" (the same in the diagram).
- **Capitals Hard: "Name the capital, then place it"** at the top; nothing
  under the typing box.
- **"No colours"**: it meant typing rounds with no borders colouring nothing
  until the end. Another session has since changed the game so every round
  colours its answers (one ladder: Easy keeps them, Hard fades the latest,
  the rest show the latest), and removed the tag from the sketch.
- **Cursors** (switch "Cursor"), each our own path: Rounded (after Bibata
  Modern, Tyler's Emacs cursor), Sharp (after Bibata Original, also
  installed), Classic (an arrow with a tail, after Adwaita / Breeze),
  Outline (paper inside an ink line, the notebook's line art), Pixel (a 1-bit
  arrow on a pixel grid, like the pixel numbers).
Checked by screenshot (Countries Normal and Hard, Capitals Easy and Hard,
Cities, Flags; dark) before the browser pane was hidden; the five cursors
are not yet checked by eye.

### Menu sketch follows the mode audit (2026-11-26)

The sketch's tags read game.js, so the audit's rules came through by
themselves; its preview drawing had three rules of its own, now in line:
every round colours its answers (the diagram had kept Type Normal blank);
Cities Easy locks its answered dots; Cities Hard (Click and Type) draws
every dot, hidden until answered, so the last answer shows faded, as in
play. Checked by script, every quiz x mode (tags, which places are
coloured, locked, faded, which dots show):

  | Round | Tags |
  |---|---|
  | Countries Click Easy | 3 tries · Borders · Answers stay |
  | Countries Click Normal | 2 tries · Borders · Last answer only |
  | Countries Click Hard | 2 tries · No borders · Near misses OK · Last answer fades |
  | Countries Type Easy | 3 tries · Borders · One typo OK · Answers stay |
  | Countries Type Normal | 2 tries · No borders · Exact spelling · Last answer only |
  | Countries Type Hard | 2 tries · No borders · Pin only · Exact spelling · Last answer fades |
  | Capitals Easy | 3 tries · Borders · Capitals shown · Answers stay |
  | Capitals Normal | 2 tries · Borders · Capitals shown · Exact spelling · Last answer only |
  | Capitals Hard | 2 tries · Borders · No capitals · Exact spelling · Within 75 km · Last answer only |
  | Flags Click | 2 tries · Answers fade |
  | Flags Type | 2 tries · Exact spelling |
  | Cities Click Easy | 3 tries · Borders · Cities shown · Answers stay |
  | Cities Click Normal | 2 tries · No borders · Cities shown · Last answer only |
  | Cities Click Hard | 2 tries · No borders · No dots · Within 75 km · Last answer fades |
  | Cities Type Easy | 3 tries · Borders · Cities shown · One typo OK · Answers stay |
  | Cities Type Normal | 2 tries · No borders · Cities shown · Exact spelling · Last answer only |
  | Cities Type Hard | 2 tries · No borders · Only its dot · Exact spelling · Last answer fades |

## Flags Click: 2 tries (Tyler, 2026-11-26)

Was 3 (Seterra's). Now every Flags round has 2 tries; answered flags still
fade and can't be clicked again (`FLAG_GRID` in game.js).

### Menu sketch: Flags 2 tries, one cursor (Tyler, 2026-11-26)

- **Flags Click is 2 tries** (Tyler changed the game, commit 1ac7b07). The
  sketch's tags read game.js, so they say "2 tries · Answers fade"; the
  tables above say 3 and are out of date on that line.
- **Cursor: the rounded one** (after Bibata Modern), a little smaller (0.8x)
  and a little rounder (thicker round-joined strokes). The other four looks
  and their switch are gone. The tip stays where it was (Tyler: keep it):
  the arrow shrinks about its tip, and the thicker edge reaches past it by
  about the same 3.5 px on screen as before.

## Menu built into the game (Tyler, 2026-11-26)

Tyler: "build the menu into the real game." The sketch's design as it
stood (`sketch/menu.html`, now frozen), in `src/menu.js` and
`src/menu.css`; the old panel and its code (Map / Quiz / Question / Mode
rows, the mode sentences) are gone.
- **Layout:** the menu is a column on the left of the map (like the end
  screen); the round's map, its degrees, panels and question are hidden
  while it's up, and the thumbnail preview draws on its own maps
  (`#menu-preview`, one per map set, made when first needed). Island panels
  and the US insets aren't shown on the menu.
- **Where across sets:** World's regions, with each set that sits inside
  one (`SETS` `under`, sets.js) one level down: the United States under
  North America. The other set loads behind the menu, so picking the
  United States on the World page (or a World region on the US page) is
  only a choice and the preview follows; **Play** then reloads the page with
  that set and `?play=<scope>`, which starts the round (after the clicks are
  saved; `playElsewhere`, main.js). Stats opens on the picked set.
- **Remembered:** the quiz, question type and mode as before; Where too
  (`atlas-cognita.where`, "set:scope"). The page's set is the one last
  played.
- **Keyboard:** Tyler's scheme, now in the working agreement (AGENTS.md).
- **Builder's calls:** Play has the focus when the menu opens (was the last
  region); Esc on the menu closes the dropdown or Settings, else goes back to
  a section's pick; a quiz the picked place doesn't have (Cities for the
  United States) is greyed out, and picking such a place falls back to its
  places.
- **Fixed while building:** the preview's redraw after a resize could run
  just after a round started and undo the round's map settings (Hard's plain
  land, typing mode); it now draws only while the menu is up.
242 browser tests pass (the menu tests rewritten for the new column, four
new: layout, the tree and the other set, the keyboard, Play). Checked by
script; the browser pane was hidden, so not yet by eye in the game.

## Pause tracking (Tyler, 2026-11-26)

Tyler: "add a setting to allow you to pause tracking". A toggle in the
menu's Settings, under its own heading **Tracking**: "Pause tracking"
(`trackingPaused` in settings.js, off by default; sets
`data-tracking="paused"` on `<html>`, which nothing styles yet).

- While it's on, no round writes to the log (main.js `unsaved(layer)`:
  a paused layer, or tracking paused; `save` checks it for every line,
  undo lines too). Rounds play as usual.
- It shows: the menu's note says "Tracking is paused: rounds aren't saved."
  (in place of the per-quiz "not saved yet" note), and the round's mode tag
  ends "· not saved", as for the paused quizzes.
- Remembered in the browser like the other settings, so it stays on after
  a reload until turned off. The menu note is the reminder.
- Settings are only on the menu, so a round is saved or not as a whole.
- "Today" (`first_today`) still counts this session's asks in a paused
  round, as it does for the paused quizzes.

Placeholders (Tyler's call): the wording ("Tracking", "Pause tracking",
the menu note), and whether it should be remembered or reset each time the
game opens.

## Home page, sketched (Tyler, 2026-11-26; waiting on Tyler)

Tyler: a home page, a hub for playing, settings and stats; looking cool
in the site's look comes first; a very small credit to Tyler and Claude
and a link to the GitHub repo; three very different options in a test
window, with switching as unobtrusive as possible.

`sketch/home.html?v=a|b|c` (+ home.js, home.css). The switches are the
speck in the top-right corner (hover: version and theme) or keys 1 2 3
and T. All three use real data (the world set and the log the server
reads) and the game's own settings (saved; a change shows in the game).
Play goes to the menu (index.html), Stats to stats.html.

- **A · Plate.** The world fills the window, drifting slowly sideways
  (Equal Earth, about 1.2° a second), with the game's degrees on the
  edges. Title big at the bottom left, three entries under it (01 Play,
  02 Stats, 03 Settings); hovering one previews it on the map: Stats
  fills the countries in Recall colours, Play tints the region last
  picked on the menu blue. Top right, today's count in the progress
  number's font, first try lately and the streak. A bar at the bottom:
  lat/long and country under the mouse, the credit.
- **B · Contents.** An atlas's front page on ruled paper: a line globe
  (orthographic, a degree ring round it) turning on the left, drag to
  turn it; on the right the title and a table of contents (I Play, II
  Stats, III Settings, dot leaders, page numbers). Settings opens inside
  the contents. A small ledger (today, streak, days played, since) and a
  colophon with the credit. Hover previews as in A (Play turns the globe
  to the region last picked).
- **C · Specimens.** Every country as its own silhouette in a grid,
  coloured by its first-try rate (grey: not asked yet), grouped by region;
  each region's label cell plays that region (`index.html?play=`). The
  hub cells sit at the start of the grid (title with key and a readout of
  the country under the mouse, Play, first try, today, Settings) and the
  credit at the end. The cells are sized so the whole grid fits the window.

Placeholders: every word (the credit "Made by Tyler & Claude", "A
geography notebook", "Plate I · The world · Equal Earth", the hints), and
the GitHub link: there is no remote, so it points at github.com
(`REPO_URL` in sketch/home.js). Not decided: whether the game opens on
the home page, and how the menu gets back to it.

### Home page, round 2 (Tyler, 2026-11-26)

Tyler picked **A, Plate**, with notes: the map still; a fourth entry,
**Info** (about the game: a summary, the map projection, data sources and
so on), and the credit moved there; no caption on each entry; the entries
moved up, away from the bottom; a version with capitals and/or cities on
the map; no line above the title; Tab must work on the options; in place
of the first-try rate, days played and every ask in all.

Built. Round 1 (all three looks) is frozen at `sketch/home-round1.html`.
`sketch/home.html` is the Plate only:

- The map is still: Equal Earth centred on 10°E (the World scope's
  centre), the whole world in the window. It doesn't fill every window,
  so the degrees sit on the map's own edge (latitudes at each parallel's
  left end, longitudes under its flat bottom), never behind the title or
  the entries.
- The title and four entries (01 Play, 02 Stats, 03 Settings, 04 Info)
  sit at least 72 px (or 11% of the height) from the bottom; no hints, no
  caption above the title. Hover or Tab onto an entry still previews it
  (Stats: Recall colours; Play: the region last picked).
- Top right: today's count big, then the streak, days played and asks in
  all (every quiz).
- Keyboard: Tab goes Play, Stats, Settings, (the settings, when open),
  Info. Enter or Space on Settings opens it with the focus on the theme;
  Esc closes it and goes back to Settings.
- Dots, on the corner switch (keys 1-4, `?dots=`): none, capitals (every
  capital, the six countries with several have several), cities (the 75),
  or both (a city that's also a capital once). The game's dot look; the
  one under the mouse grows and is named at the bottom right.
- The lat/long readout and country moved to the bottom right (there's no
  bar now the credit has gone to Info).

`sketch/info.html` (+ info.js): back to Home, then sections Quizzes, How
it plays, The map (Equal Earth with circles of equal size on the ground,
drawn from the real shapes), Data, Built with, Your data, Credit. The
numbers are counted from the data. Every sentence is the builder's
placeholder.

## Warm colours, sketched (Tyler, 2026-11-26; waiting on Tyler)

Tyler: a warm colour scheme, light first, "a softer more yellow paper
look"; not to be implemented until he has approved and tested the colours.
(This revisits round 5's "no to the yellow paper" and round 6's "greys
should be neutral": his call.)

`sketch/warm.html` (+ warm.js, warm.css): a still round screen (Europe,
the game's own app.css and map) with every outcome on it (first try, 2nd
and 3rd try, missed, the revealed answer), switchable to Hard's plain land,
the end column, city dots and gaps instead of outlines. A scheme swaps only
the palette's raw colours (the `--grey-*` names, `--white`, and the answer
hues in tokens.css), so every role, setting and Hard's plain map behave as
in the game; implementing one later is a palette change. Swatches with hex
values in the corner box (H hides it; keys 1-5 pick the paper).

Builder's schemes, made in OKLCH (one hue per scheme, paper and land at the
game's lightness, ink a warm brown-black instead of grey):
- **A Cream**: barely yellow, warm white (paper `#f8f4e8`, land `#e8e3d4`).
- **B Manila**: soft yellow, about twice A (paper `#f8f1db`, land `#eae0c4`).
- **C Butter**: clearly yellow, a little greener (paper `#f9f1ce`, land `#eae1b3`).
- **D Old atlas**: B's paper with ochre land, sepia ink (land `#f2ddb9`).
- Answer hues: **Radix** (now), **Warm** (green `#5d9847`, red `#d0513b`,
  blue `#2b74bd`), **Earthy** (`#6d8c4d`, `#b85637`, `#37719f`). The 2nd and
  3rd try reds follow the red, as in the game.

Not sketched yet: dark mode, the stats page's Excel scale, muted colours.
Checked by screenshot at 1360 x 820.

Tyler's verdict (2026-11-26): **Old atlas** is his favourite paper;
answer hues stay **Radix** (as now). Still a sketch: not in the game until he has tested
and approved the colours.

### Home page, round 3 (Tyler, 2026-11-26)

Tyler's notes on round 2: the bar back at the bottom, empty but for the
lat/long readout; the entries down a very little; the map zoomed in as
far as it was while it drifted, placed so the open Pacific on both sides
goes (small island countries may go too); a version where hovering Play
shows every region that can be played, each its own, all at once; keys
1-4 pick the entry with that number; no streak at the top right; for now
no capitals or cities.

Built (`sketch/home.html`):

- The bar (42 px, as in the game) holds only the lat/long under the mouse.
  The country under the mouse still lights up on the map.
- Zoom: round 1's (the world's height fills the map, poles cut a little).
  Placing it is the builder's rule: of the turns from 40°W to 40°E, the one
  that leaves the least big land (pieces over about 40,000 km²) off the
  sides, then the most even. At 1360 × 800 that is 28°E: the window loses
  open Pacific and the west of Alaska; Japan and New Zealand stay.
- Entries: about 6 px lower at 800 px tall (42 px bar + max(32 px, 5vh)).
- Keys 1-4 pick Play, Stats, Settings, Info as a click would (3 opens
  Settings with the focus on the theme). The menu and end screen still
  have no keys; this page is the exception Tyler asked for.
- Top right: today's count, days played, asked in all.
- Hovering (or focusing) Play: **every region** in its own colour with its
  name (`?play=regions`, the default), or the region last picked
  (`?play=last`, round 2's), on the corner switch. The colours avoid the
  answers' green and reds and the blue. Russia is Europe in the game's data,
  so it shows in Europe's colour; the United States has no colour of its
  own (it is North America's).
- Dots: none by default; the switch stays in the corner.

Placeholders: the region colours, the label spots (`LABEL_AT`), the
centring rule.

### Home page, round 4 (Tyler, 2026-11-26)

Tyler kept the every-region Play preview. Notes: the map a little zoomed
out and lower, so it doesn't reach the top of the window, and centred a
little further west; the back arrow on Info felt out of place; no region
names on Play's preview; a shorter "Latitude/longitude lines".

- The bar is the game's height (42 px, border included; measured in a
  round), as it was in round 3.
- Map: 0.97 × the zoom that fills the map's height (was 1.04), the top of
  the world 26 px below the window's top, the south running off the
  bottom; turned 8° west of the least-land-cut turn (20°E at 1360 × 800, was
  28°E), so Alaska is whole. `MAP_ZOOM`, `MAP_TOP_GAP`, `MAP_WEST_NUDGE` in
  sketch/home.js.
- Play's preview: the regions' colours only, no names.
- Info: "Home", a plain button like the stats page's "Menu", in place of
  "← Home".
- "Lat/long lines" in Settings, here and in the game's menu (index.html),
  so it fits on one line.

Same day, Info: no summary under the title, no "How it plays" section,
and the text column moved left (labels 130 px wide with a 24 px gap, was
180 + 32). Sections now: Quizzes, The map, Data, Built with, Your data,
Credit.

## Warm theme built (Tyler, 2026-11-26)

Tyler: "add this as a new theme option, not replace the current one. Call
it warm." Settings > Theme is now Auto | Light | Dark | **Warm**.

- `data-theme="warm"` (settings.js `THEMES`, remembered like the others).
  It is a light theme whatever Windows says: the dark block's "follow
  Windows" rule skips it.
- tokens.css: the Old atlas colours as palette names (`--atlas-*`), and a
  roles block for Warm that sets the same roles as Notebook light. The dots'
  white and near-black, the reveal outline and the marks on colour (`--on-answer`,
  `--on-look-here`) use the warm white and near-black, as in the sketch.
  Answers stay Radix; Muted colours, outlines off, lat/long off and Hard's
  plain map work on it unchanged.
- The stats page and the home sketch follow it (the home sketch's Settings
  gained the button too). The stats page's Recall scale (Excel colours) is
  unchanged.
- Light and Dark are untouched.

## Home page built (Tyler, 2026-11-26)

Tyler: "build the home page into the game". From `sketch/home.html` round
4 (now frozen, with `sketch/info.html`):

- `home.html` + `src/home.js` + `src/home.css`: the page. The server's `/`
  is now the home page (`tools/serve.py` `home_at_root`), so play.bat and
  the shortcuts open on it; the menu is still `index.html`. A server
  started before this change has the old list of files: close the
  "Atlas Cognita server" window and run play.bat again.
- `info.html` + `src/info.js`: the Info page; its "Home" button goes back.
- The sketch's switches are gone: no dots, Play always shows every region
  (`--region-*` colours, now in tokens.css), no T key. Keys 1-4 stay.
- The menu has **Home** before Stats and Settings (`#menu-home`; main.js
  `openHome` waits for clicks to be saved, as Stats does). The stats page's
  "Menu" and the end screen's "Menu" still go to the menu.
- Tests: a "home page" group (entries, numbers, the bar, the mouse through
  the title, keys 3/Esc and the Tab order, the settings saved, Info's
  numbers, the menu's Home), home.css in the named-values check, and a
  server test that `/` is the home page.

Placeholders as before: Info's wording and the GitHub link (no remote).

## US map: neighbours are backdrop only (Tyler, 2026-11-27)

Tyler could click Canada in a US states round (it counted as a wrong click,
as a World territory does). The countries around the US (Canada, Mexico,
the Caribbean, ...) are now `"backdrop": true` in `data/sets/us/places.json`
(tools/build_us.py, rebuilt; nothing else in the data changed). map.js
treats a click on a backdrop place as a click on the sea (`idOf`), Hard's
buffer never reaches one (`nearest`), panels and insets do the same, and
the cursor stays an arrow over them (`.place.backdrop`). World territories
are unchanged: a click on one is still a wrong click.

## Stats page: Type answers and dropdowns (Tyler, 2026-11-27)

Tyler: make the stats page show all of the data, easy parts first; the
first is typing mode for countries. Also dropdowns in the menu's style for
the views and for What, and the filter and the region "in the design
language of the dropdown". No "First ask of the day" filter.

Built:

- **Click | Type** beside What, at the top of the column. Type shows only
  typed answers about countries (qtype `name`), Click only clicked ones; the
  two were not pooled at first (later the same day both can be on: see
  the end of this section).
  The choice is remembered with the rest of the page's state (`qtype`).
  history.js already read typed answers; nothing there changed. Words that
  said "click" follow the switch: "typed instead", "the right answer",
  "the first try"; a typed word that named no place is shown in quotes in a
  place's list of asks, and a forgiven typo is noted.
- **What** is a dropdown (Countries / Capitals / Flags / Cities, those the
  set has). Only Countries can be picked; the others are greyed out with
  "Not on the stats page yet" (`STATS_LAYERS` in stats-page.js).
- **The view** (Recall, Speed, Mix-ups, Times asked) is a dropdown, beside
  **the region**, a dropdown too. The region's big title and the globe
  button are gone (the dropdown says the region).
- **Filters** is a full-width dropdown under them: its trigger says what's
  shown ("All time · all modes"), in blue when it narrows anything; its list
  has Time and Modes, stays open while picking, and shuts on a click
  outside, Esc or Tab out. A day picked on the calendar shows as "Only 26
  Nov" at the top of Time; any time clears it. The blue line under the
  title is gone (the trigger says it).
- **First ask of the day** is off the page. `applyFilter` still takes
  `firstOfDay` (the Stage 3 tracker may want it); a remembered `firstOfDay`
  is dropped.
- The dropdown's look (`.dd`) moved from menu.css to app.css so both pages
  share it; the stats column's are a little smaller (13 px). The chevron is
  `CHEVRON` in ui.js. Keys as on the rest of the page: Tab, Enter or Space,
  plus Up / Down inside an open list and Esc to shut it.
- `tools/check_stats.py` takes `--qtype name` and `--set world`; on Tyler's
  log (copy) the typed numbers match the page: 1,793 asks, 1,433 first
  tries, the same results and per-mode split.

### Round 2: closer to the old column (Tyler, 2026-11-27)

Tyler: keep it like the previous stats page. The bar where the view tabs
were holds two dropdowns, What and the view (Recall, Speed, ...). Under it,
the region's name with the globe and filter buttons, looking as they used
to. Click and Type are options in the filter list.

Built: the bar has What and the view side by side (12 px). The title and
the two icon buttons are back as they were; the title or the globe opens
the regions, the filter button the filters, each as a list in the
dropdown's style hanging under that row (over the column, not pushing it
down). The filter list has Question (Click, Type), Time and Modes, and
stays open while picking. The blue line under the title is back and says
what's narrowed, now including "Typed answers" (Click is the default, so
it isn't named); the filter icon turns blue with it.

Then (same day, Tyler): a clock button between the globe and the filter,
holding the time (All time ... Today, and a day picked on the calendar).
The filter list keeps Question and Modes. The clock turns blue when the
time is narrowed, the filter when Type or fewer modes are picked; the blue
line under the title names both.

And: Click and Type can be on together (Tyler), ticks like the modes (one
at least). Both on pools the answers ("Clicked and typed answers" under
the title, "clicked or typed" in the wording; a place's list of asks says
Click or Type for each). State `qtypes` (an old remembered `qtype` is read
as one); `applyFilter`'s `qtype` takes an array.

A fresh start (Tyler, same day): Recall, the whole map (World; All states
for the US), all time, Click and Type, Easy and Normal but not Hard
(`DEFAULT_STATE` in stats-page.js). The blue line under the title and the
blue icons now mean "not the fresh start", so at the defaults nothing is
blue; with all three modes on it says "All modes". What was already
remembered in a browser stays as it was.

## Stats page: the United States, and Rolling Recall by country (Tyler, 2026-11-27)

Tyler: add the United States; its numbers must not count in North
America's or World's. The US states' page is reached only from World's
region list, where North America has the same small folder as the menu's
Where, with United States inside. And Rolling Recall: in a region, lines for
its countries, as World has lines for its regions; 40 lines is too many, so
the 4 best and 4 worst countries and one line for the rest, named "..." at
the right. The graph taller, and its scale starting a little under the
lowest value shown.

Built:

- **Opens on World.** The stats page reads only its own address (`?set=`),
  not the set the menu last played; the menu's Stats button opens plain
  `stats.html`, and the page's Menu button goes back to plain `index.html`.
- **Region list as a tree.** World's regions, with North America a folder
  (chevron after the name; a click on the chevron opens or shuts it, Right
  and Left too; open when the pick is inside). United States is one level
  down. Picking it reloads the page on the US set (`geoStats.openSet`),
  carrying the view, time, Click | Type and modes; the title says "United
  States". On the US page the same list leads back to World's regions.
  The US states' answers are their own map set (`set: "us"` in the log), so
  they were never in World's or North America's numbers, and still aren't.
- **Rolling Recall** (on the Time screen for Recall): 420 px tall (was 280).
  A scope with several regions (World; the US's four) keeps a faint line per
  region. A one-region scope draws its 4 best and 4 worst places by Recall
  (of those asked 10 times or more; all of them when 8 or fewer) and one
  line for every other place together, labelled "..." (its tooltip says
  "Other countries"). The scale starts at the tenth under the lowest value
  of any line shown, less 5 points, and has a line every 10%.
- **Seen on Tyler's log (copy):** World's scale starts at 30%. In each
  region it still starts at 0%, because a bottom-4 country's line (on its
  few asks, about 7 at a time) really does go that low: Latvia's starts at
  about 14% in Europe. Open: whether the scale should follow the region's
  own line instead and let low country lines run off the bottom, or the
  country lines should be smoother.

### Rolling charts, round 2 (Tyler, 2026-11-27)

- **Hovering a name** at the right of Rolling Recall lights its line (ink,
  thicker, brought to the front) and its leader; "..." also shows "Other
  countries" in a tip.
- **The flat lines at 100%** were right: with the fresh start's filter
  (Easy and Normal), Europe's best places really were never missed (Russia
  16 of 16, Italy 15 of 15, the United Kingdom 15 of 15, Austria 14 of 14).
  Their misses were all in Hard (Russia, Italy: a 2nd try in Type Hard;
  Austria: two misses, a skip and two mix-ups in Hard). Several places tie
  at 100%, so the top 4 are those asked most among them.
- **Rolling median time** (the Time screen for Speed) is now the same chart
  as Rolling Recall: 420 px tall, the region or place lines (4 fastest, 4
  slowest by median time, "..." for the rest), hover and focus. It's
  drawn by stats-page.js `renderRolling` (the view picks Recall or time);
  stats-layout.js's own speed chart is gone. Its scale starts at 0 and
  stops at the whole second over the highest line plus 10% (5 s steps
  over 20 s).

## Pin gap back to 75 km (Tyler, 2026-11-27)

- **Typing Hard's pins are at least 75 km from every other place again**
  (`MIN_KM` in build_pins.py; was 50 since 2026-11-21, 75 before that).
  Pins rebuilt for World and the US.
- **More fixed pins** (no spot 75 km from every other place, so one pin at
  the most open spot, the same every time): World 35 (was 16; new: Rwanda,
  Lebanon, Moldova, Dominica, Togo, Antigua and Barbuda, Eswatini, Saint
  Lucia, Armenia, Equatorial Guinea, North Macedonia, Belgium, Burundi,
  Djibouti, Saint Vincent and the Grenadines, Switzerland, Kuwait,
  Slovakia, Bhutan), US 7 (was 3; new: Vermont, Maryland, Connecticut,
  New Hampshire).

### Rolling charts, round 3 (Tyler, 2026-11-27)

- A hovered name's line is **blue** (it was ink, white on the dark theme).
- **Places never missed** (100% here, asked 10 times or more) are one line,
  labelled "..." like the rest; hovering it says "11 countries at 100%".
  The 4 best lines are the best of the others. The other "..." says how many
  it holds ("26 other countries"). Recall only; Speed has no "perfect".
- **Why a place's line moves in even steps** (Tyler asked about Uganda):
  a place's line is its Recall over its last few asks, and the window is
  half its asks (5 to 40: `rollingWindow(n, 40)`). Uganda asked 16 times
  (Easy and Normal) has a window of 8, so its value is always some number of
  8 (12.5% steps); asked 20 times, of 10 (10% steps). The steps are real
  values on a short window, not rounding.

### Rolling windows grow, then roll (Tyler, 2026-11-27)

Tyler's rule, replacing "half the asks": a line starts at the 5th ask with
all 5, adds a point with each new ask over all of them so far (6, 7, ...)
until its window is full, then rolls. Windows: 200 for the whole selection,
40 for a region's or a place's line. Same for the median time (counting
right answers). `stats.js` `rolling(list, w)` and `rollingMedian(list, w)`
(`ROLL_FROM` = 5); each point carries `c`, how many it's over (the readout
says "last 23 asks"). Unlike the old rule, a point never changes when more
asks come; the first points rest on few asks, so they jump more.
`rollingWindow` stays for the frozen sketches only.

## Type Hard fades sooner (Tyler, 2026-11-27)

- **In typing rounds the latest answer starts to fade after 1.5 s** (was
  3 s; `FADE_MS.typed` in main.js). Countries and Cities Type Hard both.
  Click Hard keeps 3 s (`FADE_MS.locate`). The fade itself still takes 1 s
  (app.css `.faded`).

Then (Tyler asked why Hard had no faint lines): a region's or a place's
line needed 10 asks, and in Hard no country had 10 yet (at most 9 in
Europe, 4 in Africa). Now a line, the 4 best / 4 worst and the "never
missed" group need 5 (`ROLL_FROM`), where a line starts anyway. Africa in
Hard still has none (no country asked 5 times there yet).

**By mode** in the column moved up: under Over time (Recall, Speed), first
otherwise, above the regions and places lists (Tyler).

Then (Tyler): **no blue line under the title** spelling out the filters
(`#col-on` is gone; the clock and filter icons still turn blue, and their
tooltips name the settings; a day picked on the calendar is cleared from
the clock's list or by clicking the day again). The column's small graph
for Speed has **whole seconds** on its scale (0, 2, 4, 6 s), and its
caption keeps the value on one line ("... over 200 right answers: 3.7 s").

Then (Tyler: today's play didn't show; it was all Type Hard, which the
fresh start's Easy + Normal hides): the Time screen's **calendar greys in a
day played only in modes or answers the filters hide**, with "nothing in
these filters · 300 more in modes or answers not shown" on hover (not
clickable, as an empty day). The **home page** says "N total asks" (was
"asked in all").

Also seen: Home on the menu gave a 404 because Tyler's server on 5180 was
started before home.html existed (serve.py's PUBLIC list is read at start);
restarting it (close the server window, run play.bat) fixes it.

Then (Tyler): the menu's **title "Atlas Cognita" goes to the home page**
(by mouse; the same as Home, after saving), and the **mix-up grid** in
Tables is gone: Mix-ups is the list by country, shown open (it was folded
under the grid).

Then (Tyler): **the blue line is back**, under the "N asks · Recall X%"
line instead of the title. It always says Click / Type and the modes
("Click/Type · Easy/Normal"), and the time only when it isn't all time
("· Last month", "· Only 26 Nov"). Each part opens its list: Click / Type
and the modes the filters, the time the clock's (`choiceLine` in
stats-layout.js). Hidden while a place is picked, like the rest of that
block.

Then (Tyler): a day played only in hidden modes or answers is a **lighter
grey** of its own (`.tc.played-hidden`: the mid ink mixed 35% into the
empty day's colour). The grey it had (`--no-data`) is darker than an empty
day on the dark theme and about the same as one on the light theme.

Then (Tyler): the rolling charts' main line is drawn **in steps** like the
faint lines (a value holds until the next ask moves it), not joined by
slopes; the column's small Over time line too. With the growing window the
joined line looked like a smooth curve.

Then (Tyler): **back to joined** (sloped) main lines: steps looked better on
little data, but he mostly looks at lots of data, where joined reads
better. The faint lines still step. The hidden-play grey is fainter (16%
of the mid ink, was 35%).

## Stats page: Capitals and Cities (Tyler, 2026-11-27)

Tyler: add Capitals and Cities to the stats page, with Countries as the
model. The builder listed the places where they differ and a call for each;
Tyler's answers, then what was built.

Tyler's calls:
- **Capitals on the map:** each country filled with its capitals pooled,
  and every capital's dot coloured too, by its own numbers (so South
  Africa's three dots can differ from each other and from the country).
- **Cities' mix-ups:** another city's dot clicked, another city typed, or a
  Click Hard click landing within reach of another city. The right city
  with the wrong country is a wrong answer, not a mix-up.
- **Capitals Hard counts once:** naming and placing are one question.
- **A quiz a region doesn't have** (Cities on the US states) is greyed on
  the What list but can still be clicked; the click goes to a region that
  has it.
- Builder's other calls, not objected to: saving Capitals and Cities
  starts now (Flags stay unsaved); Speed in Capitals Hard times the name
  only; capitals' mix-ups are between countries; no new view for
  distances (they show in a place's list of asks).

Built:
- **The log.** `capital` and `city` answers are saved (`PAUSED_LAYERS` is
  Flags only). A capitals line about a country with several capitals says
  which capital its question ended up about (`capital`: e.g.
  `"ZAF~cape-town"`), since Normal and Hard name them in any order. A
  placing click stays a `place` line.
- **The reader** (history.js) folds a `place` line into its question:
  named right and placed within reach keeps the name's result; too far or
  skipped is a miss; no place line yet is "left". An ask gets `placed`,
  `placeAt`, `placeMs`; Speed (`correctMs`) is the time to the right name,
  and none for a question that failed at placing. A capitals ask is counted
  under the capital named (`target` = the line's `capital`, else its slot).
  Capitals' in-round mix-ups match by country (`answerOf`).
- **The page.** What: Countries, Capitals, Cities (Flags greyed, "Not on the
  stats page yet"). Capitals: countries filled with their capitals pooled,
  each capital a dot of its own (`pt:` ids on the map, so a dot and its
  country colour apart), one colour scale over both; a click on a dot picks
  that capital, on a country its first capital; the tip over a country with
  several lists each. Mix-up lines join capitals; names are the capital's
  ("Kampala", or "Kampala (Uganda)" for what was clicked instead; the
  country's own name when it has several). Capitals have no Click | Type in
  the filters (the mode decides it). Cities: the land is plain and can't be
  picked; the dots are coloured, at the game's hovered size. Lists say
  "capitals" / "cities" for the places. A place's list of asks gives
  distances: "2,017 km off" for a Cities Click Hard click, "placed 120 km
  off" or "not placed" for Capitals Hard.
- **Elsewhere.** On the US states, Cities is greyed but opens World's North
  America on Cities. In Cities, the region tree's United States is greyed
  and opens on its Countries (States). The Time calendar's lighter grey now
  also counts days played only in other quizzes.
- `tools/check_stats.py --layer capital|city --qtype all` cross-checks:
  on the scratch log the page and the checker agree for Capitals (18 asks,
  11 first tries), Cities (26, 17) and Countries (2492, 1249). The checker
  now counts a mix-up once per question, like the page.

Placeholders (Waiting on Tyler): the words above; capitals' dots at the
resting size (a single capital's dot has its country's colour, so it shows
mostly as its ring); the close-up panels (Rome, Kinshasa) shown as in the
game.

### The menu greys the same way; a stats playground (Tyler, 2026-11-27)

- **Game menu, like the stats page:** a quiz the picked place lacks (Cities
  with the United States picked) is greyed but can be picked; it moves
  Where to a place that has it (World's North America). A place without the
  quiz picked (the United States, in Cities) is greyed too; picking it
  switches the quiz to its Countries (States). Rows still loading stay off.
- **Stats playground** (`sketch/playground.html`, Tyler: "I don't have any
  of my own data"): the real stats page in a frame on made-up play, with
  switches for the map (World, US states), how many days (30, 90, 365), how
  good the made-up player is (Learning, Middling, Good) and New data (a new
  seed). `stats.html?fake` (with `seed`, `days`, `skill`) never reads the
  log, shows a "Made-up data" badge, and remembers its picks under its own
  keys (`atlas-cognita.stats.fake`, ...). The made-up play is
  `src/fake-log.js`: real log lines (every quiz the set has, every mode and
  question type, Capitals Hard's placing, several capitals named in any
  order, Cities Hard's spots), each target with a knack that grows with
  practice, and wrong answers mostly its nearest neighbour, so mix-up
  patterns show.

### Capitals' close-up panels removed (Tyler, 2026-11-27)

Tyler, seeing them on the stats playground: the close-ups (Rome and the
Vatican, Kinshasa and Brazzaville, Jerusalem and Ramallah; World had all
three) are useless, because unlike an island panel nothing in them is
enlarged and easier to see. Removed from the game and the stats page
(`layerPanels` is gone from layout.js; capitals rounds keep the region's
island panels). The underlying problem stays: on the World map a capital's
dot (about 8 px) covers some 230 km, and 70 pairs of capitals are closer
than that; 7 pairs are under 20 km (Jerusalem / East Jerusalem 3 km, Rome /
Vatican 4, Kinshasa / Brazzaville 9, Kotte / Colombo 11, Ramallah / East
Jerusalem 13, Jerusalem / Ramallah 14, Mbabane / Lobamba 18), so they
overlap even on a region's map. Options put to Tyler: see the next entry
once he picks.

### Touching dots spread apart (Tyler, 2026-11-27: option A)

Options were A spread touching dots apart, B split dots for one country's
capitals, C a magnifier, D nothing new; Tyler picked A.

- **map.js `spreadPoints`:** points (capitals, cities) closer than
  `MAP_SETTINGS.pointSpreadPx` (8 px; a resting dot is about 7) on screen are
  pushed apart along the line between them, half each, until none touch; two
  on one spot part in a direction fixed by their ids. Only touching dots move,
  only as far as they must. Worked out again on every redraw (zoom), so
  zooming in gives them room and they slide home.
- **A hairline** (`.leader`, the dot's edge colour, 0.75 px) runs from a
  moved dot back to its true spot.
- **Clicks:** a dot's click area follows where it's drawn (Cities Click
  Easy and Normal, the stats page). Placing a capital (Hard) and Cities
  Click Hard are still judged by true spots, in panels too.
- **Not spread** while a round hides its dots (Cities Hard, Capitals Hard's
  placing), so a dot shown then sits on its spot; the end screen spreads
  them. Island panels spread theirs too. The stats page spreads cities by
  13 px (drawn bigger there).
- Placeholders: 8 px, the hairline's look.

### Spread cut back (Tyler, 2026-11-27)

Tyler: too much room between dots, cities especially, zoomed out; overlap
is fine, and zoomed right out things should overlap. Only dots essentially
on top of each other should part, enough to see there are two; keep the
effect limited. Now `pointSpreadPx` is 3 (was 8): only dots under 3 px apart
on screen move, to 3 px apart, so they still overlap but both show. The
hairline is drawn only for a move of 4 px or more (a tight cluster), so
there are almost none. The stats page's bigger city dots part at 4 px.

Then (same day) Tyler: 4 px, not 3. `pointSpreadPx` is 4; the stats page's
bigger city dots part at 5.

## Menu thumbnail wording, Oceania's red (Tyler, 2026-11-27)

- **"Last answer stays"** (was "Last answer only"), and it now shows on the
  thumbnail too, so Normal reads "2 tries · Last answer stays" there (it was
  hidden as a plain tag). Same words wherever the latest answer stays
  coloured until the next (Capitals Hard too).
- **"Random pin"** (was "Pin only") for Countries Type Hard.
- **Oceania Easy's thumbnail shows Australia red** (2nd try): the third
  nearest neighbour of Papua New Guinea was Micronesia, too small to see.
  `SAMPLE_RED` in menu.js names a scope's red neighbour; others keep the
  third nearest.

## Desktop app (Tyler, 2026-11-27)

Tyler: playing in a browser tab with a Python server running felt
inelegant (not installed; a server to keep track of). Priorities: one
laptop, history stays on it, **friends can download it** (several on Mac,
the keenest on Windows), unsigned is fine ("Run anyway"), **public GitHub
repo**, **GPL-3.0**, commits under GitHub's private address (history
rewritten before the first push).

Built: a **Tauri 2** app. Considered: pywebview + PyInstaller (Python packed
in an exe, often flagged by antivirus), an installable web app (browser
storage can be wiped), Electron (heavy, needs Node). The pages are
unchanged; only `store.js` (save through the app), `sets.js` /
`stats-page.js` (missing files, see AGENTS.md) and `info.js` (links open in
the system browser) know about the app. The browser version and
`serve.py` stay for development and the tests. Settings in the app start
fresh (its own storage). Mac builds are ad-hoc signed (unsigned apps show
as "damaged" on Apple Silicon); friends click **Open Anyway** in Privacy &
Security once. The Mac build hasn't been tried on a Mac.

## Changes after a month of play (Tyler, 2026-12-23)

Tyler's list, in the order asked for: medium changes, small ones, then the
new parts. Matters of taste are Tyler's: "check with me, particularly when
there is not an objectively right answer". So the looks below are
provisional, and the redesigns are mock-ups only.

- **World typing zoom.** Tyler: it feels inconsistent, "particularly with
  small countries, sometimes the zoom gives it away". Measured: Hard was 3x
  for nearly everything and 8x for the tiny ones; Normal ran from 1.5x to
  8x, with neighbours far apart (Myanmar 2x, Cambodia 8x). Now the zoom
  comes from where the question is, not which country it is: 30 areas, each
  with a zoom, blended so there are no jumps. Vatican City and Italy look
  the same. A country too big for the window is zoomed out until it fits
  (Easy and Normal; in Hard that would be a hint). `sketch/zoom.html` tunes
  it. By area on purpose: a setting per country would bring the hint back.
- **Other accepted names.** After a miss in a typing round, beside the
  answer and in the end screen's list ("Côte d'Ivoire or Ivory Coast").
- **End screen: Stats**, opening the stats page on that quiz, region,
  question type, and mode, over all time. Not for Flags (not saved).
- **Keys:** Ctrl + the letter in Click and Type rounds alike; plain letters
  and Alt are gone. Backspace still undoes in click rounds.
- **The % right** counts the question on screen as missed from its first
  wrong answer. Undo takes that back.
- **Home map:** the edges meet in the Bering Strait, so no land is split,
  and the land is centred between the window's sides.
- **Export**, on the stats page: a spreadsheet (one row per question) or
  the full log. The app writes to Downloads and never overwrites.
- **Warm** was missing from the home page's settings; added.

### Round 1 verdict, round 2 (Tyler, 2026-12-23)

`sketch/screens.html` (round 1, drawn by hand; its selection column was out
of date):
- **End screen: A.** Built: the score is the biggest thing, the buttons in a
  block, the misses worst first under Missed, 3rd try, 2nd try, and "Right,
  but mixed up", each with what was answered instead. Two other names at
  most (the Congo has five).
- **Choosing a game: none.** Asked for: a better A with a smaller example of
  what the screen will look like; the options hovering in the middle; and
  one where you select your settings and then just start, no Start button.
- **Start page: stays as it is.** The hub problem is moving between
  sections: "a well-designed menu that is there when you need it". Now it's
  only little links at the bottom of the page.

Round 2, `sketch/screens-2.html`: the real pages run in a frame and are
rearranged, so the choices are always the game's own. Choosing: A the menu
as it is with a half-size live game screen; B a panel in the middle over the
map; C what, where, how, one after another, the last pick starting the
round. Section menu: A a corner button and a short list; B the same button,
bringing the start page's title and list back over the page; C a thin strip
at the left edge.

**`playtest.bat`:** the app is installed, so Tyler needed a browser version
to try changes in: port 5205, a history of its own.

### Round 2 verdict, round 3 (Tyler, 2026-12-23)

- **Choosing a game: A**, with changes: the example a "very common standard
  example"; shown mid-round, "so you can see the difference between what
  countries are colored"; bigger; the text under it better to look at.
- **Section menu: C** (the strip at the left edge). Asked for symbols
  instead of numbers, in two versions: one that opens on hover, and one
  where you only click the symbols.
- **Settings: a real, full page**, not a pop-up.

Round 3, `sketch/screens-3.html` (with `sketch/settings.html`):
- The example is a real round in a small screen, 45% through, so Easy keeps
  every colour, Normal the last one, and Hard its last one fading. It is
  fast-forwarded with `game.js`'s own rules (`sketch/example.js`): the moves
  never reach the page's saving, and the frame can't write the log. Asked:
  Brazil, Egypt, India, France, the United States, Australia, Texas; for
  cities London, Cairo, Tokyo, Paris, New York, Rio, Sydney. Dots are drawn
  bigger than in a round.
- Text: A facts in columns, B the old thumbnail's pixel tags, C a colour key.
- Settings page: the pop-up's settings, plus island close-ups, Export, the
  keys, and Reset, beside a live example. If built, the pop-ups on the menu
  and the home page go.

### Round 3 verdict, built (Tyler, 2026-12-23)

- **Side menu: line symbols, opens on hover.** Built as `src/side.js` (looks
  in app.css, `#side`) on the menu, the end screen, Stats, Settings, and Info;
  hidden during a round, and not on the start page. It replaces the menu's
  Home / Stats / Settings links, the stats page's Menu button, and Info's Home
  button. On the game page it waits for the clicks to be saved.
- **Under the example:** version C's colour key and version A's facts in
  columns. The sentence ("A city is named. Click its dot.") "seems more like
  clutter than anything. It either needs to be useful or go away": gone, and
  with it the blue (i), which said the same sentence and rules.
- **Typing examples:** the box is empty, only its cursor. The label is just
  "Example:".
- **Settings: a page** (`settings.html`, `src/settings-page.js`); the pop-ups
  on the menu and the start page are gone. The start page's 3 opens it. Open
  pages of the game follow a change at once (the browser's `storage` event;
  `readSettings` in main.js).

Claude's calls, for Tyler to react to: "Asked" (blue) joins the colour key in
typing rounds; Flags has no key, as a flags round colours nothing until the
end; the facts were reworded to fit their headings ("Capitals: Hidden" for "No
capitals", "Spelling: Exact").

**How the example works:** `index.html?example` is the game page as a picture:
no menu, focus, clock, or log. `src/example.js` plays a real round ahead with
game.js's rules (`partway`) and shows the page in a frame. So it can't drift
from the game, but the menu loads the page a second time.

The mock-ups `sketch/screens-2.*`, `screens-3.*`, `settings.*`, and
`example.js` rearranged the live pages, so they no longer work as they did
(see commit ec26cdc).

**The local server refused requests in a burst** (found while testing the
example, which loads the page twice): it queued only five. Of 300 requests in
bursts of 60, 109 were refused; with a queue of 128, none. Only the browser
versions (play.bat, playtest.bat, tests) use that server, not the app.

### After trying round 3 (Tyler, 2026-12-23)

- **Too much subtext**, "a running theme throughout this project, where you
  have provided information about things that just don't need an explanation".
  The settings page has none now. Rule for new screens: a label only; add a
  sentence only when the thing can't be understood without it.
- Settings: "Keys" is "Shortcuts"; the example is Oceania, which has island
  panels, so that switch shows.
- **Remove from history**, at the foot of the end screen. The log stays
  append-only: it writes a `remove` line, readers leave the round out, and the
  same button puts it back. The Full log export still holds the lines.
- **Info** speaks for the app: Tauri, not the Python server; where the app
  keeps the answers; flags aren't saved; VT323 is no longer used. One caption
  under the map. Equal Earth doesn't preserve shape (no equal-area map does);
  it was modelled on the Robinson map's look, so the caption says that
  (Wikipedia, "Equal Earth projection"; equal-earth.com refused the request).
- The mouse over its label happens only in the example, whose drawn pointer is
  28 x 38 px. Tyler's own is the standard Windows arrow, which clears the label.

### Symbols round 1, and leaving a round (Tyler, 2026-12-23)

- The current line symbols over heavy, solid, pixel, and atlas ones; thin
  lines liked. **Menu size: small** (44 px, opens to 160; symbols 18 px).
- **The label moves** 16 px right in the example, clear of its drawn pointer.
  Only there: in the game the mouse is Windows' own, which doesn't touch it.
- **Exit without saving** (Ctrl+D, while paused, once something is saved):
  the round gets the same `remove` line as the end screen's button. Plain
  Exit keeps the answers, as before.
- Info's caption lost its sentence about the blue circles.

### Symbols and Info settled (Tyler, 2026-12-23)

- **Symbols:** house B, arrow A, the simpler other three, today's line
  (`src/side.js`; picked on `sketch/side-menu.html`).
- **Info, Quizzes:** no how-to-play. A count, and only what is odd: the four
  countries outside the UN's 193 members, and those with several capitals.
- **Info, Cities:** names Kearney only. The list was made from Kearney's and
  Mori's rankings together; against Kearney's top 75 alone, four differ, not
  the three Tyler swapped: in are Cape Town, Nairobi, Lagos, and Fukuoka
  (Mori's), out are Düsseldorf, Lima, Bogotá, and Hangzhou. So it says four.

**Defaults (Tyler, 2026-12-23):** country outlines, latitude labels, and
longitude labels are off for anyone who hasn't saved settings, and after
Reset; saved settings stay as they are. "Numbers" is "labels" on the page.

### Zooming made smooth (2026-12-23)

Tyler: zoom was all right in the browser but "basically unusable" in the app,
and he'll mostly use a trackpad. Measured in a test copy of the app (World,
Click Easy, 1440 x 830 at 2x, 120 Hz):

- **Cause:** every step of a zoom painted the whole land again, about 100 ms
  on the graphics chip, nearly all of it the outlines (without them, 8 ms).
  The game's own code was 2 ms of it. A mouse wheel sends a step now and then; a
  trackpad sends 60 or more a second, so they queued up: the map ran 1 s
  behind a swipe and 2 s behind a pinch.
- **Tried and dropped:** simpler outlines (50-80 ms), leaving out islets under
  2 px (no gain), one path for all outlines (slower), hiding what is off
  screen (no gain).
- **Now:** the land is a picture that is moved and stretched while the
  fingers move and painted sharp when they stop (0.15 s after the last step),
  or on the way when it is stretched past 3x, shrunk past half, or would
  leave an edge bare. It looks slightly soft while zooming in.
- The degree labels aren't worked out while both are off.
- The gestures are as they were: two fingers up and down, a pinch, or the
  wheel zoom; a drag moves.

### Exit without saving always there; no stretch at the page's end (Tyler, 2026-12-23)

- **Exit without saving** shows whenever a round is paused. It was hidden
  while nothing had been saved, which with Pause tracking on is the whole
  round, and looked like a fault. With nothing saved it writes nothing.
- **Info and Settings stop at their ends**, without the web view's stretch
  and spring back (`overscroll-behavior: none`, home.css).
