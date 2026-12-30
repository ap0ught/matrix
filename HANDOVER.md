# 🔄 Handover — `feat/matrix-clock`

**Written:** 2026-10-02 · **Reason:** session interrupted for an opencode upgrade
**Repo:** `/home/cmayfield/code/matrix` · **Branch:** `feat/matrix-clock` · **HEAD:** `17b96f3`

---

## ⚠️ Read this first: all of it is uncommitted

Nothing from this session has been committed. The working tree is the deliverable.

```
 M README.md                    M js/clock.js              M js/config.js
 M js/favicon.js                M js/main.js               M js/mode-display.js
 M js/mode-favorites.js         M tests/clock-phase.test.mjs
 M tests/matrix-clock.spec.js   M tests/matrix-playwright-helpers.js
 M CONTRIBUTING.md              <- this session, one-line pointer below
?? HANDOVER.md                 <- new, untracked (this file)
?? js/msdfGlyphs.js             <- new, untracked
```

The clock rework is 10 files, **+1127 / −104**; with this handover and the `CONTRIBUTING.md` pointer it is
**11 tracked files + 2 new, +1128 / −104**. Suggested commit split, if you want one:

1. `Gate the clock to the phone layout, derive its colour and size from the rain's config`
2. `Add a Date/Time Drop menu toggle, available on desktop, on by default on phone`
3. `Draw the falling glyphs from the rain's own MSDF atlas`

Commit the handover and its `CONTRIBUTING.md` pointer separately — they describe the work rather than
belong to it.

### Visual artefacts and backups

`/tmp` is wiped by the upgrade. These were copied out to **`~/matrix-clock-reference/`** (~11 MB):

| file | what it shows |
| --- | --- |
| `clock-final.gif` | 81-frame sweep of the finished drop, second 0 → 20 |
| `falling-glyphs-from-atlas.png` | falling glyphs are katakana + real digits from the atlas |
| `shuffled-peel-order.png` | the randomised release order |
| `before-v1-v2-compare.png` | original vs first rework, showing it had overcorrected |
| `old-vs-shrink-fraction.png` | why `CLOCK_SHRINK_FRACTION` is 0.85 and not 0.45 |
| `frame-peel-early.png`, `frame-peel-mid.png` | individual peel frames |
| `clock.js.ORIGINAL.bak` | the overlay as it was before this session |
| `clock.js.REWORKED.bak` | verified copy of the current `js/clock.js` |
| `measure-old.csv`, `measure-final.csv` | per-frame clock-canvas measurements |

---

## 🎯 What this session was

Reworking the **date/time drop overlay** (`js/clock.js`, config key `dateTimeOverlay`) — the Matrix
clock that stamps the date and time at the top of the screen each minute, then peels away and falls.

The brief, in order:

1. Show it **only on the phone layout and only in fullscreen**.
2. When it falls it should **blend into the background and fall** — it was "not matching size or color of
   the background", and "this is a lazy attempt".
3. Add a **menu toggle**, make it **available on desktop**, keep it **on by default on phone**.
4. Characters should fall **randomly**, not left to right.
5. Match the background's **font and colour**.
6. "I like the glitchy approach — build as much as you can from the font that is in, show the rest in
   megacity, and if you have to show a glitched char then that will be part of the story."

---

## ✅ What changed

### 1. Visibility gate

**Was** `installed && touch` — `(display-mode: standalone|fullscreen)` AND `pointer: coarse` /
`maxTouchPoints` — evaluated **once** in the constructor. So it appeared on any touchscreen laptop, was
hidden in the installed phone app, and never re-checked when the phone was rotated or fullscreen was left.

**Now** a pure, unit-tested predicate:

```js
shouldShowClock(setting, environment)   // "auto" => phone layout AND fullscreen
isPhoneLayout(viewportWidth, viewportHeight)
```

- `isPhoneLayout` uses the **short side** ≤ `PHONE_LAYOUT_MAX_SHORT_SIDE` (600). A width-based test was
  tried first and was **wrong**: a phone in landscape is ~860 px wide and the clock would have vanished on
  rotation. The repo's own test caught it.
- "Fullscreen" means *no browser chrome*: `document.fullscreenElement` OR `(display-mode: fullscreen)` OR
  `(display-mode: standalone)`. `standalone` counts because an installed Android PWA reports that rather
  than `fullscreen`, and the installed phone app is the case the effect was asked for.
- The overlay is **always constructed** and attaches/detaches its own canvas, driven by
  `evaluateVisibility()` on `fullscreenchange`, `resize`, `orientationchange` and both display-mode
  `change` events, plus a cheap per-frame check. `DateTimeOverlay.create()` replaced
  `createIfEnabled()`; `setSetting()` changes it live.

### 2. Menu toggle

- `js/mode-display.js` — a **"Date/Time Drop"** checkbox in `.mode-controls`, emitting
  `toggleDateTimeOverlay` with `"on"` / `"off"`.
