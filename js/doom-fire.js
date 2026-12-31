/*
 * Procedural DOOM-style fire — shared simulation for both native renderers.
 *
 * The simulation is deliberately original and dependency-free: no upstream Zig code,
 * game assets, shaders or fonts are copied. Both the WebGL and WebGPU adapters upload
 * the same RGBA pixel buffer produced here, so the two renderers cannot drift apart.
 *
 * Heat is stored in a bounded Uint8Array. Each step seeds the bottom row with new fuel,
 * propagates heat upward with a small horizontal spread, then subtracts a random amount
 * of cooling. The PRNG is seeded so a fixed seed and step count reproduce a fixed frame.
 */

/*
 * Color ramps: six stops from black through the flame body to a hot white tip.
 * The four effect names select a ramp; `firePalette` may override it from the URL.
 */
export const palettes = {
	classic: [
		[0, 0, 0],
		[55, 0, 0],
		[160, 20, 0],
		[255, 90, 0],
		[255, 220, 35],
		[255, 255, 220],
	],
	matrix: [
		[0, 0, 0],
		[0, 30, 4],
		[0, 95, 15],
		[0, 180, 45],
		[75, 255, 100],
		[220, 255, 230],
	],
	blue: [
		[0, 0, 0],
		[0, 8, 50],
		[15, 40, 150],
		[30, 120, 240],
		[85, 220, 255],
		[235, 250, 255],
	],
	violet: [
		[0, 0, 0],
		[35, 0, 55],
		[95, 10, 140],
		[185, 35, 215],
		[245, 120, 255],
		[255, 230, 255],
	],
};

/*
 * One effect name selects fire; the color variant is a separate config value.
 * Keeping palettes out of effect names means gallery entries and URLs can vary
 * the look without multiplying renderer registrations.
 */
export const FIRE_EFFECT = "doomFire";
export const DEFAULT_FIRE_PALETTE = "matrix";
// `blend` is a temporal mode, not a fixed ramp: it crosses between two palettes.
export const BLEND_PALETTE = "blend";
export const FIRE_PALETTES = Object.freeze(Object.keys(palettes));
export const FIRE_VARIANTS = Object.freeze([...FIRE_PALETTES, BLEND_PALETTE]);

/** Whether an effect name selects the fire pipeline instead of the rain pipeline. */
export const isFireEffect = (effect) => effect === FIRE_EFFECT;

/** Whether a config value is a selectable fire palette variant. */
export const isFirePalette = (name) => FIRE_VARIANTS.includes(name);

/** Keep a number inside an inclusive interval. */
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Build a reusable cellular fire simulation.
 *
 * @param {object} [options]
 * @param {number} [options.width=160] grid columns
 * @param {number} [options.height=90] grid rows
 * @param {number} [options.seed=12345] PRNG seed
 * @param {number} [options.cooling=2] heat lost per step, 0..8
 * @param {number} [options.wind=0] horizontal bias, -2..2
 * @param {number} [options.intensity=1] bottom-row fuel multiplier, 0..1
 */
export function createFire({ width = 160, height = 90, seed = 12345, cooling = 2, wind = 0, intensity = 1 } = {}) {
	if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || width * height > 1048576) {
		throw new RangeError("invalid grid");
	}
	if (![cooling, wind, intensity, seed].every(Number.isFinite) || cooling < 0 || cooling > 8 || Math.abs(wind) > 2 || intensity < 0 || intensity > 1) {
		throw new RangeError("invalid settings");
	}

	let state = seed >>> 0;
	// Two buffers are swapped each step so propagation never reads values it just wrote.
	let a = new Uint8Array(width * height);
	let b = new Uint8Array(a.length);

	/** Linear congruential PRNG — deterministic across browsers and Node. */
	function rand() {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 4294967296;
	}

	/** Advance the simulation one tick and return the borrowed heat buffer. */
	function step() {
		const bottom = (height - 1) * width;
		for (let x = 0; x < width; x++) {
			b[bottom + x] = Math.round(36 * intensity * (0.8 + 0.2 * rand()));
		}
		for (let y = 0; y < height - 1; y++) {
			for (let x = 0; x < width; x++) {
				// Sample from the row below, with a small random/wind-driven lateral drift.
				const sx = Math.max(0, Math.min(width - 1, x + Math.round(wind + (rand() - 0.5) * 2)));
				const i = (y + 1) * width;
				const heat = (a[i + sx] * 2 + a[i + Math.max(0, sx - 1)] + a[i + Math.min(width - 1, sx + 1)]) / 4;
				b[y * width + x] = Math.max(0, Math.round(heat - rand() * cooling));
			}
		}
		[a, b] = [b, a];
		return a;
	}

	/** Return to the seeded, completely dark starting state. */
	function reset() {
		state = seed >>> 0;
		a.fill(0);
		b.fill(0);
	}

	return { width, height, step, reset, get heat() { return a; } };
}

