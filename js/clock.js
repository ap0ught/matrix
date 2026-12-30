/**
 * Matrix Date/Time Drop
 *
 * "The Oracle will show you how."
 *
 * A DOM overlay that stamps the current date and time at the top of the screen at the start of
 * every minute, holds it, then lets it peel off and fall out of frame with scrambled glyph trails —
 * the digital clock from the films, in a `<canvas>` on top of whichever renderer is running.
 *
 * Two rules shape everything here:
 *
 * 1. **Only in the phone layout, and only in fullscreen.** `auto` resolves to both, re-evaluated
 *    live: you rotate the phone or leave fullscreen and the clock goes away and comes back. A
 *    desktop browser tab never gets it. See `shouldShowClock`.
 *
 * 2. **It has to become the rain.** Every visual quantity is derived from the same config the rain
 *    reads, not chosen here: the fall speed comes from the raindrop maths, the glyph colour is
 *    sampled from the mode's own palette ramp, and the glyph size shrinks onto the rain's own cell
 *    grid and snaps to its column. By the bottom of the screen a falling digit is the same size,
 *    the same colour and the same column as a rain glyph — there is nothing left to tell apart.
 *    Hardcoding a green, a font size or a column pitch is what made the previous version read as
 *    a separate effect pasted over the top.
 *
 * Kept out of the WebGL pipeline on purpose: the rain renders from a fixed MSDF atlas, so an
 * arbitrary string has no glyphs to sample. This is a plain 2D canvas above it.
 *
 * The pure parts — `clockLines`, `clockPhase`, `rainFallSpeed`, `rainCell`, `paletteColorAt`,
 * `shouldShowClock` — carry no DOM and are unit tested in tests/clock-phase.test.mjs. The browser
 * smoke test is tests/matrix-clock.spec.js.
 */

import colorToRGB from "./colorToRGB.js";
import { createGlyphSource } from "./msdfGlyphs.js";

/** How long the text hangs at the top before it starts falling. */
export const CLOCK_HOLD_SECONDS = 10;

/**
 * Longest the fall phase can take — an upper bound, not a promise that anything is drawn for this
 * long. Because the fall runs at the rain's own speed, on a phone the glyphs are actually
 * off-screen three to six seconds in and the canvas is empty for the rest of the phase. That is
 * the intended look: the clock stamps once a minute and drops, like a real drop. The shrink onto
 * the rain grid therefore has to be finished early (see CLOCK_SHRINK_FRACTION) or it is never seen.
 */
export const CLOCK_FALL_SECONDS = 50;

/**
 * How far down the screen a falling glyph gets before it has finished shrinking onto a rain cell,
 * as a fraction of the distance from the header to the bottom edge.
 *
 * Distance, not seconds, on purpose: the fall lasts three to six seconds and the per-column speed
 * varies by 2x, so a time-based shrink finishes at a wildly different point in the descent
 * depending on which column a glyph is in. Expressed as a fraction of the screen, a glyph is the
 * same size at the same place on the way down regardless.
 */
export const CLOCK_SHRINK_FRACTION = 0.85;

/**
 * The ramp position a falling glyph settles at.
 *
 * This is the one number that decides whether the fall is watchable. Measured over the clock's own
 * canvas, with the rain excluded:
 *
 *   settling at 0.55 -> peak 1,876 painted px, brightest channel 156
 *   settling at 0.80 -> the rain's own glyphs sit here, so the falling clock is as bright as the
 *                       background it is joining and reads as part of it
 *
 * Anything lower makes the clock *dimmer than the rain*, at which point it stops being a blend and
 * just disappears — which is not the effect. Anything higher than the rain's own bright glyphs is
 * not blending either. So this sits at the rain's level, not below it.
 */
export const CLOCK_FALL_BRIGHTNESS = 0.8;

/**
 * How long a falling character waits before it lets go, as a fraction of the peel spread.
 *
 * Deterministic in (index, seed) so it does not jitter frame to frame, and seeded per minute so
 * each drop breaks differently. Releasing the characters in index order instead made the clock peel
 * left to right in a tidy diagonal wave, which reads as an animation of a clock rather than as the
 * clock coming apart.
 *
 * @param {number} index - position in the line
 * @param {number} seed - changes every minute
 * @param {number} spreadSeconds - the full window characters are released over
 * @returns {number} seconds to wait
 */
