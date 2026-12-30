/**
 * MSDF glyph reader for the 2D date/time overlay.
 *
 * The rain draws its glyphs from a Multi-channel Signed Distance Field atlas (assets/*_msdf.png),
 * which is why it stays crisp at any size and why every mode has its own typeface. The overlay is a
 * plain 2D canvas and was reaching for Courier New instead, which is why the clock looked pasted on
 * rather than part of the rain.
 *
 * This module lets the overlay draw from the *same* atlases, using the same reconstruction the shader
 * uses — see the `getSymbolUV` and MSDF blocks in shaders/glsl/rainPass.frag.glsl:
 *
 *   - cell layout:  col = index % gridX,  imageRow = gridY - 1 - floor(index / gridX)
 *     (the shader flips Y because the texture origin is top-left, so index 0 is the bottom-left cell)
 *   - coverage:     alpha = clamp(screenPxRange * (median(r,g,b) - 0.5) + 0.5, 0, 1)
 *
 * "As much as possible from the font that is in": a character the running mode's atlas has is drawn as
 * that glyph, and one it does not is looked for in Megacity's — the only mode with digit glyphs. What
 * is still missing (no mode contains a Latin letter, and no mode contains `6`) becomes a glitch rather
 * than a substitute: showing a `9` where the time says 6 would be a lie about the time, while reading
 * as corruption is what is happening anyway.
 */

import { FONT_CHARS } from "./favicon.js";
import makeConfig from "./config.js";

/** Distance range the atlases were generated with (assets/msdf_command.txt: `-pxrange 4`). */
export const MSDF_PX_RANGE = 4;

/**
 * Glyph order per mode, in atlas index order — re-exported from js/favicon.js rather than copied.
 *
 * favicon.js is the one place that already maps every mode to its glyph sequence, and a second copy of
 * these strings is a second thing to forget to update. These strings also contain quotes and
 * astral-plane codepoints, which tooling has mangled more than once during this work.
 *
 * None of the film modes contain `6`, or any Latin letter beyond the couple of `z` glyphs. Megacity is
 * the only one with digits, and it is a superset of the classic set.
 */
export const CHARSETS_BY_VERSION = FONT_CHARS;

/** Modes whose atlas is worth loading as a fallback for glyphs the running mode lacks. */
const FALLBACK_VERSIONS = ["megacity"];

/**
 * Which atlas cell a glyph index lives in, in top-left-origin image coordinates.
 *
 * Mirrors `getSymbolUV()`: the shader works in UV with a top-left origin, so it flips the row.
 *
 * @param {number} index
 * @param {number} gridX
 * @param {number} gridY
 * @returns {{col: number, row: number}}
 */
export function symbolCell(index, gridX, gridY) {
	const col = index % gridX;
	const row = Math.floor(index / gridX);
	return { col, row: gridY - 1 - row };
}

/**
 * MSDF texel to coverage. The median of the three channels is the signed distance; `screenPxRange` is
 * how many output pixels one unit of that distance covers at the size being drawn.
 *
 * @param {number} r - 0..1
 * @param {number} g - 0..1
 * @param {number} b - 0..1
 * @param {number} screenPxRange
 * @returns {number} 0..1
 */
export function msdfAlpha(r, g, b, screenPxRange) {
	const signedDistance = Math.max(Math.min(r, g), Math.min(Math.max(r, g), b));
	return Math.min(1, Math.max(0, screenPxRange * (signedDistance - 0.5) + 0.5));
}

/**
 * A character's position in a mode's glyph order, or -1.
 * @param {string[]} charset - in atlas index order
 * @param {string} character
 * @returns {number}
 */
export function charsetIndex(charset, character) {
	if (!Array.isArray(charset) || !character) return -1;
	return charset.indexOf(character);
}

/**
 * One decoded MSDF atlas, able to render single glyphs to canvases.
 */
export class MsdfAtlas {
	/**
	 * @param {{glyphMSDFURL: string, glyphTextureGridSize: [number, number], charsetKey: string}} options
	 *   `charsetKey` indexes CHARSETS_BY_VERSION. It is passed explicitly rather than inferred from the
	 *   config, because a glyph index is only valid against the charset that produced the texture:
	 *   `classic` and `matrixcode` share a texture but only one of them is a charset key.
	 * @param {Record<string, string[]>} charsetsByVersion
	 */
	constructor({ glyphMSDFURL, glyphTextureGridSize, charsetKey }, charsetsByVersion = CHARSETS_BY_VERSION) {
		this.url = glyphMSDFURL ?? null;
		this.charsetKey = charsetKey ?? null;
		const grid = glyphTextureGridSize ?? [8, 8];
		this.gridX = grid[0];
		this.gridY = grid[1];
		this.charset = charsetsByVersion[this.charsetKey] ?? [];
		/** Raw RGBA of the decoded atlas; an ImageBitmap has no pixel access, so it goes via a canvas. */
		this.data = null;
		this.width = 0;
		this.height = 0;
		/** `index@size` -> canvas */
		this.cache = new Map();
	}

	/** True once the texture is decoded and glyphs can be drawn. */
	get isReady() {
		return this.data !== null;
	}

	/**
	 * Fetch and decode the atlas into raw RGBA. Safe to call repeatedly; only the first call works.
	 * @returns {Promise<boolean>} whether the atlas is usable
	 */
	async load() {
		if (this.data) return true;
		if (!this.url) return false;
		try {
			const response = await fetch(this.url);
			if (!response.ok) return false;
			const bitmap = await createImageBitmap(await response.blob());
			const scratch = document.createElement("canvas");
			scratch.width = bitmap.width;
			scratch.height = bitmap.height;
			const ctx = scratch.getContext("2d", { willReadFrequently: true });
			ctx.drawImage(bitmap, 0, 0);
			const image = ctx.getImageData(0, 0, scratch.width, scratch.height);
			this.data = image.data;
			this.width = scratch.width;
			this.height = scratch.height;
			bitmap.close?.();
			return true;
		} catch {
			return false;
		}
	}