/**
 * Build a 37-entry RGBA lookup table by interpolating the named palette's stops.
 * Heat values are 0..36, so table entry h*4 is the color for heat h.
 * @param {string} [name]
 * @returns {Uint8Array} 148 bytes
 */
export function makePalette(name = "classic") {
	if (!Object.hasOwn(palettes, name)) {
		throw new RangeError("unknown palette");
	}
	const stops = palettes[name];
	const table = new Uint8Array(37 * 4);
	for (let h = 0; h <= 36; h++) {
		const f = (h / 36) * (stops.length - 1);
		const i = Math.min(stops.length - 2, Math.floor(f));
		const t = f - i;
		for (let c = 0; c < 3; c++) {
			table[h * 4 + c] = Math.round(stops[i][c] * (1 - t) + stops[i + 1][c] * t);
		}
		table[h * 4 + 3] = 255;
	}
	return table;
}

/**
 * Convert a heat buffer into RGBA pixels using a palette lookup table.
 * Reuses `out` when supplied so the renderers allocate nothing per frame.
 * @param {Uint8Array} heat
 * @param {Uint8Array} table
 * @param {Uint8ClampedArray} [out]
 */
export function colorize(heat, table, out = new Uint8ClampedArray(heat.length * 4)) {
	if (table.length !== 148 || out.length !== heat.length * 4) {
		throw new RangeError("bad buffer size");
	}
	for (let i = 0; i < heat.length; i++) {
		const k = Math.min(36, heat[i]) * 4;
		out.set(table.subarray(k, k + 4), i * 4);
	}
	return out;
}

/**
 * Convert heat to pixels using the row/band palette table from the blend wave.
 * `table` holds one 148-byte ramp per (row, band); `width` maps a pixel index to both.
 */
export function colorizeRows(heat, table, out, width, bands = 1) {
	const height = heat.length / width;
	if (!Number.isInteger(height) || table.length !== 148 * height * bands || out.length !== heat.length * 4) {
		throw new RangeError("bad buffer size");
	}
	for (let i = 0; i < heat.length; i++) {
		const row = Math.floor(i / width);
		const band = Math.min(bands - 1, Math.floor(((i % width) * bands) / width));
		const k = Math.min(36, heat[i]) * 4;
		const base = (row * bands + band) * 148 + k;
		out.set(table.subarray(base, base + 4), i * 4);
	}
	return out;
}

/**
 * Rising color wave used by `firePalette=blend`.
 *
 * Rather than fading the whole screen at once, this keeps one lookup table per row.
 * The bottom rows start changing first and the wavefront travels upward: at any
 * moment the flames near the fuel are the new color while the top still holds the
 * old one. Once the front reaches the top, a new random pair and duration are chosen
 * and the next wave begins from the bottom.
 *
 * The starting ramp, destination ramp and transition length come from the seeded
 * PRNG, so a fixed seed reproduces the same sequence. Tables are reused in place;
 * no allocation happens during rendering.
 *
 * @param {object} [options]
 * @param {number} [options.seed=12345]
 * @param {number|null} [options.duration=null] fixed milliseconds, or random 4–12 s
 * @param {number} [options.height=64] simulation rows
 * @param {number} [options.bands=48] vertical bands with independent wave speeds
 * @param {number} [options.wave=0.6] fraction of the transition used by the rising front
 * @param {() => number} [options.now]
 */
