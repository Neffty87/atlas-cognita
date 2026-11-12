# Decisions

## Waiting on Tyler

Placeholders, chosen only so the game runs. Each is easy to change.

- **Look:** all colours, fonts and layout (`src/app.css`). Tint colours for
  1st / 2nd / 3rd try / missed; wrong-click red; reveal blue (pulsing).
- **Projection and views:** Equal Earth; each region's centre and box are in
  `SCOPES` in `tools/build_data.py`.
- **Wording:** "Click on X", "That's Y.", "Here it is: click it to go on.",
  "Not saving: …", menu and end-screen text, the title "Geography trainer".
- **Country names:** Natural Earth's long names with a few overrides
  (`NAME_OVERRIDE` in `tools/build_data.py`), e.g. "Czechia", "Eswatini",
  "Republic of the Congo", "Timor-Leste", "Côte d'Ivoire", "The Gambia".
- **Regions of borderline countries** (from Natural Earth): Russia in Europe;
  Turkey, Cyprus, Georgia, Armenia, Azerbaijan and Kazakhstan in Asia; Egypt in
  Africa. Each place is in exactly one region.
- **Dot crowding in World rounds:** at full-world zoom about 100 countries are
  dots (Europe, Caribbean, West Africa). Zooming in turns them back into
  shapes. Could raise or lower the threshold (`MAP_SETTINGS.dotBelowPx`).
- **Region rounds don't zoom** (as planned). `SETTINGS.zoomInRegions` turns it on.
- **Name of the project folder** ("geo-trainer").
- **Mouse box and guess button:** look and wording ("Chile was a guess (G)",
  the yellow pressed state). A guess doesn't change the round's score.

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
