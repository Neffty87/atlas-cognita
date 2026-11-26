# Menu redesign: the builder's notes before hearing Tyler's

Written 2026-11-25, before Tyler gave his opinions, so the two can be
compared. Nothing here is decided. Tyler owns look, wording and naming.

## What I looked at

- The current menu (dark, 1360 × 800): one bordered panel in the middle of
  a dimmed World map. Left half: title, Map (World | US states), "World ·
  pick a region", the region list with counts (a click starts the round),
  then Quiz (Countries | Capitals | Flags | Cities), Question (Click |
  Type), Mode (Easy | Normal | Hard) with a sentence explaining the rules,
  then Stats. Right half: Settings (theme, four map toggles, muted colours).
- The round screen (full-bleed map, caption + question top-left, big
  Silkscreen progress top-right, one thin bar along the bottom) and the
  stats page (column on the left, map on the right, joined segmented
  buttons, blue = picked). These are the parts that were designed on
  purpose; the menu is the one screen that wasn't.
- The constraints already on record: no menu hotkeys, Tab / Shift+Tab in
  visual order, Tab wraps in the panel, focus lands on the likely button;
  light and dark; blue means "look here"; depth on buttons and panels only;
  pixel face for title and numbers; PLAN.md said the home page would be
  redesigned "later, after the tracker", so it has to leave room for Stage 3.
- What Tyler actually plays (stats copy of the log, 108 rounds): almost all
  World · Countries; Click and Type about equal; Normal and Hard far ahead
  of Easy; regions spread fairly evenly (South America most); 19 replays;
  US rarely. Capitals, Flags and Cities aren't logged, so their use is
  unknown.

## What is wrong with the current menu (structure, not looks)

1. **The action is above its settings.** A region click starts the round,
   but Quiz, Question and Mode sit below the region list. You set the
   bottom first, then reach back up to go. Reading order and use order
   disagree.
2. **It is a form with conditional fields.** Set × quiz × question × mode
   × region, with rows that appear and vanish: no Question row for
   Capitals (the modes are rungs), no Mode row for Flags, Cities World-only,
   US has a single region. Each row is drawn as if the choices were
   independent when they aren't.
3. **Settings take half the panel** for things changed maybe once a week.
4. **The map behind it does nothing.** In a game whose rule is "the map is
   the interface", the menu covers the map with a box of text.
5. **Stats is a small button at the bottom**, though it is the second place
   you go.
6. **It knows nothing about you.** No last round, no recall per region, no
   "today". The log is already read at boot (first_today) and stats.js has
   byRegion, so this is cheap.
7. **The rule sentences** under Mode are useful the first time and noise
   every time after.
8. **It won't scale.** Four quizzes in a joined row is already wide;
   numeric layers, battles and more sets are planned. Joined button rows
   stop working past ~5 items.

## What the menu has to be good at

- It is seen many times a session (between rounds), so **the usual thing
  must stay one click**: "play this region with the settings I already
  have". No new step before a round.
- Changing *how* you play (Type Hard → Click Normal) should be one or two
  clicks and obvious.
- Rare things (theme, toggles, map set) present but quiet.
- A slot for the tracker later: "slipping", a weak-spots round, a fading
  region. Even if empty now, the layout should have the place for it.

## The real hierarchy, as I see it

1. **Map set** (World, US states; later more). Rare; switching reloads.
2. **What you're learning** (Countries, Capitals, Flags, Cities; later
   more). A list, not a row of buttons, since it will grow.
3. **How you're asked**: Click / Type × Easy / Normal / Hard. These are
   one choice, not two: **a small 2 × 3 grid** where you pick one cell.
   For Capitals the grid collapses to its three rungs; for Flags to two
   cells (Click, Type). The conditional rows go away because the grid
   simply has a different shape per quiz. Each cell could carry a tiny
   rule summary (tries, borders) instead of the sentence.
4. **Region**: the "go" button, last in reading order.

Sets 1 and 2 could also be flattened into **one list of "decks"** (Anki's
home, which Tyler likes): World · Countries, World · Capitals, …, US ·
States, US · Capitals. Grows by adding rows under set headings.

## Directions worth sketching (four, clearly different)

**A. Column + map (my favourite).** The same shell as the end screen and
the stats page: a column on the left, the map on the right. Column, top to
bottom: title, the quiz list, the how-grid, the region list (each row:
name, count, and a thin recall bar like the stats page's Regions rows),
then Stats and a quiet settings icon. Hovering or focusing a region tints
its countries on the map (or moves the map to that region's view, if a
redraw is fast enough) so the map previews the round. Starting a round:
the column goes and the map is already where it should be. Strength: one
shell for every screen, the map is used, everything fits the reading order.
Risk: three screens that look alike might feel samey.

**B. The map is the menu.** No panel. The full map, regions tinted as
groups; hover names one, a click plays it. The title sits top-left where the
question goes in a round (in the pixel face). The bottom bar stays, holding
the round's tag as the choice (`Countries · Type · Hard`, each part opens a
small list) and Stats / Settings on the right where the keys go. The menu
is the round screen with nothing asked yet. Strength: most "map is the
interface", total continuity. Risks: World isn't a region you can click
(needs its own item), US has one region, Flags has no map, Russia counts as
Europe on hover, choices hidden in the bar are less discoverable; a
keyboard path still needs a list.

