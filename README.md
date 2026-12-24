# Atlas Cognita

A geography trainer: a map quiz of countries, capitals, flags and cities.
(It was called "Geography trainer" until 2026-11-25.)

## Install

Download the installer for Windows or Mac from the
[Releases page](https://github.com/Neffty87/atlas-cognita/releases) (the
release notes say what to click the first time: the app isn't signed with
a paid certificate, so Windows and macOS warn once). Then open
**Atlas Cognita** like any other app.

## Play

It opens on the **home page**: the world map with **Play**, **Stats**,
**Settings** and **Info** (or press 1 to 4). Hover over one to see it on
the map: Play colours the regions you can play, Stats colours every
country by how often you get it right first time. **Info** says where the
maps and data come from.

Everywhere else, the **strip at the left edge** moves between the sections:
put the mouse on it to see their names. It goes away during a round.

1. On the menu, pick **What** (Countries, Capitals, Flags or Cities),
   **Where** (World or a region; North America opens to the United
   States), and **How** (Click or Type; Easy, Normal or Hard), then
   **Play**. The example beside it shows that round partway through, with
   what the colours mean and the rules under it. Without a mouse: Tab moves between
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
4. **Undo** (Ctrl+Z) takes back the last answer. **Pause** (Esc)
   stops the clock and hides the map.
5. In North America and Oceania, small panels show the tiny island
   countries bigger; click them there or on the main map. **Ctrl+I** hides the
   panels.
6. At the end, **Replay misses** runs the ones you didn't get first time,
   plus any you clicked by mistake for another country.

Tiny countries are dots. In World rounds you can scroll to zoom and drag to
move (in typing rounds, in every region). **Ctrl+S** skips. **Esc** pauses,
and then **Ctrl+X** leaves the round, or **Ctrl+D** leaves it without
saving its answers. The keys are the same in Click and
Type rounds.

## Trying out changes

**`playtest.bat`** opens the version in this folder in your browser, at
http://127.0.0.1:5205/. Refresh the page to get the latest. It keeps a
history of its own (it starts as a copy of the app's), so rounds played
there never count in the app.

## Stats

**Export**, at the top of the stats page, saves everything you've answered:
a spreadsheet with one row per question, or the full log as a backup. The
app puts it in your Downloads folder.

**Stats** opens a page of how it's going, read from your log:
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

## Settings

A page of its own: the theme, what the map shows, the island panels, pausing
tracking, exporting your answers, and the list of keys. The example beside it
shows each change.

## Your data

Every answer is saved as a line in `clicks.jsonl`, on your computer only:
- **Windows:** `%APPDATA%\com.atlas-cognita.game\clicks.jsonl`
- **Mac:** `~/Library/Application Support/com.atlas-cognita.game/clicks.jsonl`

**Remove from history**, at the bottom of the end screen, leaves that round
out of your stats (the button puts it back too).

Back that file up if you care about your history; uninstalling the app
leaves it alone. Settings (theme, toggles, last pick) are kept by the app
separately.

## Building it yourself

The game is plain HTML and JavaScript (no build step); the desktop app is a
[Tauri](https://tauri.app) shell around it (`src-tauri/`).

- **In a browser, for development:** `python tools/serve.py` and open
  http://127.0.0.1:5180/ (answers go to `log/clicks.jsonl`; tests at
  `/tests/`).
- **The app:** install Rust and, on Windows, Visual Studio's C++ Build
  Tools; `cargo install tauri-cli --version "^2" --locked`; then
  `cargo tauri build` in the project folder. The installer lands in
  `src-tauri/target/release/bundle/`.
- **A release:** push a tag like `v0.2.0`; GitHub builds Windows and Mac
  and leaves a draft release to publish (`.github/workflows/release.yml`).
  Bump the version in `src-tauri/tauri.conf.json` and `Cargo.toml` first.

## Licence

GPL-3.0 (see `LICENSE`). Map data, flags, fonts and libraries keep their own
licences; the Info page lists them.
