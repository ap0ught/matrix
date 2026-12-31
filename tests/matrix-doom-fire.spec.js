/**
 * Browser verification for the procedural DOOM fire effects.
 *
 * The smoke spec only proves the app boots without errors. These tests sample the
 * visible canvas to prove the fire is non-black, animates, respects reduced motion
 * and `once`, survives a resize, and does not break switching back to rain.
 */
import { expect, test } from "@playwright/test";
import { attachMatrixRenderingWatchers, rainSurfaceCanvas, settleAfterPaint } from "./matrix-playwright-helpers.js";

const baseQuery = "suppressWarnings=true&skipIntro=true&version=classic";
const palettes = ["classic", "matrix", "blue", "violet", "blend"];

/**
 * Screenshot the visible canvas and decode it in the page. Reading the WebGL canvas
 * directly with drawImage returns a cleared buffer (preserveDrawingBuffer is off),
 * so the screenshot round-trip is the reliable way to inspect rendered pixels.
 */
const sampleCanvas = async (page) => {
	const png = await rainSurfaceCanvas(page).screenshot();
	return page.evaluate(async (base64) => {
		const img = new Image();
		img.src = `data:image/png;base64,${base64}`;
		await img.decode();
		const copy = document.createElement("canvas");
		copy.width = img.naturalWidth;
		copy.height = img.naturalHeight;
		const ctx = copy.getContext("2d", { willReadFrequently: true });
		ctx.drawImage(img, 0, 0);
		const { data } = ctx.getImageData(0, 0, copy.width, copy.height);
		let max = 0;
		let sum = 0;
		let lit = 0;
		let r = 0;
		let g = 0;
		let b = 0;
		for (let i = 0; i < data.length; i += 4) {
			const v = Math.max(data[i], data[i + 1], data[i + 2]);
			if (v > max) max = v;
			sum += v;
			if (v > 16) lit++;
			r += data[i];
			g += data[i + 1];
			b += data[i + 2];
		}
		return { width: copy.width, height: copy.height, max, sum, lit, r, g, b };
	}, png.toString("base64"));
};

/** Navigate, wait for paint, and return a pixel sample plus the console watchers. */
async function bootAndSample(page, query) {
	const watchers = attachMatrixRenderingWatchers(page);
	await page.goto(`/?${query}`, { waitUntil: "networkidle" });
	await expect(rainSurfaceCanvas(page)).toBeVisible({ timeout: 30_000 });
	await settleAfterPaint(page);
	return { sample: await sampleCanvas(page), watchers };
}

test.describe("Matrix fire rendering (WebGL)", () => {
	for (const palette of palettes) {
		test(`${palette} fire renders non-black flames that animate`, async ({ page }) => {
			const { sample: first, watchers } = await bootAndSample(page, `${baseQuery}&renderer=webgl&effect=doomFire&firePalette=${palette}`);
			expect(first.max, "at least one bright pixel").toBeGreaterThan(40);
			expect(first.lit, "a visible flame area").toBeGreaterThan(200);

			await page.waitForTimeout(350);
			const second = await sampleCanvas(page);
			expect(second.sum, "flames change over time").not.toEqual(first.sum);
			watchers.assertNoIssues(palette);
		});
	}

	test("a seeded frame is reproducible across reloads", async ({ page }) => {
		const query = `${baseQuery}&renderer=webgl&effect=doomFire&firePalette=matrix&fireSeed=4242&fps=1&once=true`;
		const { sample: first, watchers } = await bootAndSample(page, query);
		const { sample: second } = await bootAndSample(page, query);
		expect(second.sum).toEqual(first.sum);
		expect(first.lit).toBeGreaterThan(200);
		watchers.assertNoIssues("seeded frame");
	});

	test("blend mode changes its color mix over time", async ({ page }) => {
		const query = `${baseQuery}&renderer=webgl&effect=doomFire&firePalette=blend&fireSeed=7&fireBlendDuration=3000`;
		const { sample: first, watchers } = await bootAndSample(page, query);
		await page.waitForTimeout(1500);
		const second = await sampleCanvas(page);
		const share = ({ r, g, b }) => {
			const total = r + g + b || 1;
			return [r / total, g / total, b / total];
		};
		const before = share(first);
		const after = share(second);
		const change = Math.max(...before.map((value, i) => Math.abs(value - after[i])));
		expect(change, "the palette mix shifts during the blend").toBeGreaterThan(0.02);
		watchers.assertNoIssues("blend");
	});

	test("once=true and reduced motion freeze the frame", async ({ page }) => {
		for (const modifier of ["once=true", "reducedMotion"]) {
			let query = `${baseQuery}&renderer=webgl&effect=doomFire`;
			if (modifier === "once=true") {
				query += "&once=true";
			} else {
				await page.emulateMedia({ reducedMotion: "reduce" });
			}
			const { sample: first, watchers } = await bootAndSample(page, query);
			await page.waitForTimeout(350);
			const second = await sampleCanvas(page);
			expect(second.sum, `${modifier} keeps the frame still`).toEqual(first.sum);
			watchers.assertNoIssues(modifier);
		}
		await page.emulateMedia({ reducedMotion: "no-preference" });
	});

	test("resize keeps fire visible and switches back to rain cleanly", async ({ page }) => {
		const { sample: before, watchers } = await bootAndSample(page, `${baseQuery}&renderer=webgl&effect=doomFireBlue`);
		await page.setViewportSize({ width: 900, height: 600 });
		await settleAfterPaint(page);
		const after = await sampleCanvas(page);
		expect(after.width).not.toEqual(before.width);
		expect(after.lit).toBeGreaterThan(200);

		await page.goto(`/?${baseQuery}&renderer=webgl&effect=palette`, { waitUntil: "networkidle" });
		await settleAfterPaint(page);
		const rain = await sampleCanvas(page);
		expect(rain.lit, "rain still renders after fire").toBeGreaterThan(200);
		watchers.assertNoIssues("resize and switch back");
	});
});

/** Mirrors the app's WebGPU support check so skips match the app's own fallback. */
const browserSupportsWebGPU = () => window.GPUQueue != null && navigator.gpu != null && navigator.gpu.getPreferredCanvasFormat != null;

test.describe("Matrix fire rendering (WebGPU)", () => {
	for (const palette of palettes) {
		test(`${palette} fire renders non-black flames`, async ({ page }) => {
			const hasGpu = await page.evaluate(browserSupportsWebGPU);
			test.skip(!hasGpu, "WebGPU not available in this browser");
			const { sample, watchers } = await bootAndSample(page, `${baseQuery}&renderer=webgpu&effect=doomFire&firePalette=${palette}`);
			expect(sample.max).toBeGreaterThan(40);
			expect(sample.lit).toBeGreaterThan(200);
			watchers.assertNoIssues(`webgpu ${palette}`);
		});
	}
});