- `js/mode-favorites.js` — `loadClockSetting()` / `saveClockSetting()`, localStorage key
  `matrix.pwa.dateTimeOverlay`. Absent means *auto*.
- `js/main.js` — wires the event to `config.dateTimeOverlay` + `dateTimeOverlay.setSetting()` and updates
  the URL.
- The checkbox mirrors whether the clock is **actually showing**, not what the setting says:
  `onVisibilityChange` → `main.js` → `ModeDisplay.syncClockToggle(visible)`. The first version pre-ticked
  it, which made it *lie* on a desktop and also meant `check()` was a no-op so the handler never fired.
- Precedence: `?dateTimeOverlay=` URL > stored preference > config default. (Stored-over-URL was a real
  bug that broke every test using the URL parameter.)

### 3. Random release order

**Was** `age = elapsed - i * staggerSeconds` — strict index order, a tidy left-to-right diagonal wave.
**Now** `peelDelay(index, seed, spreadSeconds)` (exported, pure): a hash of `(index+1, seed+1)` spread over
`peelSpreadSeconds` (0.6), with `seed = Math.floor(date.getTime() / 60000)`. Stable frame to frame,
reshuffled every minute. `staggerSeconds` was split into `lineStaggerSeconds` (0.27, date before time) and
`peelSpreadSeconds`.

### 4. Size and colour taken from the rain's own config

New pure helpers in `js/clock.js`:

- `rainCell(config, viewportWidth, viewportHeight)` → `{ cellWidth, cellHeight, columns, rows }`, from
  `js/webgl/rainPass.js` and `shaders/glsl/rainPass.vert.glsl`. `config.resolution` is deliberately
  excluded — it scales the canvas *backing store*, not a cell's CSS size. Handles `glyphVerticalSpacing`
  and volumetric `density`.
- `paletteColorAt(config, brightness, alpha)` samples the mode's own `config.palette` ramp, interpolating
  between the bracketing stops. Replaces a hardcoded `hsl(120, 100%, 72%)` that was wrong in every
  non-default mode.

During the fall each glyph shrinks onto the cell, walks its colour down the ramp, snaps to the rain's column
centre (using its *current* size), and loses its glow.

- `CLOCK_SHRINK_FRACTION = 0.85` — fraction of the header→bottom distance over which the shrink completes.
  **Distance, not seconds**, because the rain's per-column speed spread is 2×.
- `CLOCK_FALL_BRIGHTNESS = 0.8` — the rain's own brightness, not below it.

### 5. Falling glyphs from the rain's own MSDF atlas — `js/msdfGlyphs.js` (new)

The rain draws from a multi-channel signed distance field atlas, which is why it stays crisp at any size.
The overlay was reaching for Courier New, which is why it looked pasted on. This module draws from the
**same atlases** using the same reconstruction as `shaders/glsl/rainPass.frag.glsl`:

```
cell layout:  col = index % gridX,  imageRow = gridY - 1 - floor(index / gridX)
coverage:     alpha = clamp(screenPxRange * (median(r,g,b) - 0.5) + 0.5, 0, 1)
```

- `MsdfAtlas` fetches `assets/*_msdf.png` and decodes it through a scratch canvas — an `ImageBitmap` has no
  pixel access. Glyphs are cached per `index@size`.
- `GlyphSource` resolves a character across atlases, asking **each atlas only about its own charset**. A
  single charset table shared across several textures is wrong and silently so: index 5 in `alphabet` is
  not cell 5 of the katakana atlas.
- `createGlyphSource(config)` uses the running mode's atlas first and **`megacity`** second, because
  Megacity is the only mode with digit glyphs and its digits live in its own PNG.
- `CHARSETS_BY_VERSION` is **re-exported from `js/favicon.js`** (`export const FONT_CHARS`) rather than
  copied. A duplicate was tried and prettier's quote normalisation immediately destroyed a string containing
  `"`, and an astral-plane codepoint got mangled.

### 6. Glitch glyphs

`glyphFor(character, index, roll, lineLength, glyphs)` (exported from `js/clock.js`): a character some loaded
atlas has keeps its meaning; one **no atlas has** becomes a pseudo-random glyph from `SCRAMBLE_CHARSET`,
re-rolled on the rain's own cadence.

The ten-second **hold stays in a real font** so the clock is readable; the atlas takes over as it falls.

---

## 🔒 The constraint that shaped all of it

**No glyph source in this project contains any Latin letters, and none contains `6`.** Verified:

| source | A–Z | digits |
| --- | --- | --- |
| `assets/matrixcode_msdf.png` (the default `classic` rain) | **0** | only `7` |
| `assets/megacity_msdf.png` | **0** (one `z`) | `0 1 2 3 4 5 7 8 9` |
| `assets/Matrix-Code.ttf` | **0** | 9 (no `6`) |
| `assets/Matrix-Resurrected.ttf` | **0** — all 141 glyphs at PUA `U+E900+` | 0 |
| `svg sources/*.svg` | **0** — single compound paths | — |