export function peelDelay(index, seed, spreadSeconds) {
	const hash = (Math.imul(index + 1, 2654435761) ^ Math.imul(seed + 1, 40503)) >>> 0;
	return (((hash >>> 8) % 10000) / 10000) * spreadSeconds;
}

/** Glyphs the falling characters scramble through — the rain's alphabet, digits and a few marks. */
const SCRAMBLE_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:><[]{}*+-=?!$#@%&";

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** Assumed frame rate when converting `cycleSpeed` (per frame) into glyph changes per second. */
const ASSUMED_FPS = 60;

/** Courier New is not guaranteed metrically uniform everywhere; this is the advance we lay out on. */
const MONOSPACE_ADVANCE = 0.6;

const pad2 = (n) => String(n).padStart(2, "0");

/**
 * The two lines the Matrix clock shows: the date, then the time to the second.
 * @param {Date} date
 * @returns {[string, string]}
 */
export function clockLines(date) {
	const dateLine = `${DAYS[date.getDay()]} ${pad2(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
	const timeLine = `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
	return [dateLine, timeLine];
}

/**
 * The rain's downward speed in pixels per second, for a column falling at `columnSpeedOffset` times
 * the average rate.
 *
 * Mirrors shaders/glsl/rainPass.raindrop.frag.glsl: a cell scrolls by
 * `100 * raindropLength * fallSpeed * columnSpeedOffset` cells per unit of sim time, a cell is
 * `glyphVerticalSpacing / rows` of the screen tall (the grid is square in cells), and sim time runs
 * at `animationSpeed`.
 *
 * @param {Object} config - Matrix config
 * @param {number} viewportHeight - CSS pixels
 * @param {number} [columnSpeedOffset] - 0.5..1, the rain's per-column speed variation
 * @returns {number} pixels per second
 */
export function rainFallSpeed(config, viewportHeight, columnSpeedOffset = 0.75) {
	const { fallSpeed = 0.3, raindropLength = 0.75, animationSpeed = 1, numColumns = 80, glyphVerticalSpacing = 1 } = config ?? {};
	const cellsPerSecond = 100 * raindropLength * fallSpeed * animationSpeed * columnSpeedOffset;
	return cellsPerSecond * ((glyphVerticalSpacing / rainCell(config, 1, 1).rows) * viewportHeight);
}

/**
 * The rain's grid in CSS pixels: how tall and wide one glyph cell is, and how many rows and columns
 * there are.
 *
 * From js/webgl/rainPass.js and shaders/glsl/rainPass.vert.glsl: the state textures are
 * `numColumns x numRows` with `numRows = config.numColumns`, and `pos.xy *= screenSize` maps that
 * grid onto the canvas, so a cell is `viewportWidth / columns` across and `viewportHeight / rows`
 * down. `glyphVerticalSpacing` stretches the quad vertically, so it scales the cell height without
 * changing the pitch.
 *
 * `config.resolution` deliberately does not appear here. It scales the canvas *backing store*, so
 * it changes how many device pixels a cell is drawn with but not how large the cell looks in CSS
 * pixels — the clock already lives on a device-pixel-ratio canvas of its own.
 *
 * @param {Object} config - Matrix config
 * @param {number} viewportWidth - CSS pixels
 * @param {number} viewportHeight - CSS pixels
 * @returns {{cellWidth: number, cellHeight: number, columns: number, rows: number}}
 */
export function rainCell(config, viewportWidth, viewportHeight) {
	const { numColumns = 80, glyphVerticalSpacing = 1, density = 1 } = config ?? {};
	// Volumetric mode widens the grid (js/webgl/rainPass.js: floor(numColumns * density)).
	const columns = config?.volumetric ? Math.floor(numColumns * density) : numColumns;
	const rows = numColumns;
	return { columns, rows, cellWidth: viewportWidth / columns, cellHeight: (viewportHeight / rows) * glyphVerticalSpacing };
}

/** 0..1 channel triple to a CSS colour. */
const rgbaString = ([r, g, b], alpha) => {
	const to255 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
	return alpha >= 1 ? `rgb(${to255(r)}, ${to255(g)}, ${to255(b)})` : `rgba(${to255(r)}, ${to255(g)}, ${to255(b)}, ${alpha.toFixed(3)})`;
};