	/** Cell size in texture pixels. The atlases are square, but derive it rather than assume. */
	get cellSize() {
		if (!this.data) return 0;
		return Math.min(this.width / this.gridX, this.height / this.gridY);
	}

	/**
	 * Render one glyph to its own square canvas at `sizePx`, through the distance field so it stays
	 * crisp. Cached per index and size, since the fall asks for the same handful every frame.
	 *
	 * @param {number} index - atlas index
	 * @param {number} sizePx
	 * @returns {HTMLCanvasElement|null} a white glyph on transparent, or null if unavailable
	 */
	glyphCanvas(index, sizePx) {
		if (!this.data || index < 0 || sizePx <= 0) return null;
		const size = Math.max(1, Math.min(512, Math.round(sizePx)));
		const key = `${index}@${size}`;
		const cached = this.cache.get(key);
		if (cached) return cached;

		const cell = this.cellSize;
		const { col, row } = symbolCell(index, this.gridX, this.gridY);
		const sx = Math.round(col * cell);
		const sy = Math.round(row * cell);

		const canvas = document.createElement("canvas");
		canvas.width = size;
		canvas.height = size;
		const ctx = canvas.getContext("2d");
		const image = ctx.createImageData(size, size);
		const data = image.data;
		// One output pixel covers this many texture pixels, so the distance range scales with it.
		const screenPxRange = MSDF_PX_RANGE * (size / cell);

		for (let y = 0; y < size; y++) {
			const ty = Math.min(cell - 1, Math.floor((y / size) * cell));
			for (let x = 0; x < size; x++) {
				const tx = Math.min(cell - 1, Math.floor((x / size) * cell));
				const src = ((sy + ty) * this.width + (sx + tx)) * 4;
				const alpha = msdfAlpha(this.data[src] / 255, this.data[src + 1] / 255, this.data[src + 2] / 255, screenPxRange);
				const i = (y * size + x) * 4;
				data[i] = 255;
				data[i + 1] = 255;
				data[i + 2] = 255;
				data[i + 3] = Math.round(alpha * 255);
			}
		}
		ctx.putImageData(image, 0, 0);
		this.cache.set(key, canvas);
		return canvas;
	}
}

/**
 * Resolves a character to a glyph across several atlases, most-preferred first.
 *
 * Each atlas is asked only about characters its own charset contains. Searching every charset instead
 * is wrong and silently so: index 5 in `alphabet` is not cell 5 of the katakana atlas, so a single
 * charset table across several textures produces glyphs from the wrong picture.
 */
export class GlyphSource {
	/** @param {MsdfAtlas[]} atlases - most-preferred first */
	constructor(atlases = []) {
		this.atlases = atlases;
	}

	get isReady() {
		return this.atlases.length > 0;
	}

	/** Whether any loaded atlas has a real glyph for this character. */
	has(character) {
		return this.resolve(character) !== null;
	}

	/**
	 * @param {string} character
	 * @returns {{atlas: MsdfAtlas, index: number}|null}
	 */
	resolve(character) {
		for (const atlas of this.atlases) {
			const index = charsetIndex(atlas.charset, character);
			if (index >= 0) return { atlas, index };
		}
		return null;
	}

	/**
	 * A rendered glyph canvas for this character, or null when no atlas has it.
	 * @param {string} character
	 * @param {number} sizePx
	 * @returns {HTMLCanvasElement|null}
	 */
	glyphCanvas(character, sizePx) {
		const found = this.resolve(character);
		return found ? found.atlas.glyphCanvas(found.index, sizePx) : null;
	}
}

/**
 * In-flight or finished loads, keyed by atlas URL, so switching modes does not refetch.
 *
 * The *promise* is cached, not the atlas. Caching the atlas hands the next caller an instance whose
 * `load()` may still be in flight, so it reports itself not ready and every glyph lookup misses —
 * which is exactly what happened the first time the clock and a test both asked for the same atlas.
 */
const loadCache = new Map();

/**
 * Build the glyph source for the running mode: its own atlas, plus Megacity's for the digits it does
 * not have. Never rejects — a clock with no atlas still draws with fillText.
 *
 * The URL and grid come from an already-merged config rather than from `versions`, because they live
 * in a nested per-font block that `versions` does not expose. The fallback therefore goes back through
 * makeConfig rather than duplicating that resolution.
 *
 * @param {Object} config - the live Matrix config
 * @returns {Promise<GlyphSource>}
 */
export async function createGlyphSource(config) {
	const wanted = [config, ...FALLBACK_VERSIONS.map((version) => makeConfig({ version }))];
	const seen = new Set();
	const atlases = [];
	for (const candidate of wanted) {
		const url = candidate?.glyphMSDFURL;
		const charsetKey = candidate?.font;
		if (!url || !charsetKey || seen.has(url)) continue;
		seen.add(url);
		let pending = loadCache.get(url);
		if (!pending) {
			const atlas = new MsdfAtlas({ glyphMSDFURL: url, glyphTextureGridSize: candidate.glyphTextureGridSize, charsetKey });
			pending = atlas.load().then((ok) => (ok ? atlas : null));
			loadCache.set(url, pending);
		}
		const atlas = await pending;
		if (atlas) atlases.push(atlas);
	}
	return new GlyphSource(atlases);
}
