# Geography trainer

A map quiz: it names a country, you click it.

## Play

Double-click **Geography trainer** on the desktop, or press the Windows key
and type "Geography" (right-click it there to pin it to the taskbar). Both
run `play.bat`, which starts a small local server (a minimized window called
"geo-trainer server"; close it to stop) and opens the game in your browser.

If the project folder moves or is renamed, remake the shortcuts:
`powershell -ExecutionPolicy Bypass -File tools\make_shortcuts.ps1`

1. Pick a region, or World, and a mode:
   - **Easy:** three tries; answered countries stay coloured and can't be
     clicked again.
   - **Normal:** two tries; only the latest answer stays coloured.
   - **Hard:** like Normal, but with no borders. A click just outside a
     country still counts.
2. Click the country named at the top. A wrong click flashes red and tells
   you what you clicked.
3. After the last miss, or if you press **I don't know** (D), the answer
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
move. **Esc** or **Menu** leaves a round.

## Your data

Every answer is saved as a line in `log/clicks.jsonl`. If a red "Not saving"
box appears, the server isn't running: clicks are held and saved as soon as
it's back (restart `play.bat`). Nothing important is stored in the browser.
