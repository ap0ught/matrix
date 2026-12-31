# Procedural DOOM-style fire

A selectable screensaver mode that replaces the digital rain with upward-moving,
blocky flames. It is an original, dependency-free cellular simulation: no upstream
Zig source, game assets, shaders or fonts were copied.

## One effect, five variants

There is a single effect, `effect=doomFire`. The color variant is chosen separately
with `firePalette`:

| `firePalette` | Look |
|---|---|
| `classic` | Orange flames with a yellow-white tip |
| `matrix` | Green flames (default) |
| `blue` | Cool blue flames |
| `violet` | Violet flames with a pink tip |
| `blend` | A new randomly chosen color rises from the bottom and merges into the old color at the top over a random 4–12 s, then repeats. The boundary is ragged: 48 vertical bands advance at slightly different speeds instead of moving as a solid horizontal line. |

Examples:

- `?effect=doomFire&firePalette=classic`
- `?effect=doomFire&firePalette=blend&fireSeed=7&fireBlendDuration=6000`

## URL parameters

| Parameter | Range | Default | Meaning |
|---|---|---|---|
| `firePalette` | `classic`, `matrix`, `blue`, `violet`, `blend` | `matrix` | Color variant |
| `fireSeed` | 0–4294967295 | 12345 | PRNG seed for reproducible flames and blend transitions |
| `fireBlendDuration` | 250–60000 ms | random 4–12 s | Fixed cross-fade time for `blend` |
| `fireCooling` | 0–8 | 0.85 | Heat removed per simulation step |
| `fireWind` | -2–2 | 0 | Horizontal drift bias |
| `fireIntensity` | 0–1 | 1 | Bottom-row fuel multiplier |

Values outside the range are clamped by the config parser. Fire settings are included
in `serializeConfig()`, so multi-monitor uniform sessions inherit them.

## Architecture

- `js/doom-fire.js` owns the simulation, palette tables, RGBA conversion, the blend
  cross-fade and the fixed-step frame controller. Both renderers consume the same
  `Uint8Array` pixels.
- The grid is fixed at 160×64 and scaled by the GPU, independent of display size.
- The frame is warmed up before first paint. `advance()` steps at 30 Hz (or slower if
  `fps` is lower), with at most three catch-up steps. Hidden tabs reset the clock
  rather than replaying missed steps. `once=true` and `prefers-reduced-motion` render
  a stable warmed-up frame.
- `createPaletteBlend()` picks the starting ramp, destination ramp, 48 band speeds
  and transition length from the seeded PRNG. It keeps one reusable 148-byte lookup
  table per (row, band) and interpolates each row with its own progress: the bottom
  rows cross first, and the uneven band speeds make the rising boundary ragged.
  No allocation happens per frame.
- WebGL (`js/webgl/doomFirePass.js`) uploads the pixels to a nearest-sampled RGBA8
  texture and draws it to the pass framebuffer. WebGPU (`js/webgpu/doomFirePass.js`)
  uses `queue.writeTexture` on a single reusable texture. Existing teardown destroys
  the device/context, so no GPU allocations leak on renderer switches.
- The normal rain pipeline is selected for every other effect; the default site is
  unchanged. Requests combining fire with the experimental `three` or `p5` renderers
  are explicitly redirected to WebGL because they have no fire pass.

## Gallery playlist

All five fire variants are gallery entries with 1920×1080 thumbnails in `gallery/`.
`js/gallery.js` is the single source of truth: the screenshot generator and README
generator import `galleryItems` from it, so the playlist, screenshots and docs cannot
drift apart. The playlist shuffles with `Math.random`, advances on its own timer, and
generates a fresh shuffled playlist after every full cycle.

## Tests

- `npm run test:unit` — 39 tests, including seeded repeatability, heat propagation,
  bounded values, zero fuel, palette endpoints, bottom-up ragged blend interpolation, config
  validation/round-trip, reduced motion, hidden tabs and the FPS cap.
- `tests/matrix-smoke.spec.js` boots all five fire variants on WebGL and, when the
  browser supports it, WebGPU.
- `tests/matrix-doom-fire.spec.js` decodes real canvas screenshots and verifies that
  flames are non-black, animate, are reproducible with a fixed seed, change color in
  blend mode, stay still for `once=true` and reduced motion, survive a resize, and do
  not break switching back to rain.
- `tests/matrix-gallery.spec.js` verifies that the playlist shows every item, that a
  different random shuffle selects a different first item, and that auto-advance
  walks the whole playlist and starts a new shuffled cycle.

### Verification run (2026-11-27, Chromium headless)

- `npm run test:unit`: 39 passed.
- `npm run test:e2e`: 35 passed, 12 skipped (all skips are WebGPU cases).
- `npm run test:regression`: 246 passed.
- Canvas screenshots confirm bright flames for all five variants.
- WebGPU cases are intentionally skipped: this Chromium build has no WebGPU support.
  The WebGPU pass is implemented and its unit-tested simulation is shared, but its
  GPU output has not been visually verified on hardware.

## Known limitations / follow-ups

- There is no in-page settings control for fire parameters yet; URLs are the current
  configuration mechanism, consistent with the rest of the project.
- The full-screen fire pass has no optional glyph-fire blend (glyphs mixed with
  flames); pure fire is the intended first release. The `blend` palette is a color
  cross-fade, not a glyph overlay.
- WebGPU visual verification on a GPU-capable browser is still outstanding.