export function createPaletteBlend({ seed = 12345, duration = null, height = 64, bands = 48, wave = 0.6, now = () => performance.now() } = {}) {
	let state = seed >>> 0;
	const rand = () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 4294967296;
	};
	const fixedDuration = Number.isFinite(duration) && duration > 0 ? duration : null;
	const nextSpan = () => fixedDuration ?? 4000 + rand() * 8000;
	const tables = FIRE_PALETTES.map((name) => makePalette(name));
	const bandCount = Math.max(1, Math.floor(bands));
	// Each vertical band has its own ramp per row, so the rising color boundary is
	// ragged instead of a straight horizontal line. Row 0 is the top of the screen.
	const table = new Uint8Array(148 * height * bandCount);
	const speeds = Array.from({ length: bandCount }, () => 1 + rand() * 0.4);
	const front = clamp(wave, 0.1, 0.95);

	const pick = (except) => {
		let index = except;
		while (index === except) {
			index = Math.floor(rand() * tables.length);
		}
		return index;
	};

	let fromIndex = Math.floor(rand() * tables.length);
	let toIndex = pick(fromIndex);
	let started = now();
	let span = nextSpan();

	const update = (time) => {
		let progress = (time - started) / span;
		if (progress >= 1) {
			// A completed wave starts the next one, again from the bottom.
			fromIndex = toIndex;
			toIndex = pick(fromIndex);
			started = time;
			span = nextSpan();
			progress = 0;
		}
		const from = tables[fromIndex];
		const to = tables[toIndex];
		for (let band = 0; band < bandCount; band++) {
			// A faster band's boundary is already higher at the same moment.
			const localProgress = progress * speeds[band];
			for (let y = 0; y < height; y++) {
				// 0 at the bottom row, 1 at the top row.
				const fromBottom = (height - 1 - y) / (height - 1);
				const t = clamp((localProgress - fromBottom * front) / (1 - front), 0, 1);
				const base = (y * bandCount + band) * 148;
				for (let i = 0; i < 148; i++) {
					table[base + i] = Math.round(from[i] * (1 - t) + to[i] * t);
				}
			}
		}
		return table;
	};

	return { table, update, height, bands: bandCount };
}

/**
 * Map a renderer config to createFireFrame options. Keeping this translation in one
 * place means both GPU passes honour the same URL parameters and motion preferences.
 * @param {object} config
 */
export function fireFrameOptions(config = {}) {
	const prefersReducedMotion =
		typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
	return {
		seed: config.fireSeed ?? 12345,
		cooling: config.fireCooling ?? 0.85,
		wind: config.fireWind ?? 0,
		intensity: config.fireIntensity ?? 1,
		palette: isFirePalette(config.firePalette) ? config.firePalette : DEFAULT_FIRE_PALETTE,
		blendDuration: Number.isFinite(config.fireBlendDuration) ? config.fireBlendDuration : null,
		// The simulation may run slower than the render loop, never faster than its target.
		fps: Math.min(config.fireFps ?? 30, config.fps ?? 60),
		reducedMotion: config.fireReducedMotion ?? prefersReducedMotion,
		once: !!config.once,
	};
}

/**
 * A warmed-up, fixed-resolution frame shared by both GPU renderers.
 *
 * The grid is 160x64 regardless of display size: the GPU pass scales the texture.
 * `advance()` uses a fixed 30 Hz (or lower) step with a catch-up limit of three
 * steps; a hidden tab resets the clock instead of burning catch-up steps.
 *
 * @param {string} effect must be FIRE_EFFECT
 * @param {() => number} [now] injectable clock for deterministic tests
 * @param {object} [options] see fireFrameOptions
 */
export function createFireFrame(effect, now = () => performance.now(), options = {}) {
	if (!isFireEffect(effect)) {
		throw new RangeError("unknown fire effect");
	}

	const width = 160;
	const height = 64;
	const {
		seed = 12345,
		cooling = 0.85,
		wind = 0,
		intensity = 1,
		palette = DEFAULT_FIRE_PALETTE,
		blendDuration = null,
		fps = 30,
		reducedMotion = false,
		once = false,
	} = options;

	const fire = createFire({ width, height, seed, cooling, wind, intensity });
	// A blend owns per-row mutable tables; fixed palettes use a single read-only one.
	const blender = palette === BLEND_PALETTE ? createPaletteBlend({ seed, duration: blendDuration, height, now }) : null;
	const table = blender ? blender.table : makePalette(palette);
	const pixels = new Uint8Array(width * height * 4);
	const paint = blender
		? () => colorizeRows(fire.heat, table, pixels, width, blender.bands)
		: () => colorize(fire.heat, table, pixels);
	const stepInterval = 1000 / clamp(fps, 1, 60);
	const staticFrame = reducedMotion || once;

	// Warm up before the first paint so visitors never see an empty black grid.
	for (let i = 0; i < height; i++) {
		fire.step();
	}
	blender?.update(now());
	paint();

	let last = now();

	return {
		width,
		height,
		pixels,
		staticFrame,
		advance() {
			// Browsers suspend requestAnimationFrame while hidden; do not replay missed steps.
			if (typeof document !== "undefined" && document.hidden) {
				last = now();
				return false;
			}
			if (staticFrame) {
				return false;
			}
			const time = now();
			const steps = Math.min(3, Math.max(0, Math.floor((time - last) / stepInterval)));
			if (!steps) {
				return false;
			}
			last = time;
			for (let i = 0; i < steps; i++) {
				fire.step();
			}
			blender?.update(time);
			paint();
			return true;
		},
	};
}