/**
 * Sample a mode's palette ramp at a given brightness, as a CSS colour.
 *
 * `config.palette` is the same ramp the rain colour-maps its glyphs through — a sorted list of
 * `{color: {space, values}, at}` stops. Interpolating between the two stops that bracket
 * `brightness` is what makes the clock change hue with the mode: the neomatrixology yellow and the
 * cyan modes are the same code with a different ramp, and a hardcoded green is wrong in all of them.
 *
 * @param {Object} config - Matrix config
 * @param {number} brightness - 0..1
 * @param {number} [alpha] - 0..1
 * @returns {string} a CSS `rgb()`/`rgba()` string
 */
export function paletteColorAt(config, brightness, alpha = 1) {
	const ramp = config?.palette;
	if (!Array.isArray(ramp) || ramp.length === 0) {
		// No ramp to sample — fall back to the rain's accent rather than inventing a green.
		return rgbaString(colorToRGB({ space: "hsl", values: [0.3, 0.9, 0.72] }), alpha);
	}
	const stops = [...ramp].sort((a, b) => a.at - b.at);
	const clamped = Math.min(1, Math.max(0, brightness));
	let lower = stops[0];
	let upper = stops[stops.length - 1];
	for (let i = 0; i < stops.length - 1; i++) {
		if (clamped >= stops[i].at && clamped <= stops[i + 1].at) {
			lower = stops[i];
			upper = stops[i + 1];
			break;
		}
	}
	const span = upper.at - lower.at;
	const t = span > 0 ? (clamped - lower.at) / span : 0;
	const from = colorToRGB(lower.color);
	const to = colorToRGB(upper.color);
	return rgbaString(
		from.map((channel, i) => channel + (to[i] - channel) * t),
		alpha,
	);
}

/**
 * How often the rain re-rolls a cell's glyph, in glyph changes per second — `cycleSpeed` is per
 * frame in rainPass.symbol.frag.glsl.
 * @param {Object} config - Matrix config
 * @returns {number}
 */
export function glyphCycleHz(config) {
	const { cycleSpeed = 0.03, animationSpeed = 1 } = config ?? {};
	return Math.max(0.5, animationSpeed * cycleSpeed * ASSUMED_FPS);
}

/**
 * Where in its minute the clock is, and how long the fall has been running.
 *
 * @param {Date} date
 * @returns {{ phase: "hold" | "fall" | "idle", elapsed: number, secondsIntoMinute: number }}
 *   `elapsed` is seconds into the fall; `idle` means nothing should be drawn.
 */
export function clockPhase(date) {
	const secondsIntoMinute = date.getSeconds();
	if (secondsIntoMinute < CLOCK_HOLD_SECONDS) {
		return { phase: "hold", elapsed: 0, secondsIntoMinute };
	}
	return { phase: "fall", elapsed: secondsIntoMinute - CLOCK_HOLD_SECONDS, secondsIntoMinute };
}

/**
 * Shortest viewport side, in CSS pixels, at or below which we are on the phone layout.
 *
 * The *short side*, not the width, because width alone gets landscape wrong: a phone on its side is
 * ~850px wide and would fall outside any portrait breakpoint, so the clock would vanish the moment
 * you turned the phone — which is the orientation it looks best in. The short side is also the
 * standard way to say "small screen" without a user-agent or a touch test, which matters because a
 * touchscreen laptop is not a phone. 600px is the conventional small-screen breakpoint.
 */
export const PHONE_LAYOUT_MAX_SHORT_SIDE = 600;

/**
 * Is this the phone layout? True in either orientation.
 * @param {number} viewportWidth - CSS pixels
 * @param {number} viewportHeight - CSS pixels
 * @returns {boolean}
 */
export function isPhoneLayout(viewportWidth, viewportHeight) {
	const shortSide = Math.min(viewportWidth ?? 0, viewportHeight ?? 0);
	return shortSide > 0 && shortSide <= PHONE_LAYOUT_MAX_SHORT_SIDE;
}

/**
 * Should the clock be on screen?
 *
 * `auto` — the default — means **phone layout and fullscreen, both**. Either one alone is not
 * enough: a phone in a browser tab still has tabs and an address bar to look at, and a desktop
 * window at 500px wide is a narrow window, not a phone. This used to be `installed && touch`, which
 * showed the clock on any touchscreen laptop and hid it in the installed phone app.
 *
 * `fullscreen` means "no browser chrome": `document.fullscreenElement` or either of the two display
 * modes the manifest can put us in. An installed PWA reports `standalone` rather than `fullscreen`
 * on Android, and an installed app on a phone is the case this was asked for, so `standalone`
 * counts — but a plain browser tab reports neither and is excluded.
 *
 * @param {Object|boolean|string} setting - `dateTimeOverlay` from the config or URL
 * @param {{viewportWidth: number, viewportHeight: number, isFullscreen: boolean}} environment
 * @returns {boolean}
 */