**C. One sentence.** A small panel with the choice as a line of words:
"Type · the countries · on Hard — pick a region", each word a small picker;
the region list under it. Words drop out where a quiz has no such choice
("Click the flags of …"). Strength: tiny, very notebook / TUI, reads as
plain language. Risk: cute; choices are hidden behind words; wording is
Tyler's and this design is mostly wording.

**D. Deck list.** Anki-style rows of set × quiz with counts and recall,
grouped by set; a row opens to its regions and the how-grid. Strength:
scales best, puts progress first. Risk: two steps to play unless the last
deck stays open (it should).

## Smaller ideas, any direction

- **Merge the menu into the end screen.** After a round the column shows
  the result *and* the region list and how-grid below it, so "same mode,
  next region" is one click with no Menu step. The menu becomes just the
  between-rounds screen without a result at the top. Probably the biggest
  saving in clicks for how Tyler actually plays.
- **"Again" at the top:** the last round as one line ("South America ·
  Type · Hard") with Play / Replay misses. (Focusing the last region already
  does half of this.)
- **Settings out of the menu:** behind a small icon or `[Settings]` that
  opens a panel (like the stats page's panels under the title), or one quiet
  line at the bottom of the column. Also worth asking: reachable from the
  pause screen, where you'd notice a toggle you want.
- **Stats as a peer destination**, top-right, mirroring the stats page's
  Menu button top-right.
- **Title in the pixel face** (principles.md already says title and numbers
  are pixel). The menu is the one place the name has room.
- **A number top-right**, where the round's progress sits: today's asks or
  the streak, in the same big Silkscreen.
- **Depth, finally.** The brief asked for buttons with "a visible edge,
  pressing down"; it was never built. The region tiles are the natural
  place: a hard 2 px offset edge (the retro reference with offset shadows)
  that drops on press.
- **The blue square buttons.** Blue means "look here", but the current menu
  shows three or four blue buttons at once (set, quiz, question, mode), so
  blue stops pointing at anything. Options to show next to the current one:
  picked = ink-filled (and move hover to something lighter); or picked = a
  small blue square marker before the word (`■ Normal`), which keeps blue
  and squares but as a mark, and rhymes with the `[x]` toggles. Joined
  segmented rows are fine for 2–3 fixed choices (theme), less so for lists.
- **Region rows with small silhouettes** of each region (drawn from the
  real shapes, flat). Nice in the notebook look; maybe too decorative.
- **Rule text on demand:** a short rule summary per how-cell; the full
  sentence on hover / focus only.
- **One-region sets** (US): the region list becomes one Play button.

## Things that must survive any redesign

- Tab order in visual order, wrap inside the panel, focus on the likely
  button, focus ring by keyboard only; no hotkeys.
- The "not saved yet" notes for Capitals, Flags, Cities.
- Switching map set waits for saving, then reloads.
- Counts follow the quiz (US capitals ask 50, not 51).
- Light and dark, both toggles states, narrow windows (760 px was checked
  before), the US insets on the menu's map.
- Remembered set, quiz, question, mode, last region.

## How I'd run the sandbox

- `sketch/menu.html` (+ .js, .css), like the other sketches: loads the
  game's tokens.css and app.css, the real map and real counts, with the
  real log copy for recall bars where a direction uses them. Not wired to
  the game: a region click just flashes or says what it would start.
- **Switching variants unobtrusively:** nothing on screen by default; a
  thin hairline in one corner that opens a tiny strip on hover (A B C D ·
  light/dark · one or two toggles), and the choice kept in the address
  (`?v=a`) so a link shows one variant. No permanent switch bar over the
  design.
- One round at a time: first the four structures (wide), then tune the one
  Tyler picks. The look stays inside the existing tokens unless a
  variant is specifically about a look question (the button style).

## Questions I'd want Tyler's answers to

1. Should the menu show your progress (recall per region, today, streak),
   or stay a clean launcher and leave numbers to Stats?
2. How often does he change Click / Type and the mode within a session?
   (Decides how prominent the how-grid is.)
3. Would he click regions on the map, or is a list faster for him?
4. Is merging the menu into the end screen welcome, or should they stay
   separate screens?
5. Should the tracker's slot (Stage 3) be drawn now as a placeholder?
6. Settings: in the menu at all, behind an icon, or on the pause screen?
7. Which of the blue-square uses he means to keep: the segmented picked
   state, or the square itself as a motif?
