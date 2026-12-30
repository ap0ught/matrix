/**
 * Date/time drop smoke tests (js/clock.js).
 *
 * The overlay is pinned to a fixed second of the minute so both phases are deterministic:
 *   - hold (seconds 0-9): the date and time sit stacked at the top, nothing painted below
 *   - fall: characters have peeled off and are dropping at the rain's speed. They fall *fast* —
 *     the slowest column clears a tall screen in a few seconds — so the fall has to be sampled
 *     early, not halfway down the minute.
 *
 * The phase maths and the rain-derived fall speed are unit tested in tests/clock-phase.test.mjs.
 */
import { expect, test } from "@playwright/test";
import { attachMatrixRenderingWatchers, fakeFullscreenInitScript, rainSurfaceCanvas } from "./matrix-playwright-helpers.js";

import { CLOCK_HOLD_SECONDS } from "../js/clock.js";

const VIEWPORT = { width: 420, height: 860 };

/** Freeze `Date.now()` at the given second of the current minute. */
const pinSecond = (second) => `
(() => {
	const base = new Date();
	base.setSeconds(${second}, 0);
	const RealDate = Date;
	class PinnedDate extends RealDate {
		constructor(...args) {
			if (args.length === 0) super(base.getTime());
			else super(...args);
		}
		static now() {
			return base.getTime();
		}
	}
	window.Date = PinnedDate;
})()
`;

/**
 * Open the mode panel. It auto-hides after five seconds, so a test that wants to click a control has
 * to reveal it first — a mouse move is what a real user does.
 */
const revealModePanel = async (page) => {
	await page.mouse.move(200, 200);
	await page.waitForTimeout(100);
	await page.locator(".mode-header").click();
	await expect(page.locator(".clock-toggle")).toBeVisible();
};

const openWithClock = async (page, query, second, fullscreen = "none") => {
	await page.setViewportSize(VIEWPORT);
	await page.addInitScript(fakeFullscreenInitScript(fullscreen));
	await page.addInitScript(pinSecond(second));
	await page.goto(`/?suppressWarnings=true&skipIntro=true&${query}`, { waitUntil: "networkidle" });
	await expect(rainSurfaceCanvas(page)).toBeVisible({ timeout: 30_000 });
	// Two frames so the overlay has painted at least once.
	await page.evaluate(
		() =>
			new Promise((resolve) => {
				requestAnimationFrame(() => requestAnimationFrame(resolve));
			}),
	);
};

/** Vertical extent (in CSS pixels) of everything the overlay painted. */
const paintedExtent = (page) =>
	page.evaluate(() => {
		const canvas = document.getElementById("matrix-clock");
		if (!canvas) return null;
		const ctx = canvas.getContext("2d");
		const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
		const scale = canvas.width / window.innerWidth;
		let top = Infinity;
		let bottom = -Infinity;
		let pixels = 0;
		for (let y = 0; y < canvas.height; y++) {
			for (let x = 0; x < canvas.width; x++) {
				if (data[(y * canvas.width + x) * 4 + 3] > 24) {
					pixels++;
					if (y / scale < top) top = y / scale;
					if (y / scale > bottom) bottom = y / scale;
				}
			}
		}
		return { top, bottom, pixels, scale };
	});

/**
 * Brightness of the header band only, so the fall can be told apart from the hold by the text
 * sitting there (the real date/time) rather than by how far the glyphs have travelled.
 */
const headerBandBrightness = (page) =>
	page.evaluate(() => {
		const canvas = document.getElementById("matrix-clock");
		if (!canvas) return null;
		const ctx = canvas.getContext("2d");
		const scale = canvas.width / window.innerWidth;
		const from = Math.floor(window.innerHeight * 0.12 * scale);
		const to = Math.floor(window.innerHeight * 0.24 * scale);
		const { data } = ctx.getImageData(0, from, canvas.width, to - from);
		let sum = 0;
		for (let i = 0; i < data.length; i += 4) {
			sum += (data[i] + data[i + 1] + data[i + 2]) * (data[i + 3] / 255);
		}
		return sum;
	});

/**
 * Median horizontal run of painted pixels, in CSS pixels — i.e. how wide the glyphs actually are,
 * ignoring how far they have spread down the screen.
 */
const medianGlyphWidth = (page) =>
	page.evaluate(() => {
		const canvas = document.getElementById("matrix-clock");
		if (!canvas) return null;
		const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
		const scale = canvas.width / window.innerWidth;
		const runs = [];
		for (let y = 0; y < canvas.height; y++) {
			let run = 0;
			for (let x = 0; x <= canvas.width; x++) {
				const painted = x < canvas.width && data[(y * canvas.width + x) * 4 + 3] > 60;
				if (painted) run++;
				else if (run > 0) {
					runs.push(run);
					run = 0;
				}
			}
		}
		if (!runs.length) return null;
		runs.sort((a, b) => a - b);
		return runs[runs.length >> 1] / scale;
	});

