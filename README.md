# Geography trainer

A map quiz: it names a country, you click it.

## Play

Double-click **Geography trainer** on the desktop, or press the Windows key
and type "Geography" (right-click it there to pin it to the taskbar). Both
run `play.bat`, which starts a small local server (a minimized window called
"geo-trainer server"; close it to stop) and opens the game in your browser.

If the project folder moves or is renamed, remake the shortcuts:
`powershell -ExecutionPolicy Bypass -File tools\make_shortcuts.ps1`

1. Pick a region, or World.
2. Click the country named at the top. You get three tries; a wrong click
   tells you what you clicked.
3. After the third miss, or if you press **Skip**, the answer flashes blue.
   Click it to go on.
4. Countries you've answered are coloured by how many tries they took.
5. At the end, **Replay misses** runs just the ones you didn't get first
   time.

Tiny countries are dots. In World rounds you can scroll to zoom and drag to
move. **Esc** or **Menu** leaves a round.

## Your data

Every answer is saved as a line in `log/clicks.jsonl`. If a red "Not saving"
box appears, the server isn't running: clicks are held and saved as soon as
it's back (restart `play.bat`). Nothing important is stored in the browser.
