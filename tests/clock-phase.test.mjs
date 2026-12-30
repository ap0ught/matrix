/**
 * Regression tests for the Matrix date/time drop (js/clock.js).
 *
 * The phase maths is what the whole overlay hangs off: hold for the first ten seconds of the
 * minute, then fall for the remaining fifty, and nothing drawn in between. Plain-text/numeric
 * checks, no browser. The browser smoke test is tests/matrix-clock.spec.js.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	CLOCK_FALL_BRIGHTNESS,
	CLOCK_FALL_SECONDS,
	CLOCK_HOLD_SECONDS,
	PHONE_LAYOUT_MAX_SHORT_SIDE,
	clockLines,
	clockPhase,
	glyphCycleHz,
	isPhoneLayout,
	paletteColorAt,
	peelDelay,
	rainCell,
	rainFallSpeed,
	shouldShowClock,
} from "../js/clock.js";

/** A Date at the given second of the minute. */
const atSecond = (second) => {
	const date = new Date(2026, 9, 1, 21, 39, second);
	return date;
};

const hsl = (h, s, l) => ({ space: "hsl", values: [h, s, l] });

/** The default matrixcode palette from js/config.js. */
const GREEN_MODE = {
	palette: [
		{ color: hsl(0.3, 0.9, 0.0), at: 0.0 },
		{ color: hsl(0.3, 0.9, 0.2), at: 0.2 },
		{ color: hsl(0.3, 0.9, 0.7), at: 0.7 },
		{ color: hsl(0.3, 0.9, 0.8), at: 0.8 },
	],
};

describe("clockLines", () => {
	it("puts the date and the time on their own lines", () => {
		// 2026-10-01 is a Thursday.
		assert.deepEqual(clockLines(atSecond(0)), ["THU 01 OCT 2026", "21:39:00"]);
		assert.deepEqual(clockLines(atSecond(7)), ["THU 01 OCT 2026", "21:39:07"]);
	});

	it("zero-pads single digit components", () => {
		const date = new Date(2026, 0, 2, 3, 4, 5);
		assert.deepEqual(clockLines(date), ["FRI 02 JAN 2026", "03:04:05"]);
	});
});

describe("rainFallSpeed", () => {
	// Defaults from js/config.js: fallSpeed 0.3, raindropLength 0.75, animationSpeed 1,
	// numColumns 80 (the grid is square), glyphVerticalSpacing 1.
	const defaults = { fallSpeed: 0.3, raindropLength: 0.75, animationSpeed: 1, numColumns: 80, glyphVerticalSpacing: 1 };

	it("follows the raindrop maths: 100 * raindropLength * fallSpeed cells per second", () => {
		// 100 * 0.75 * 0.3 = 22.5 cells/s, each cell 875/80 px tall, at a 0.75 column offset.
		assert.ok(Math.abs(rainFallSpeed(defaults, 875, 0.75) - 22.5 * (875 / 80) * 0.75) < 1e-6);
	});

	it("scales with the viewport, the speed settings and the column offset", () => {
		const base = rainFallSpeed(defaults, 875, 0.75);
		assert.ok(Math.abs(rainFallSpeed(defaults, 1750, 0.75) / base - 2) < 1e-6);
		assert.ok(Math.abs(rainFallSpeed({ ...defaults, fallSpeed: 0.6 }, 875, 0.75) / base - 2) < 1e-6);
		assert.ok(Math.abs(rainFallSpeed(defaults, 875, 1) / base - 1 / 0.75) < 1e-6);
	});

	it("crosses a tall phone screen in a few seconds, like the rain does", () => {
		const speed = rainFallSpeed(defaults, 1000, 0.5);
		assert.ok(speed > 100 && speed < 400, `expected a rain-like speed, got ${speed}`);
	});
});

describe("glyphCycleHz", () => {
	it("turns the per-frame cycleSpeed into glyph changes per second", () => {
		// cycleSpeed 0.03 at 60fps is ~1.8 rolls a second, as in rainPass.symbol.frag.glsl.
		assert.ok(Math.abs(glyphCycleHz({ cycleSpeed: 0.03, animationSpeed: 1 }) - 1.8) < 1e-9);
		assert.ok(Math.abs(glyphCycleHz({ cycleSpeed: 0.03, animationSpeed: 2 }) - 3.6) < 1e-9);
	});
});