export function shouldShowClock(setting, environment) {
	const { viewportWidth, viewportHeight, isFullscreen } = environment ?? {};
	if (setting === false) return false;
	if (setting === true) return true;
	if (typeof setting === "string") {
		const normalized = setting.trim().toLowerCase();
		if (normalized === "false" || normalized === "0") return false;
		if (normalized === "true" || normalized === "1") return true;
	}
	// Anything else, including "auto", falls through to the environment test.
	return isPhoneLayout(viewportWidth, viewportHeight) && isFullscreen === true;
}

/**
 * Read the facts `shouldShowClock` needs out of the browser.
 * @returns {{viewportWidth: number, viewportHeight: number, isFullscreen: boolean}}
 */
export function readClockEnvironment() {
	const inFullscreen =
		document.fullscreenElement != null || matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches;
	return { viewportWidth: window.innerWidth, viewportHeight: window.innerHeight, isFullscreen: inFullscreen };
}

/** Stable pseudo-random glyph so a character flickers between rolls without being pure noise. */
const scrambledGlyph = (index, roll) => {
	const seed = (index * 2654435761 + roll * 40503) >>> 0;
	return SCRAMBLE_CHARSET[seed % SCRAMBLE_CHARSET.length];
};

/** The rain's per-column speed variation: every column is a bit slower or faster than average. */
const columnSpeedOffset = (index) => {
	const seed = (index * 374761393 + 668265263) >>> 0;
	return 0.5 + (((seed >>> 8) % 1000) / 1000) * 0.5;
};

/**
 * The Matrix date/time overlay.
 */
/**
 * The glyph a falling character becomes.
 *
 * A character some loaded atlas has keeps its meaning. One no atlas has — every Latin letter, and `6`,
 * which is absent from every mode in the project — becomes a pseudo-random glyph from the same charset
 * instead. It re-rolls on the rain's cadence, so it reads as the character corrupting rather than as a
 * substitute, and a wrong digit would otherwise be a lie about what time it is.
 *
 * @param {string} character
 * @param {number} index - position in the line, for a stable per-character seed
 * @param {number} roll - glyph re-roll counter
 * @param {number} lineLength
 * @param {{has: (character: string) => boolean}|null} glyphs
 * @returns {string}
 */
export function glyphFor(character, index, roll, lineLength, glyphs) {
	if (glyphs?.has(character)) return character;
	// Vary by line and position so two missing characters do not glitch identically.
	const seed = index * 131 + lineLength * 17 + roll;
	return SCRAMBLE_CHARSET[Math.abs(seed) % SCRAMBLE_CHARSET.length];
}

export default class DateTimeOverlay {
	constructor(config = {}) {
		this.config = config;
		this.canvas = null;
		this.context = null;
		this.isRunning = false;
		this.rafId = null;
		/** Trailing characters drawn above each falling glyph, head excluded. */
		this.trailLength = 9;
		/** Seconds between one line leaving the header and the next, so they do not read as a block. */
		this.lineStaggerSeconds = 0.27;
		/** Window over which the characters of a line release themselves, in no particular order. */
		this.peelSpreadSeconds = 0.6;
		/** Last value of the visibility predicate, so we only touch the DOM when it flips. */
		this.lastVisible = null;
		/** Called with the new visible state whenever it flips, so the menu's toggle can track it. */
		this.onVisibilityChange = null;
		/** Where falling characters get their glyphs; null until loaded, or if the fetch failed. */
		this.glyphs = null;
		/** Detach listener, so `stop()` leaves nothing behind. */
		this.onVisibilityInputsChanged = this.evaluateVisibility;
		this.mqlFullscreen = null;
		this.mqlStandalone = null;
	}

	/**
	 * Should the overlay run right now? Thin wrapper over the pure predicate so the rule stays unit
	 * testable.
	 * @param {Object|boolean|string} setting
	 * @returns {boolean}
	 */
	static isEnabled(setting) {
		return shouldShowClock(setting, readClockEnvironment());
	}

