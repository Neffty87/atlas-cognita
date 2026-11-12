# Design principles for the map quiz

Each line: principle → decision for this game. Colours and fonts are Tyler's
call; these only set the rules they must follow.

## 1. Maps

- A quiet base lets meaningful things stand out. → Land and sea are low-chroma.
  Only quiz states and data get strong colour.
- Land and sea must separate by lightness, not only hue. → Sea and land sit on
  different lightness steps in every theme, so coasts read without heavy outlines.
- Borders change the look of the whole map; test fill and stroke together (Axis
  Maps). → One thin border token, a little darker than land, fixed width on screen.
- Borders that suit big countries clog small ones. → Dots get a thin ring or halo
  token so they show on land, sea and every state fill.
- Dots are click targets. → The enlarged click area is never drawn. In data layers
  the dot's size carries the value; fill stays one neutral or single hue.
- Match the scale to the data (ColorBrewer). Sequential = light to dark for ordered
  amounts; diverging = light middle, two hues, for above/below a midpoint;
  qualitative = distinct hues of similar lightness for unordered categories.
  → Population and GDP: sequential, light = low. Midpoint data: diverging.
  Categories: qualitative.
- Readers must read values off the map. → Amounts use stepped classes (5 to 7) with a
  legend, not a smooth gradient.

## 2. Colour carrying meaning

- Hue, lightness and saturation are a budget. → Base: low saturation. Answer states:
  hue plus lightness. Data scales: lightness first, one hue family each. Tracker: its
  own ramp, not the data ramp.
- Reserve saturation for meaning. → Nothing on the base is more saturated than the
  weakest state colour.
- States must differ in lightness as well as hue. → 1st/2nd/3rd try form a clear
  lightness step; missed is the most distinct fill.
- Two layers must not share a channel. → Sized dots never use state colours. Quiz
  states and data layers are not on screen together.
- One state, one colour everywhere. → Map, dot, name box and end screen all use the
  same role token, e.g. `--state-try-1`.

## 3. Readability

- WCAG 2.2: 4.5:1 for normal text, 3:1 for large text (about 24px, or 18.5px bold).
  → Prompt, score and panel text reach 4.5:1 in every theme. Apple advises aiming
  for 7:1 on small text; do this for the name box and key hints.
- Non-text UI (borders, state fills) needs 3:1 against neighbours (WCAG 1.4.11). →
  Each answer fill is 3:1 against untouched land, or has an outline that is.
- Colour must not be the only cue (WCAG 1.4.1); a 3:1 lightness gap counts as
  another cue. About 8% of men have red-green deficiency. → First-try green vs
  missed red is the classic failure. Missed also differs in lightness and gets a
  hatch or heavier outline; the name box says the result in words.
- "Was a guess" counts as a miss. → It looks like a miss plus a small mark.
- Check, don't guess. → Run screenshots of every state through a simulator (Coblis
  or devtools emulation): deuteranopia, protanopia, greyscale.

## 4. Game feedback

- Right and wrong must read at once and differ. → Right: steady fill in the try
  colour. Wrong: brief flash plus a held outline.
- Don't make people wait on animation (Apple). → The next prompt shows at once; no
  click is ignored while something plays.
- About 0.1 s feels instant (NN/g). → State fills change in the same frame as the
  click; only the extra pulse takes time.

## 5. Type

- Few faces. → One text face, at most one pixel face.
- Changing numbers must not jump. → `font-variant-numeric: tabular-nums` on score
  and timer (MDN).
- A pixel face suits short numbers and titles; it fails on long text and small
  sizes. → Use it for score, timer, title only. Names, prompts and panels use the
  system face.
- Bitmap type blurs off its pixel grid. → Render at whole multiples of its design
  size, with crisp scaling and no fractional zoom.
- No internet fonts. → System stack (`system-ui`, ...) plus an open-licence pixel
  font file kept in the repo.

## 6. Motion

- Short and purposeful. NN/g: most UI animation 100 to 400 ms, about 100 ms for
  simple feedback, over 500 ms drags. → Wrong flash 150 to 250 ms; reveal pulse 300
  to 400 ms, once, no loop; panels 150 to 250 ms; hover 0 to 100 ms.
- Motion is never the only signal. → Each animation ends in a static state that
  carries the meaning.
- Respect `prefers-reduced-motion: reduce` (MDN). → Pulses, flashes and slides become
  a plain colour change. Player-driven zoom and drag stay.

## 7. Themes

- Dark mode is not inverted light mode; inversion makes hues look wrong (Stamen),
  and Apple says dark colours are not simple inversions. → Dark is its own value
  set. Choose sea and land again, then check that the sea/land relationship reads.
- Pure black and white glare; Apple suggests softening white in dark UI. → Use
  off-black and off-white. (No source gives numbers.)
- Saturated fills look louder on dark. → Lower chroma for states and scales on dark,
  then recheck 3:1 and the colour-blind view. (My judgment, not sourced.)
- A theme re-points role tokens. → `:root` holds light values; `@media
  (prefers-color-scheme: dark)` and `[data-theme="dark"]` re-point the same names.
  `color-scheme: light dark` styles native controls (MDN). A third theme is one more
  block. The manual switch overrides the OS.
- Tokens are roles. → Names say what a colour does, e.g. `--land`, `--sea`,
  `--state-*`, `--scale-1..7`, `--tracker-1..5`. No raw colours in rules. (These
  names are examples; the role list is settled in Step 5, with the advisor's
  review.)

## Sources (all opened)

- WCAG 2.2 Contrast (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- WCAG 2.2 Non-text Contrast: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- WCAG 2.2 Use of Color: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- ColorBrewer scheme types: https://colorbrewer2.org/learnmore/schemes_full.html
- Axis Maps, choropleth guide: https://www.axismaps.com/guide/choropleth
- Coblis simulator: https://www.color-blindness.com/coblis-color-blindness-simulator/
- Colour Blind Awareness, rates: https://www.colourblindawareness.org/colour-blindness/types-of-colour-blindness/
- MDN prefers-reduced-motion: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- NN/g animation duration: https://www.nngroup.com/articles/animation-duration/
- Apple HIG Motion: https://developer.apple.com/design/human-interface-guidelines/motion
- Apple HIG Dark Mode: https://developer.apple.com/design/human-interface-guidelines/dark-mode
- Stamen, dark-mode maps: https://stamen.com/more-ways-to-make-your-maps-go-dark-mode/
