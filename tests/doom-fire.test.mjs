/**
 * Unit tests for the procedural fire simulation, its frame controller and config.
 *
 * These run in Node with no DOM or GPU. Browser behaviour is covered separately by
 * the Playwright smoke tests.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
	createFire,
	makePalette,
	colorize,
	colorizeRows,
	palettes,
	FIRE_EFFECT,
	DEFAULT_FIRE_PALETTE,
	FIRE_PALETTES,
	FIRE_VARIANTS,
	BLEND_PALETTE,
	isFireEffect,
	createFireFrame,
	createPaletteBlend,
	fireFrameOptions,
} from "../js/doom-fire.js";
import configFactory, { getAvailableEffects, serializeConfig } from "../js/config.js";

test("deterministic seeded evolution and reset", () => {
	const a = createFire({ width: 24, height: 12, seed: 3 });
	const b = createFire({ width: 24, height: 12, seed: 3 });
	for (let i = 0; i < 40; i++) {
		a.step();
		b.step();
	}
	assert.deepEqual(a.heat, b.heat);
	a.reset();
	for (let i = 0; i < 40; i++) {
		a.step();
	}
	assert.deepEqual(a.heat, b.heat);
});

test("heat rises from bottom", () => {
	const f = createFire({ width: 16, height: 8 });
	f.step();
	assert(f.heat.slice(-16).every((v) => v > 0));
	assert(f.heat.slice(0, 16).every((v) => v === 0));
	for (let i = 0; i < 20; i++) {
		f.step();
	}
	assert(f.heat.slice(0, 16).some((v) => v > 0));
});

test("heat remains bounded on narrow grid and wind extremes", () => {
	for (const wind of [-2, 2]) {
		const f = createFire({ width: 2, height: 10, wind });
		for (let i = 0; i < 100; i++) {
			f.step();
		}
		assert(f.heat.every((v) => v <= 36));
	}
});

test("zero fuel stays dark", () => {
	const f = createFire({ intensity: 0 });
	for (let i = 0; i < 5; i++) {
		f.step();
	}
	assert(f.heat.every((v) => v === 0));
});

test("four palettes with opaque black and bright endpoints", () => {
	for (const name of Object.keys(palettes)) {
		const p = makePalette(name);
		assert.equal(p.length, 148);
		assert.deepEqual([...p.slice(0, 4)], [0, 0, 0, 255]);
		assert.equal(p[147], 255);
		assert(p.slice(144, 147).some((v) => v > 200));
	}
});

test("RGBA conversion reuses caller buffer", () => {
	const p = makePalette();
	const out = new Uint8ClampedArray(8);
	assert.equal(colorize(Uint8Array.of(0, 36), p, out), out);
	assert.deepEqual([...out], [...p.slice(0, 4), ...p.slice(144, 148)]);
});

test("row colorize selects the correct ramp for each heat row", () => {
	const heat = Uint8Array.of(36, 36, 36, 36);
	const table = new Uint8Array(148 * 2);
	table.set(makePalette("classic"), 0); // top row
	table.set(makePalette("matrix"), 148); // bottom row
	const out = colorizeRows(heat, table, new Uint8ClampedArray(16), 2);
	assert.deepEqual([...out.slice(0, 4)], [...makePalette("classic").slice(144, 148)]);
	assert.deepEqual([...out.slice(8, 12)], [...makePalette("matrix").slice(144, 148)]);
});

test("invalid dimensions, settings, palette and buffers are rejected", () => {
	assert.throws(() => createFire({ width: 0 }), RangeError);
	assert.throws(() => createFire({ intensity: 2 }), RangeError);
	assert.throws(() => makePalette("toString"), RangeError);
	assert.throws(() => colorize(new Uint8Array(1), new Uint8Array(2)), RangeError);
});

test("one fire effect is recognized; the palette is a variant", () => {
	assert.equal(FIRE_PALETTES.length, 4);
	assert.equal(FIRE_VARIANTS.length, 5);
	assert(FIRE_VARIANTS.includes(BLEND_PALETTE));
	assert.equal(DEFAULT_FIRE_PALETTE, "matrix");
	assert(isFireEffect(FIRE_EFFECT));
	assert(!isFireEffect("doomFireGreen"));
	assert(!isFireEffect("palette"));
	assert(!isFireEffect("toString"));
});

test("each firePalette variant produces a distinct frame", () => {
	const frames = FIRE_PALETTES.map((palette) => {
		const frame = createFireFrame(FIRE_EFFECT, () => 0, { palette, seed: 12345 });
		return frame.pixels.slice(0, 400).join(",");
	});
	assert.equal(new Set(frames).size, FIRE_PALETTES.length);
});

test("blend wave rises from the bottom with a ragged, per-band front", () => {
	const height = 8;
	const bands = 8;
	const blender = createPaletteBlend({ seed: 7, duration: 1000, height, bands, now: () => 0 });
	const ramp = (y, band) => {
		const start = (y * bands + band) * 148;
		return blender.table.slice(start, start + 148);
	};
	blender.update(0);
	const bottomStart = ramp(height - 1, 0);
	const topStart = ramp(0, 0);

	// A third of the way in the bottom has changed while the top is still the old ramp.
	blender.update(300);
	const bottomMid = ramp(height - 1, 0);
	assert.notDeepEqual(bottomStart, bottomMid);
	assert.deepEqual(topStart, ramp(0, 0));
	assert(!FIRE_PALETTES.some((name) => [...makePalette(name)].every((value, i) => value === bottomMid[i])));

	// Different bands advance at different speeds, so the boundary is not a solid line.
	const slow = ramp(height / 2, 0);
	const fast = ramp(height / 2, bands - 1);
	assert.notDeepEqual(slow, fast);

	// Later the front has climbed and the top starts changing too.
	blender.update(800);
	assert.notDeepEqual(topStart, ramp(0, 0));
	// The same buffer is reused; nothing is allocated per frame.
	assert.equal(blender.update(800), blender.table);

	let now = 0;
	const frame = createFireFrame(FIRE_EFFECT, () => now, { palette: BLEND_PALETTE, blendDuration: 1000, seed: 7 });
	const before = frame.pixels.slice();
	now = 700;
	assert.equal(frame.advance(), true);
	assert.notDeepEqual(frame.pixels, before);
});

test("frame is warm, opaque, stable until tick and reuses pixels", () => {
	let now = 0;
	const f = createFireFrame(FIRE_EFFECT, () => now);
	const pixels = f.pixels;
	const before = pixels.slice();
	assert(pixels.some((v, i) => i % 4 !== 3 && v > 0));
	assert.equal(f.advance(), false);
	assert.deepEqual(pixels, before);
	now = 34;
	assert.equal(f.advance(), true);
	assert.equal(f.pixels, pixels);
	assert.notDeepEqual(pixels, before);
});

test("reduced motion and once render a stable warmed-up frame", () => {
	for (const option of ["reducedMotion", "once"]) {
		let now = 0;
		const f = createFireFrame(FIRE_EFFECT, () => now, { [option]: true, palette: "matrix" });
		const before = f.pixels.slice();
		assert(f.pixels.some((v, i) => i % 4 !== 3 && v > 0));
		now = 1000;
		assert.equal(f.advance(), false);
		assert.deepEqual(f.pixels, before);
	}
});

test("hidden tabs do not burn catch-up steps", () => {
	let now = 0;
	const f = createFireFrame(FIRE_EFFECT, () => now, { palette: "blue" });
	const before = f.pixels.slice();
	const previousDocument = globalThis.document;
	globalThis.document = { hidden: true };
	try {
		now = 10000;
		assert.equal(f.advance(), false);
		assert.deepEqual(f.pixels, before);
		// A shorter interval after returning must still be ignored while hidden.
		now = 10034;
		assert.equal(f.advance(), false);
	} finally {
		globalThis.document = previousDocument;
	}
	// Once visible again, one normal tick advances the simulation.
	now = 10068;
	assert.equal(f.advance(), true);
});

test("lower configured FPS slows the simulation clock", () => {
	let now = 0;
	const f = createFireFrame("doomFire", () => now, { fps: 10 });
	const before = f.pixels.slice();
	now = 34;
	assert.equal(f.advance(), false);
	assert.deepEqual(f.pixels, before);
	now = 101;
	assert.equal(f.advance(), true);
});

test("fireFrameOptions maps config and caps simulation to configured FPS", () => {
	const options = fireFrameOptions({
		effect: FIRE_EFFECT,
		firePalette: "violet",
		fireSeed: 7,
		fireCooling: 3,
		fireWind: -1,
		fireIntensity: 0.5,
		fps: 24,
		once: true,
	});
	assert.equal(options.seed, 7);
	assert.equal(options.cooling, 3);
	assert.equal(options.wind, -1);
	assert.equal(options.intensity, 0.5);
	assert.equal(options.palette, "violet");
	assert.equal(options.fps, 24);
	assert.equal(options.once, true);
});

test("one fire effect is advertised and invalid URL parameters are rejected", () => {
	const effects = getAvailableEffects();
	assert.equal(effects.filter((name) => name.includes("Fire")).length, 1);
	assert(effects.includes(FIRE_EFFECT));
	const config = configFactory({
		effect: FIRE_EFFECT,
		firePalette: "blue",
		fireSeed: "42",
		fireCooling: "9", // above the 0..8 limit, clamped to 8
		fireWind: "-3", // below -2, clamped to -2
		fireIntensity: "0.4",
	});
	assert.equal(config.firePalette, "blue");
	assert.equal(config.fireSeed, 42);
	assert.equal(config.fireCooling, 8);
	assert.equal(config.fireWind, -2);
	assert.equal(config.fireIntensity, 0.4);

	const blend = configFactory({ effect: FIRE_EFFECT, firePalette: "blend", fireBlendDuration: "900" });
	assert.equal(blend.firePalette, "blend");
	assert.equal(blend.fireBlendDuration, 900);

	const badPalette = configFactory({ effect: FIRE_EFFECT, firePalette: "toString" });
	assert.equal(badPalette.firePalette, DEFAULT_FIRE_PALETTE);
});

test("experimental renderer requests fall back and fire settings round-trip", () => {
	const config = configFactory({
		effect: FIRE_EFFECT,
		renderer: "three",
		fireSeed: "99",
		firePalette: "matrix",
	});
	assert.equal(config.renderer, "webgl");
	const query = serializeConfig(config);
	const parsed = new URLSearchParams(query);
	assert.equal(parsed.get("fireSeed"), "99");
	assert.equal(parsed.get("firePalette"), "matrix");
	assert.equal(parsed.get("effect"), FIRE_EFFECT);
	const blendQuery = serializeConfig(configFactory({ effect: FIRE_EFFECT, firePalette: "blend", fireBlendDuration: "900" }));
	assert.equal(new URLSearchParams(blendQuery).get("fireBlendDuration"), "900");
});