	/**
	 * Change the setting while running — this is what the menu's toggle calls.
	 *
	 * `"auto"` hands the decision back to the environment (phone layout and fullscreen), which is
	 * what a user who has never touched the toggle gets. `true` forces it on anywhere, which is how
	 * the clock becomes available on a desktop; `false` forces it off.
	 * @param {Object|boolean|string} setting
	 */
	setSetting(setting) {
		this.config.dateTimeOverlay = setting;
		this.lastVisible = null;
		this.evaluateVisibility();
	}

	/**
	 * Build the overlay. Unlike the old version this does not decide visibility once and for all: the
	 * instance is always constructed and then attaches and detaches its own canvas as the setting
	 * changes or the phone is rotated or fullscreen is entered or left. Building it even when it is
	 * currently off is what lets the menu switch it on without a reload.
	 * @param {Object} config - Matrix config (`dateTimeOverlay`)
	 * @returns {DateTimeOverlay}
	 */
	static create(config) {
		return new DateTimeOverlay(config).start();
	}

	/**
	 * Begin watching, and attach the canvas if we are already visible.
	 * @returns {this}
	 */
	start() {
		if (this.isRunning) return this;
		this.isRunning = true;

		// Load the rain's own glyph atlas so the falling characters can be drawn from it, plus
		// Megacity's for the digits this mode does not have. Best-effort: until it lands, or if it never
		// does, the fall still works with fillText.
		this.glyphsPromise = createGlyphSource(this.config).then((glyphs) => {
			this.glyphs = glyphs;
			return glyphs;
		});

		// Everything that can change the answer, in one place: fullscreen is a real state change, the
		// display modes can change under us as the PWA is launched, and a resize or rotation is what
		// moves the viewport across the phone breakpoint.
		this.mqlFullscreen = matchMedia("(display-mode: fullscreen)");
		this.mqlStandalone = matchMedia("(display-mode: standalone)");
		this.mqlFullscreen.addEventListener("change", this.onVisibilityInputsChanged);
		this.mqlStandalone.addEventListener("change", this.onVisibilityInputsChanged);
		document.addEventListener("fullscreenchange", this.onVisibilityInputsChanged);
		window.addEventListener("resize", this.onVisibilityInputsChanged);
		window.addEventListener("orientationchange", this.onVisibilityInputsChanged);

		this.evaluateVisibility();
		this.tick();
		return this;
	}

	/** Stop watching and remove the canvas. */
	stop() {
		if (!this.isRunning) return;
		this.isRunning = false;
		cancelAnimationFrame(this.rafId);
		this.mqlFullscreen?.removeEventListener("change", this.onVisibilityInputsChanged);
		this.mqlStandalone?.removeEventListener("change", this.onVisibilityInputsChanged);
		document.removeEventListener("fullscreenchange", this.onVisibilityInputsChanged);
		window.removeEventListener("resize", this.onVisibilityInputsChanged);
		window.removeEventListener("orientationchange", this.onVisibilityInputsChanged);
		this.detach();
	}

	/** Add or remove the canvas to match the current environment. */
	evaluateVisibility = () => {
		if (!this.isRunning) return;
		const visible = shouldShowClock(this.config?.dateTimeOverlay, readClockEnvironment());
		if (visible === this.lastVisible) return;
		this.lastVisible = visible;
		if (visible) this.attach();
		else this.detach();
		this.onVisibilityChange?.(visible);
	};

	/**
	 * Create the canvas and start painting. Deliberately does not re-register the resize listeners
	 * that `start()` owns — attaching and detaching must not accumulate listeners.
	 */
	attach() {
		if (this.canvas) return;
		this.canvas = document.createElement("canvas");
		this.canvas.id = "matrix-clock";
		this.canvas.setAttribute("aria-hidden", "true");
		Object.assign(this.canvas.style, {
			position: "fixed",
			inset: "0",
			width: "100%",
			height: "100%",
			pointerEvents: "none",
			// Below the gallery fortunes (20000), playlist (15000) and mode display (1000).
			zIndex: "100",
		});
		document.body.appendChild(this.canvas);
		this.context = this.canvas.getContext("2d");
		this.resize();
	}

	/** Remove the canvas. */
	detach() {
		this.canvas?.remove();
		this.canvas = null;
		this.context = null;
	}

	/** Match the backing store to the viewport so the glyphs stay crisp on high-DPI screens. */
	resize = () => {
		if (!this.canvas) return;
		const devicePixelRatio = Math.min(window.devicePixelRatio ?? 1, 3);
		this.canvas.width = Math.ceil(window.innerWidth * devicePixelRatio);
		this.canvas.height = Math.ceil(window.innerHeight * devicePixelRatio);
		this.context?.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
	};