describe("clockPhase", () => {
	it("holds for the first ten seconds of the minute", () => {
		for (let second = 0; second < CLOCK_HOLD_SECONDS; second++) {
			const phase = clockPhase(atSecond(second));
			assert.equal(phase.phase, "hold", `second ${second} should hold`);
			assert.equal(phase.elapsed, 0);
		}
	});

	it("falls from the eleventh second onwards", () => {
		assert.equal(clockPhase(atSecond(CLOCK_HOLD_SECONDS)).phase, "fall");
		assert.equal(clockPhase(atSecond(CLOCK_HOLD_SECONDS)).elapsed, 0);
		assert.equal(clockPhase(atSecond(59)).phase, "fall");
	});

	it("never draws anything once the hold is over and the fall is finished", () => {
		// The slowest column should be clear of the screen well before the minute rolls over.
		const fall = rainFallSpeed({}, 1000, 0.5);
		assert.ok((1000 + 200) / fall < CLOCK_FALL_SECONDS, `the fall should finish inside the minute`);
	});

	it("advances monotonically through the fall", () => {
		let previous = -1;
		for (let second = CLOCK_HOLD_SECONDS; second < 60; second++) {
			const { elapsed } = clockPhase(atSecond(second));
			assert.ok(elapsed > previous, `elapsed went backwards at second ${second}`);
			previous = elapsed;
		}
		assert.ok(previous <= CLOCK_FALL_SECONDS);
	});
});

describe("isPhoneLayout", () => {
	// Portrait and landscape sizes for the same phone, which is why the short side is the test.
	const phonePortrait = [420, 860];
	const phoneLandscape = [860, 420];
	const desktop = [1440, 900];

	it("is a short-side test, inclusive at the breakpoint", () => {
		assert.equal(isPhoneLayout(420, 860), true);
		assert.equal(isPhoneLayout(PHONE_LAYOUT_MAX_SHORT_SIDE, 900), true);
		assert.equal(isPhoneLayout(900, PHONE_LAYOUT_MAX_SHORT_SIDE), true);
		assert.equal(isPhoneLayout(PHONE_LAYOUT_MAX_SHORT_SIDE + 1, 900), false);
		assert.equal(isPhoneLayout(1440, 900), false);
	});

	it("survives being turned sideways", () => {
		// A width-only breakpoint would hide the clock the moment the phone is rotated, which is
		// the orientation this looks best in.
		assert.equal(isPhoneLayout(...phonePortrait), true);
		assert.equal(isPhoneLayout(...phoneLandscape), true);
		assert.equal(isPhoneLayout(...desktop), false);
	});

	it("treats an unknown viewport as not a phone", () => {
		assert.equal(isPhoneLayout(undefined, undefined), false);
		assert.equal(isPhoneLayout(0, 0), false);
	});
});

describe("shouldShowClock", () => {
	const phone = { viewportWidth: 420, viewportHeight: 860, isFullscreen: true };
	const phoneNoFullscreen = { ...phone, isFullscreen: false };
	const phoneLandscape = { viewportWidth: 860, viewportHeight: 420, isFullscreen: true };
	const desktopFullscreen = { viewportWidth: 1440, viewportHeight: 900, isFullscreen: true };
	const desktop = { viewportWidth: 1440, viewportHeight: 900, isFullscreen: false };

	it("in auto mode needs the phone layout AND fullscreen", () => {
		assert.equal(shouldShowClock("auto", phone), true);
		assert.equal(shouldShowClock("auto", phoneLandscape), true, "rotated but still a phone in fullscreen");
		assert.equal(shouldShowClock("auto", phoneNoFullscreen), false, "a phone in a browser tab has chrome to look at");
		assert.equal(shouldShowClock("auto", desktopFullscreen), false, "a narrow desktop window is not a phone");
		assert.equal(shouldShowClock("auto", desktop), false);
	});

	it("treats an unset or unrecognised setting as auto", () => {
		assert.equal(shouldShowClock(undefined, phone), true);
		assert.equal(shouldShowClock(null, phone), true);
		assert.equal(shouldShowClock("AUTO", phone), true);
		assert.equal(shouldShowClock("auto", desktop), false);
	});

	it("lets an explicit true override the environment, and false always wins", () => {
		assert.equal(shouldShowClock(true, desktop), true);
		assert.equal(shouldShowClock("true", desktop), true);
		assert.equal(shouldShowClock("1", desktop), true);
		assert.equal(shouldShowClock(false, phone), false);
		assert.equal(shouldShowClock("false", phone), false);
		assert.equal(shouldShowClock("0", phone), false);
	});

	it("never shows in a normal browser tab, whatever the width", () => {
		for (const [width, height] of [
			[320, 640],
			[420, 860],
			[600, 900],
			[1920, 1080],
		]) {
			assert.equal(shouldShowClock("auto", { viewportWidth: width, viewportHeight: height, isFullscreen: false }), false, `${width}x${height}`);
		}
	});
});

