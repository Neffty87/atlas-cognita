# Atlas Cognita

A geography trainer: a map quiz of countries, capitals, flags and cities.
(It was called "Geography trainer" until 2026-11-25.)

## Play

Double-click **Atlas Cognita** on the desktop, or press the Windows key
and type "Atlas" (right-click it there to pin it to the taskbar). Both
run `play.bat`, which starts a small local server (a minimized window called
"Atlas Cognita server"; close it to stop) and opens the game in your browser.

If the project folder moves or is renamed, remake the shortcuts:
`powershell -ExecutionPolicy Bypass -File tools\make_shortcuts.ps1`

It opens on the **home page**: the world map with **Play**, **Stats**,
**Settings** and **Info** (or press 1 to 4). Hover over one to see it on
the map: Play colours the regions you can play, Stats colours every
country by how often you get it right first time. **Info** says where the
maps and data come from. The menu's **Home** comes back here.

1. On the menu, pick **What** (Countries, Capitals, Flags or Cities),
   **Where** (World or a region; North America opens to the United
   States), and **How** (Click or Type; Easy, Normal or Hard), then
   **Play**. The picture beside it shows what the round will look like;
   the blue (i) says it in words. Without a mouse: Tab moves between
   those, a tap of Shift steps to the next option, Tab picks it.
   - **Easy:** three tries; answered countries stay coloured and can't be
     clicked again.
   - **Normal:** two tries; only the latest answer stays coloured.
   - **Hard:** like Normal, but with no borders. A click just outside a
     country still counts.
2. Click the country named at the top. A wrong click flashes red and tells
   you what you clicked.
3. After the last miss, or if you press **Skip** (S), the answer
   shows in blue and the line at the top says which region it's in. Click
   it to go on.
4. **Undo** (Z or Backspace) takes back the last click. **Pause** (P)
   stops the clock and hides the map.
5. In North America and Oceania, small panels show the tiny island
   countries bigger; click them there or on the main map. **I** hides the
   panels.
6. At the end, **Replay misses** runs the ones you didn't get first time,
   plus any you clicked by mistake for another country.

Tiny countries are dots. In World rounds you can scroll to zoom and drag to
move (in typing rounds, in every region). **Esc** pauses; **M** (Alt+M in
typing rounds) or **Menu** leaves a round.

## Stats

**Stats** on the menu opens a page of how it's going, read from your log:
- **The map**, coloured by Recall (how often you get a place on the first
  click, red to green from your worst to your best), times asked, speed
  (time until the right click, by value or by rank), or mix-ups (lines
  between places you click for each other). Grey means no data. Hover a
  country for its numbers; click it for every time it was asked.
- **Filters** at the top: region, time span, modes, and "first ask of the
  day only". Everything below follows them.
- **Below the map:** today and your streak, a calendar of days played
  (click a day to see only that day), asks per day, rolling Recall
  (your last 100 asks; click a region's line to follow it), results by
  mode, hour of the day, regions, answer speed, rounds, every place
  (trouble first, sortable) and a grid of your mix-ups.

## Your data

Every answer is saved as a line in `log/clicks.jsonl`. If a red "Not saving"
box appears, the server isn't running: clicks are held and saved as soon as
it's back (restart `play.bat`). Nothing important is stored in the browser.