So a date/time string can never be rendered in the rain's own typeface. This is why the clock glitches
rather than substituting: drawing a `9` where the time says `6` would be a lie about the time.

The rain picks glyphs by **uniform random index** (`floor(glyphSequenceLength * randomFloat(...))` in
`rainPass.symbol.frag.glsl`), so Latin cells *could* be appended to the atlas without changing the rain at
all — just keep `glyphSequenceLength` where it is and have the clock address the new cells. What is missing
is the letterforms: authoring 26 capitals in the film's katakana style is a type-design task, and it was
**deliberately not faked** with a substitute typeface.

Version-name notes that bit during this work: the default mode is **`updated`** (Resurrections atlas, grid
13×12, 135 glyphs); **`classic`** is the alias for `matrixcode`; **`matrixcode` is not a version key**.

---

## 🧪 Verification

```
npm run test:unit            48/48 pass
tests/matrix-clock.spec.js   12/12 pass
full e2e                     30 passed, 2 skipped, 1 failed
```

The one failure — `matrix-gallery.spec.js` "picking a playlist item re-renders that item" — is **pre-existing
flake under parallel load**. It fails on the original tree too (2 failures there versus 1 here). Do not
attribute it to this work.

Four heavy browser tests need `test.setTimeout(150_000)`; they are marginal on an 8-core box when the whole
suite runs in parallel, and the menu tests fail intermittently without it.

Format before committing:

```
npx prettier --write --use-tabs --print-width 160 <files>    # see prettier_command.txt
```

### How to measure this overlay

**Read the `#matrix-clock` canvas directly. Never screenshot the page and subtract a baseline.** The rain
is animated — its bright-pixel count swings by thousands between frames — so a single average baseline
produces nonsense, including negative "contributions". That mistake produced a whole round of meaningless
numbers before it was caught.

Peak of the fall, old vs final:

| | painted px | brightest channel |
| --- | --- | --- |
| original | 40,812 | 255 |
| final | 17,668 | ~229 (the rain's own range) |

A rain cell on a 420 px phone at `numColumns: 80` is **5.25 × 10.75 px**, so glyph ink scales with the square
of the cell: matching the rain's size necessarily collapses painted area ~20×. "Matches the background" and
"paints as much as the original" are mutually exclusive.

At the rain's own speed the glyphs cross a phone screen in **3–6 s**, so `CLOCK_FALL_SECONDS = 50` is an
upper bound on the *phase*, not a promise that anything is drawn for 50 s. Documented on the constant.

---

## 🐛 Four bugs worth knowing about, because the pattern recurred

1. **The atlas cache stored the atlas, not its load promise.** The second caller received an instance
   reporting `isReady: false`, so every glyph lookup missed. `loadCache` now stores promises.
2. **A `str.replace` whose anchor silently missed.** Prettier had reformatted the comment being anchored
   on, the replace did nothing, and the call site was left referencing an undefined `glyphFor`. Caught as
   `PAGEERROR glyphFor is not defined`. **Always verify a patch landed** — this bit twice this session.
3. **`cp clock.js.orig clock.js.mine` saved the original over the backup of the reworked file**, and the
   restore wiped the work. It was reconstructed from the tests, which still encoded its API — 48/48 passing
   was the proof it was right rather than a hope. A verified backup now lives at
   `~/matrix-clock-reference/clock.js.REWORKED.bak`.
4. **A colour assertion that measured the wrong thing.** The falling clock appeared to out-shine the header
   by 6 units — but only because the header is a blurred `fillText` glyph with a glow whose alpha-weighted
   mean sits *below* the colour it asked for, while an atlas glyph is a crisp bitmap that lands on it. The
   ordering is now asserted on the constants (`CLOCK_FALL_BRIGHTNESS <= 0.85`) in `tests/clock-phase.test.mjs`;
   the browser test only asks that the paint is a rain-green in range.

---

## 📋 Open items

1. **Nothing is committed.** See the split suggested at the top.
2. **Undecided by the user:** should the ten-second *hold* also use atlas glyphs, at the cost of
   readability? Currently: readable-font hold, atlas fall. Using the atlas throughout would mean every Latin
   letter is a glitch and the clock says nothing.
3. `js/clock.js` ignores `config.slant`, so in a slanted mode the glyphs fall straight while the rain leans.
4. `matrix-gallery.spec.js` is flaky under full-suite load (pre-existing — worth fixing separately).
5. `CLOCK_FALL_BRIGHTNESS` and `CLOCK_SHRINK_FRACTION` are measured constants, not config options. If either
   changes, **re-measure** with the harness above rather than eyeballing a screenshot.
6. `js/config.js` `makeConfig` now returns `versionName` and the whole `versions` table so the clock can find
   its atlas. Worth confirming nothing depends on the config object's shape.

---

## 🔗 Elsewhere

Unrelated to this repo: `code/games/animmerger` — PR
<https://github.com/ap0ught/animmerger/pull/10> is open with issues **#11–#16** awaiting the user.