describe("rainCell", () => {
	it("divides the viewport by the glyph grid", () => {
		// Defaults: numColumns 80, glyphVerticalSpacing 1, not volumetric.
		const cell = rainCell({ numColumns: 80, glyphVerticalSpacing: 1 }, 420, 860);
		assert.equal(cell.columns, 80);
		assert.equal(cell.rows, 80);
		assert.ok(Math.abs(cell.cellWidth - 420 / 80) < 1e-9);
		assert.ok(Math.abs(cell.cellHeight - 860 / 80) < 1e-9);
	});

	it("makes cells taller than wide on a portrait phone, which is the mismatch a clock cannot fake", () => {
		const cell = rainCell({ numColumns: 80 }, 420, 860);
		assert.ok(cell.cellHeight > cell.cellWidth, `expected portrait cells to be tall, got ${cell.cellWidth}x${cell.cellHeight}`);
	});

	it("stretches the cell height with glyphVerticalSpacing but not the width", () => {
		const tight = rainCell({ numColumns: 80, glyphVerticalSpacing: 1 }, 420, 860);
		const loose = rainCell({ numColumns: 80, glyphVerticalSpacing: 1.5 }, 420, 860);
		assert.equal(loose.cellWidth, tight.cellWidth);
		assert.ok(Math.abs(loose.cellHeight / tight.cellHeight - 1.5) < 1e-9);
	});

	it("widens the grid in volumetric mode, as rainPass.js does", () => {
		const flat = rainCell({ numColumns: 80, volumetric: false, density: 1 }, 420, 860);
		const volumetric = rainCell({ numColumns: 80, volumetric: true, density: 0.5 }, 420, 860);
		assert.equal(flat.columns, 80);
		assert.equal(volumetric.columns, 40);
		assert.equal(volumetric.rows, 80, "rows stay at numColumns");
		// Half the columns means each cell is twice as wide; rows are unchanged.
		assert.ok(Math.abs(volumetric.cellWidth / flat.cellWidth - 2) < 1e-9);
		assert.equal(volumetric.cellHeight, flat.cellHeight);
	});

	it("ignores resolution, which changes the backing store but not the CSS size of a cell", () => {
		const a = rainCell({ numColumns: 80, resolution: 0.75 }, 420, 860);
		const b = rainCell({ numColumns: 80, resolution: 1 }, 420, 860);
		assert.deepEqual(a, b);
	});
});