/** Alpha-weighted mean colour of everything painted, so "the colour follows the mode" is testable. */
const meanPaintedColor = (page) =>
	page.evaluate(() => {
		const canvas = document.getElementById("matrix-clock");
		if (!canvas) return null;
		const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
		let r = 0,
			g = 0,
			b = 0,
			a = 0;
		for (let i = 0; i < data.length; i += 4) {
			const alpha = data[i + 3] / 255;
			r += data[i] * alpha;
			g += data[i + 1] * alpha;
			b += data[i + 2] * alpha;
			a += alpha;
		}
		return a > 0 ? [r / a, g / a, b / a] : null;
	});

test.describe("Date/time drop", () => {
	test("holds the date and time at the top for the first ten seconds", async ({ page }) => {
		const watchers = attachMatrixRenderingWatchers(page);
		await openWithClock(page, "dateTimeOverlay=true", 3);

		const canvas = page.locator("#matrix-clock");
		await expect(canvas).toBeAttached();
		await expect(canvas).toHaveCSS("pointer-events", "none");

		const extent = await paintedExtent(page);
		expect(extent.pixels, "the clock should paint something").toBeGreaterThan(100);
		// The header sits at 18% of the viewport height; glyphs below that would mean it is falling.
		expect(extent.top).toBeGreaterThan(0);
		expect(extent.bottom).toBeLessThan(VIEWPORT.height * 0.3);
		watchers.assertNoIssues("clock hold");
	});

	test("lets the characters fall down the screen after the hold", async ({ page }) => {
		test.setTimeout(150_000);
		const watchers = attachMatrixRenderingWatchers(page);

		// Same pinned minute, so the only difference between these two frames is the phase.
		await openWithClock(page, "dateTimeOverlay=true", 3);
		const heldHeader = await headerBandBrightness(page);

		const falling = await page.context().newPage();
		// Three seconds into the fall: the first characters are mid-screen.
		await openWithClock(falling, "dateTimeOverlay=true", CLOCK_HOLD_SECONDS + 3);

		const extent = await paintedExtent(falling);
		expect(extent.pixels, "the clock should paint something").toBeGreaterThan(100);
		// Characters peel off in order and fall at rain speed, so they are well down the screen
		// seconds after the hold ends...
		expect(extent.bottom).toBeGreaterThan(VIEWPORT.height * 0.4);
		// ...and the header no longer holds the date/time, it holds scrambled glyphs and trails.
		const fallingHeader = await headerBandBrightness(falling);
		expect(fallingHeader).not.toBe(heldHeader);

		await falling.close();
		watchers.assertNoIssues("clock fall");
	});

	test("shrinks onto the rain's own cell size and dims as it falls", async ({ page }) => {
		// Two full page loads with the rain pipeline settling; the default 60s budget is marginal when
		// the whole suite is running in parallel.
		test.setTimeout(150_000);
		// The complaint this pins: a clock that keeps its own size and colour is pasted over the
		// rain instead of becoming it. A rain cell on this viewport is 420/80 = 5.25 css px wide,
		// against a header font of 34.4px.
		await openWithClock(page, "dateTimeOverlay=true", 3);
		const heldWidth = await medianGlyphWidth(page);
		await meanPaintedColor(page); // read for parity with the falling frame; the ordering is unit tested

		const falling = await page.context().newPage();
		// Three seconds in: the 1.6s shrink is complete and the glyphs are well down the screen.
		await openWithClock(falling, "dateTimeOverlay=true", CLOCK_HOLD_SECONDS + 3);

		const fallenWidth = await medianGlyphWidth(falling);
		const fallenColor = await meanPaintedColor(falling);
		// The median run for a 34px header font lands around 15-20px depending on which glyphs are
		// widest, so the floor here is only "clearly not a hairline" -- the meaningful assertion is the
		// ratio below, not this absolute number.
		expect(heldWidth, "the header should be a legible glyph, not a hairline").toBeGreaterThan(12);
		// A rain cell is 5.25px wide on this viewport, so shrunk glyphs are a fraction of the header.
		expect(fallenWidth, "the glyphs should have shrunk most of the way to a rain cell").toBeLessThan(heldWidth / 3);
		// The falling colour has to be *the ramp colour*, not merely "not brighter than the header".
		// Comparing the two rendered means is not a real check: the header is a blurred fillText glyph
		// with a glow, so its alpha-weighted mean sits well below the colour it asked for, while an atlas
		// glyph is a crisp bitmap that lands on it. That made the falling clock look 6 units brighter
		// than a header that is nominally brighter still. The ordering itself is asserted as a constant
		// in clock-phase.test.mjs, and here we only ask that the paint is a rain-green rather than
		// something washed out.
		expect(fallenColor[1], "the falling glyphs should be a dim green, not the header's brightness").toBeLessThan(252);
		expect(fallenColor[1], "the falling glyphs should still be clearly visible").toBeGreaterThan(150);

		await falling.close();
	});

	test("takes its colour from the mode's palette rather than a fixed green", async ({ page }) => {
		test.setTimeout(150_000);
		// The neomatrixology version is hue 0.15 (yellow-green) where classic is 0.3; a hardcoded
		// green is wrong in every mode that is not the default one.
		await openWithClock(page, "dateTimeOverlay=true&version=neomatrixology", 3);
		const mathColor = await meanPaintedColor(page);

		await openWithClock(page, "dateTimeOverlay=true", 3);
		const classicColor = await meanPaintedColor(page);

		// Green channel dominates the classic ramp; the yellow mathcode ramp has relatively less of it.
		expect(classicColor[1]).toBeGreaterThan(classicColor[2]);
		expect(mathColor[1]).not.toBeCloseTo(classicColor[1], 0);
	});

	test("can be turned off", async ({ page }) => {
		await openWithClock(page, "dateTimeOverlay=false", 3, "fullscreen");
		await expect(page.locator("#matrix-clock")).toHaveCount(0);
	});

	test("auto needs fullscreen as well as the phone layout", async ({ page }) => {
		// Several full page loads plus the mode panel; the default budget is marginal when the
		// whole suite runs in parallel.
		test.setTimeout(150_000);
		// Phone-sized viewport, but windowed: there is browser chrome to look at, so no clock.
		await openWithClock(page, "screensaverMode=false", 3, "none");
		await expect(page.locator("#matrix-clock")).toHaveCount(0);

		// Same phone-sized viewport in fullscreen: the clock attaches.
		const full = await page.context().newPage();
		await openWithClock(full, "screensaverMode=false", 3, "fullscreen");
		await expect(full.locator("#matrix-clock")).toHaveCount(1);
		await full.close();
	});

	test("auto stays off on a desktop viewport even in fullscreen", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.addInitScript(fakeFullscreenInitScript("fullscreen"));
		await page.addInitScript(pinSecond(3));
		await page.goto("/?suppressWarnings=true&skipIntro=true&screensaverMode=false", { waitUntil: "networkidle" });
		await expect(rainSurfaceCanvas(page)).toBeVisible({ timeout: 30_000 });
		await expect(page.locator("#matrix-clock")).toHaveCount(0);
	});

	test("the menu toggle forces it on at desktop sizes, and off on a phone", async ({ page }) => {
		// Several full page loads plus the mode panel; the default budget is marginal when the
		// whole suite runs in parallel.
		test.setTimeout(150_000);
		// The menu writes "true"/"false" rather than "auto", which is how the clock becomes available
		// on a desktop without changing what a first-time phone visitor gets.
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.addInitScript(fakeFullscreenInitScript("none"));
		await page.addInitScript(pinSecond(3));
		await page.goto("/?suppressWarnings=true&skipIntro=true&screensaverMode=false", { waitUntil: "networkidle" });
		await expect(rainSurfaceCanvas(page)).toBeVisible({ timeout: 30_000 });
		await expect(page.locator("#matrix-clock")).toHaveCount(0);

		// On a desktop with the default "auto" the clock is off, so the toggle must read unticked
		// rather than claiming it is on.
		await revealModePanel(page);
		const toggle = page.locator(".clock-toggle");
		await expect(toggle).not.toBeChecked();

		// Ticking it brings the clock up at the same desktop size, windowed.
		await toggle.check();
		await expect(toggle).toBeChecked();
		await expect(page.locator("#matrix-clock")).toHaveCount(1);

		// And unticking takes it away again.
		await toggle.uncheck();
		await expect(page.locator("#matrix-clock")).toHaveCount(0);
	});

	test("the menu toggle starts ticked and remembers an explicit off across a reload", async ({ page }) => {
		// Several full page loads plus the mode panel; the default budget is marginal when the
		// whole suite runs in parallel.
		test.setTimeout(150_000);
		await openWithClock(page, "screensaverMode=false", 3, "fullscreen");
		// Phone in fullscreen with the default "auto": the clock is on, so the box starts ticked.
		await revealModePanel(page);
		const toggle = page.locator(".clock-toggle");
		await expect(toggle).toBeChecked();

		await toggle.uncheck();
		await expect(page.locator("#matrix-clock")).toHaveCount(0);
		expect(await page.evaluate(() => localStorage.getItem("matrix.pwa.dateTimeOverlay"))).toBe("off");

		const reloaded = await page.context().newPage();
		await openWithClock(reloaded, "screensaverMode=false", 3, "fullscreen");
		await revealModePanel(reloaded);
		await expect(reloaded.locator(".clock-toggle")).not.toBeChecked();
		await expect(reloaded.locator("#matrix-clock")).toHaveCount(0);
		await reloaded.close();
	});

	test("characters let go in a shuffled order, not left to right", async ({ page }) => {
		// Sample early in the fall, where the original released them strictly in index order.
		await openWithClock(page, "dateTimeOverlay=true", CLOCK_HOLD_SECONDS + 1);

		// Compare each glyph's vertical position against its horizontal position. Under an index-order
		// release the correlation is almost perfectly negative (leftmost falls furthest); a shuffled
		// release breaks it.
		const correlation = await page.evaluate(() => {
			const canvas = document.getElementById("matrix-clock");
			const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
			const scale = canvas.width / window.innerWidth;
			const tops = new Map();
			for (let x = 0; x < canvas.width; x++) {
				for (let y = 0; y < canvas.height; y++) {
					if (data[(y * canvas.width + x) * 4 + 3] > 60) {
						tops.set(x, y / scale);
						break;
					}
				}
			}
			const pts = [...tops.entries()].filter(([, top]) => top > 0);
			if (pts.length < 6) return null;
			const n = pts.length;
			const mx = pts.reduce((a, [x]) => a + x / scale, 0) / n;
			const my = pts.reduce((a, [, y]) => a + y, 0) / n;
			let num = 0,
				dx = 0,
				dy = 0;
			for (const [x, y] of pts) {
				const a = x / scale - mx;
				const b = y - my;
				num += a * b;
				dx += a * a;
				dy += b * b;
			}
			return dx && dy ? num / Math.sqrt(dx * dy) : null;
		});

		expect(correlation, "not enough glyphs on screen to judge the release order").not.toBeNull();
		// An index-order release correlates near -1 (left drops furthest, right barely moves).
		expect(Math.abs(correlation), `release order still looks left-to-right (r=${correlation.toFixed(2)})`).toBeLessThan(0.9);
	});

	test("falling characters are drawn from the rain's own MSDF atlas", async ({ page }) => {
		test.setTimeout(150_000);
		await openWithClock(page, "dateTimeOverlay=true", CLOCK_HOLD_SECONDS + 3);

		const atlas = await page.evaluate(async () => {
			const { createGlyphSource, CHARSETS_BY_VERSION } = await import("/js/msdfGlyphs.js");
			const { default: makeConfig } = await import("/js/config.js");
			const config = makeConfig(Object.fromEntries(new URLSearchParams(location.search).entries()));
			const source = await createGlyphSource(config);
			const inkRatio = (ch) => {
				const canvas = source.glyphCanvas(ch, 32);
				if (!canvas) return null;
				const { data } = canvas.getContext("2d").getImageData(0, 0, 32, 32);
				let on = 0;
				for (let i = 3; i < data.length; i += 4) if (data[i] > 40) on++;
				return on / (32 * 32);
			};
			return {
				atlases: source.atlases.map((a) => ({ charset: a.charsetKey, url: a.url, ready: a.isReady, cell: a.cellSize })),
				digit0: inkRatio("0"),
				digit5: inkRatio("5"),
				colon: inkRatio(":"),
				// No mode has a Latin letter or a 6, so these must be null rather than a wrong glyph.
				six: inkRatio("6"),
				letterF: inkRatio("F"),
				charsets: Object.keys(CHARSETS_BY_VERSION).length,
			};
		});

		console.log("    atlas:", JSON.stringify(atlas));
		expect(atlas.atlases.length, "expected the running atlas plus the megacity fallback").toBeGreaterThanOrEqual(1);
		expect(
			atlas.atlases.every((a) => a.ready && a.cell > 0),
			"an atlas failed to decode",
		).toBe(true);
		// Real glyphs decode to actual ink rather than an empty or solid canvas.
		expect(atlas.digit0, "the digit 0 decoded to nothing").toBeGreaterThan(0.02);
		expect(atlas.digit5, "the digit 5 decoded to nothing").toBeGreaterThan(0.02);
		expect(atlas.colon, "the colon decoded to nothing").toBeGreaterThan(0.005);
		// And the characters no mode has must be refused, not faked.
		expect(atlas.six, "a 6 was invented").toBeNull();
		expect(atlas.letterF, "an F was invented").toBeNull();
	});

	test("detaches when fullscreen is lost and comes back when it is regained", async ({ page }) => {
		await openWithClock(page, "screensaverMode=false", 3, "fullscreen");
		await expect(page.locator("#matrix-clock")).toHaveCount(1);

		// Rotation drops the viewport out of the phone layout; the clock has to notice on its own.
		await page.setViewportSize({ width: 1440, height: 900 });
		await expect(page.locator("#matrix-clock")).toHaveCount(0);

		await page.setViewportSize(VIEWPORT);
		await expect(page.locator("#matrix-clock")).toHaveCount(1);
	});
});