	tick = () => {
		if (!this.isRunning) return;
		// Belt and braces: a resize landing between events, or a fullscreen change on a browser that
		// skipped the event, still gets picked up.
		this.evaluateVisibility();
		this.draw(new Date());
		this.rafId = requestAnimationFrame(this.tick);
	};

	/**
	 * Draw one frame of the clock.
	 * @param {Date} now
	 */
	draw(now) {
		const ctx = this.context;
		if (!ctx) return;

		const width = window.innerWidth;
		const height = window.innerHeight;
		ctx.clearRect(0, 0, width, height);

		const { phase, elapsed } = clockPhase(now);
		if (phase === "idle") return;

		const cell = rainCell(this.config, width, height);
		const lines = clockLines(now);
		const longest = Math.max(...lines.map((line) => line.length));

		// Legible while it is still a clock; the rain cell is where it ends up, not where it starts.
		const headerFontSize = Math.max(12, Math.min(height * 0.04, width / (longest * MONOSPACE_ADVANCE)));
		const lineGap = headerFontSize * 1.45;
		const centerY = height * 0.17;
		// A rain glyph fills its cell, and its advance has to be the cell width so consecutive glyphs
		// never overlap once they have shrunk. Take the smaller of the two constraints.
		const cellFontSize = Math.min(cell.cellHeight, cell.cellWidth / MONOSPACE_ADVANCE);

		ctx.textBaseline = "middle";
		ctx.textAlign = "left";

		// One seed per minute: the release order is shuffled within a drop but stable frame to frame,
		// and differs from one minute to the next.
		const minuteSeed = Math.floor(now.getTime() / 60000);

		lines.forEach((line, lineIndex) => {
			const startX = (width - line.length * headerFontSize * MONOSPACE_ADVANCE) / 2;
			const headerY = centerY + (lineIndex - (lines.length - 1) / 2) * lineGap;
			// The date peels first, the time a beat later, so the two lines do not read as one block.
			const lineDelay = lineIndex * this.lineStaggerSeconds;
			if (phase === "hold") {
				this.drawHold(ctx, line, startX, headerY, headerFontSize);
			} else {
				this.drawFall(ctx, line, startX, headerY, headerFontSize, cellFontSize, cell, elapsed - lineDelay, minuteSeed, height);
			}
		});
	}

	/**
	 * The hold: the date and time sit stacked at the top, ticking, in the mode's brightest palette
	 * colour with a faint glow.
	 */
	drawHold(ctx, line, startX, headerY, fontSize) {
		ctx.save();
		ctx.font = `bold ${fontSize}px "Courier New", monospace`;
		const headColor = paletteColorAt(this.config, 0.85);
		ctx.shadowColor = headColor;
		ctx.shadowBlur = fontSize * 0.5;
		ctx.fillStyle = headColor;
		for (let i = 0; i < line.length; i++) {
			ctx.fillText(line[i], startX + i * fontSize * MONOSPACE_ADVANCE, headerY);
		}
		ctx.restore();
	}