describe("paletteColorAt", () => {
	const channels = (css) => css.match(/\d+/g).map(Number);

	it("returns the ramp's own endpoints at the stops", () => {
		// hsl(0.3, 0.9, 0.0) is black; the 0.8 stop is the brightest green in the ramp.
		assert.deepEqual(channels(paletteColorAt(GREEN_MODE, 0.0)), [0, 0, 0]);
		const top = channels(paletteColorAt(GREEN_MODE, 0.8));
		assert.ok(top[1] > 200 && top[0] < top[1], `expected a bright green, got ${top}`);
	});

	it("interpolates between the stops that bracket the brightness", () => {
		// Between the 0.2 (dark) and 0.7 (bright) stops, so strictly between the two.
		const mid = channels(paletteColorAt(GREEN_MODE, 0.45));
		const low = channels(paletteColorAt(GREEN_MODE, 0.2));
		const high = channels(paletteColorAt(GREEN_MODE, 0.7));
		for (let i = 0; i < 3; i++) {
			assert.ok(mid[i] > Math.min(low[i], high[i]) && mid[i] < Math.max(low[i], high[i]), `channel ${i}: ${mid[i]} not between ${low[i]} and ${high[i]}`);
		}
	});

	it("changes with the mode, so it is not a hardcoded green", () => {
		const green = channels(paletteColorAt(GREEN_MODE, 0.5));
		// A cyan mode from js/config.js: hue 0.4 instead of 0.3.
		const cyanMode = {
			palette: [
				{ color: hsl(0.4, 0.8, 0.0), at: 0.0 },
				{ color: hsl(0.4, 0.8, 0.5), at: 0.5 },
				{ color: hsl(0.4, 0.8, 1.0), at: 1.0 },
			],
		};
		const cyan = channels(paletteColorAt(cyanMode, 0.5));
		assert.notDeepEqual(green, cyan, "a different ramp produced the same colour");
	});

	it("clamps outside the ramp instead of extrapolating", () => {
		assert.deepEqual(channels(paletteColorAt(GREEN_MODE, -1)), channels(paletteColorAt(GREEN_MODE, 0)));
		assert.deepEqual(channels(paletteColorAt(GREEN_MODE, 5)), channels(paletteColorAt(GREEN_MODE, 1)));
	});

	it("carries alpha through as rgba, and omits it at full opacity", () => {
		assert.match(paletteColorAt(GREEN_MODE, 0.8, 1), /^rgb\(/);
		assert.match(paletteColorAt(GREEN_MODE, 0.8, 0.25), /^rgba\(.*, 0\.250\)$/);
	});

	it("falls back to a single colour when there is no palette, rather than throwing", () => {
		assert.match(paletteColorAt({}, 0.85), /^rgb\(/);
		assert.match(paletteColorAt(null, 0.85), /^rgb\(/);
		assert.match(paletteColorAt({ palette: [] }, 0.85), /^rgb\(/);
	});

	it("does not care what order the stops are declared in", () => {
		const shuffled = { palette: [...GREEN_MODE.palette].reverse() };
		assert.deepEqual(channels(paletteColorAt(shuffled, 0.5)), channels(paletteColorAt(GREEN_MODE, 0.5)));
	});
});

describe("peelDelay", () => {
	it("is stable for a given character within a minute, so it does not jitter frame to frame", () => {
		for (let i = 0; i < 16; i++) {
			assert.equal(peelDelay(i, 12345, 0.6), peelDelay(i, 12345, 0.6), `character ${i} moved between frames`);
		}
	});

	it("reshuffles between minutes", () => {
		const first = Array.from({ length: 16 }, (_, i) => peelDelay(i, 1000, 0.6));
		const second = Array.from({ length: 16 }, (_, i) => peelDelay(i, 1001, 0.6));
		assert.notDeepEqual(first, second, "two minutes produced the same release order");
	});

	it("does not release the characters in index order", () => {
		// The whole point: a tidy left-to-right diagonal wave reads as an animation of a clock
		// rather than as the clock coming apart.
		const order = Array.from({ length: 16 }, (_, i) => peelDelay(i, 777, 0.6));
		let inversions = 0;
		for (let i = 0; i < order.length - 1; i++) if (order[i] > order[i + 1]) inversions++;
		assert.ok(inversions >= 4, `expected a shuffled order, got only ${inversions} inversions in ${order.map((d) => d.toFixed(2)).join(",")}`);
	});

	it("keeps every character inside the spread window", () => {
		for (let i = 0; i < 64; i++) {
			for (const seed of [0, 1, 999, 123456]) {
				const d = peelDelay(i, seed, 0.6);
				assert.ok(d >= 0 && d < 0.6, `character ${i} seed ${seed} got ${d}`);
			}
		}
	});

	it("scales with the spread it is given", () => {
		assert.ok(Math.abs(peelDelay(3, 42, 1.2) - peelDelay(3, 42, 0.6) * 2) < 1e-12);
	});
});

describe("fall brightness", () => {
	it("settles at or below the header's ramp position, so the clock never out-shines where it came from", () => {
		// Rendered pixels cannot prove this: the header is a blurred fillText glyph with a glow and its
		// alpha-weighted mean lands below the colour it asked for, while an atlas glyph lands on it. The
		// constants are the honest place to assert the ordering.
		assert.ok(CLOCK_FALL_BRIGHTNESS <= 0.85, `fall brightness ${CLOCK_FALL_BRIGHTNESS} is above the header's 0.85`);
	});

	it("stays in the upper half of the ramp, where the rain's own glyphs live", () => {
		// Below this the clock is dimmer than the background it is joining, which measured as a fall
		// nobody can see: an effect that vanishes is not a blend.
		assert.ok(CLOCK_FALL_BRIGHTNESS >= 0.6, `fall brightness ${CLOCK_FALL_BRIGHTNESS} is too dim to see against the rain`);
	});

	it("produces a colour on the ramp that is genuinely dimmer than the header's", () => {
		const hsl = (h, s, l) => ({ space: "hsl", values: [h, s, l] });
		const config = {
			palette: [
				{ color: hsl(0.3, 0.9, 0.0), at: 0.0 },
				{ color: hsl(0.3, 0.9, 0.2), at: 0.2 },
				{ color: hsl(0.3, 0.9, 0.7), at: 0.7 },
				{ color: hsl(0.3, 0.9, 0.8), at: 0.8 },
			],
		};
		const green = (css) => Number(css.match(/\d+/g)[1]);
		assert.ok(green(paletteColorAt(config, CLOCK_FALL_BRIGHTNESS)) <= green(paletteColorAt(config, 0.85)));
	});
});