	/**
	 * The fall: characters leave the header in order and drop at the rain's own speed, each column a
	 * little slower or faster like the rain's, re-rolling glyphs at `cycleSpeed` and trailing fading
	 * copies. The ones still waiting their turn keep showing the real date/time.
	 *
	 * Each glyph also shrinks onto the rain's cell size and walks its colour down the palette ramp
	 * over the first stretch of the descent, and its glow fades out. Those three together are what
	 * make it dissolve into the background rather than fall across it.
	 *
	 * @param {number} elapsed - seconds since this line started falling
	 * @param {number} minuteSeed - reshuffles the release order every minute
	 */
	drawFall(ctx, line, startX, headerY, headerFontSize, cellFontSize, cell, elapsed, minuteSeed, height) {
		const cycleHz = glyphCycleHz(this.config);
		// Only shrink: on a config whose cells are already bigger than the header there is nothing to
		// shrink onto, and interpolating towards it would grow the glyph instead.
		const shrinks = cellFontSize < headerFontSize;
		const shrinkDistance = Math.max(1, (height - headerY) * CLOCK_SHRINK_FRACTION);

		for (let i = 0; i < line.length; i++) {
			// Released in a shuffled order, not left to right.
			const age = elapsed - peelDelay(i, minuteSeed, this.peelSpreadSeconds);

			if (age <= 0) {
				// Still waiting its turn: the real character, held at header size and snapped to the
				// column it will fall down.
				const heldX =
					Math.round((startX + i * headerFontSize * MONOSPACE_ADVANCE) / cell.cellWidth + 0.5) * cell.cellWidth - (headerFontSize * MONOSPACE_ADVANCE) / 2;
				ctx.font = `bold ${headerFontSize}px "Courier New", monospace`;
				ctx.fillStyle = paletteColorAt(this.config, 0.85);
				ctx.fillText(line[i], heldX, headerY);
				continue;
			}

			const y = headerY + age * rainFallSpeed(this.config, height, columnSpeedOffset(i));
			if (y - this.trailLength * cell.cellHeight > height) {
				continue; // Gone; the rain below takes over.
			}

			// Progress in distance travelled, not seconds, so every column shrinks at the same point
			// on the screen despite the 2x speed spread.
			const shrink = Math.min(1, (y - headerY) / shrinkDistance);
			const eased = shrink * shrink * (3 - 2 * shrink); // smoothstep
			const fontSize = shrinks ? headerFontSize + (cellFontSize - headerFontSize) * eased : headerFontSize;
			const brightness = 0.85 + (CLOCK_FALL_BRIGHTNESS - 0.85) * eased;
			const step = cell.cellHeight;
			// Snap to the rain's own column centre, using the glyph's *current* size, so it is sitting
			// in the grid it is joining and not merely the same size as the grid.
			const x = Math.round((startX + i * headerFontSize * MONOSPACE_ADVANCE) / cell.cellWidth + 0.5) * cell.cellWidth - (fontSize * MONOSPACE_ADVANCE) / 2;

			// Re-roll glyphs at the rain's cadence, and vary the roll per character so the scramble
			// does not march in lockstep.
			const roll = Math.floor(age * cycleHz + columnSpeedOffset(i) * 7);

			// Draw one character: the rain's own glyph if any mode has it, a glitch if none does, and
			// fillText only if the atlas never loaded. The head keeps the real character for as long as
			// the atlas cannot supply it; once it can, the character becomes a glyph from the rain.
			const drawOne = (character, atY, alpha) => {
				const glyph = this.glyphs?.glyphCanvas(character, fontSize);
				if (!glyph) return false;
				ctx.globalAlpha = alpha;
				ctx.drawImage(glyph, atX, atY - fontSize / 2, fontSize, fontSize);
				ctx.globalAlpha = 1;
				return true;
			};

			const head = glyphFor(line[i], i, roll, line.length, this.glyphs);
			const headIsGlitch = !this.glyphs?.has(line[i]);

			ctx.font = `bold ${fontSize}px "Courier New", monospace`;
			const atX = x;
			for (let t = this.trailLength; t >= 1; t--) {
				const trailY = y - step * t;
				if (trailY < headerY - step) break;
				// The trail is the rain behind the glyph: dimmer than the head, on the ramp below it,
				// and kept low deliberately. A strong trail reads as a bright cloud sitting on top of
				// the rain rather than as rain.
				const alpha = 0.18 * (1 - t / (this.trailLength + 1));
				const jitter = (scrambledGlyph(i * 31 + t, roll).charCodeAt(0) % 3) - 1;
				ctx.fillStyle = paletteColorAt(this.config, Math.max(0, brightness - 0.15), alpha);
				const trailCharacter = scrambledGlyph(i + t, roll + t);
				if (!drawOne(trailCharacter, trailY, 1)) ctx.fillText(trailCharacter, atX + jitter * (fontSize * 0.06), trailY);
			}

			ctx.save();
			// Glow only while it is still reading as a clock; once it is rain-sized it should not be
			// brighter than the rain around it.
			if (eased < 1) {
				ctx.shadowColor = paletteColorAt(this.config, brightness, 1 - eased);
				ctx.shadowBlur = fontSize * 0.4 * (1 - eased);
			}
			ctx.fillStyle = paletteColorAt(this.config, brightness);
			// A character the atlas does not have becomes a glitch rather than a wrong glyph: showing
			// a `9` where the time says 6 would be a lie, and reading as corruption is the point.
			if (headIsGlitch || !drawOne(head, y, 1)) ctx.fillText(head, x, y);
			ctx.restore();
		}
	}
}
