/*
 * Matrix Configuration System
 *
 * This module defines all the configurable aspects of the Matrix digital rain effect.
 * Like the Architect's precise control over the simulation's parameters, this system
 * allows fine-tuning of every visual aspect from glyph fonts to color palettes.
 *
 * The configuration handles multiple Matrix "versions" representing different eras:
 * - Classic: The iconic green rain from the original trilogy
 * - Resurrections: Updated glyphs from the 2021 film
 * - Paradise/Nightmare: Speculative earlier Matrix versions
 * - Custom variants: Artistic interpretations and thematic variations
 */

// The fire effects live with their simulation so URL parsing and rendering agree on names.
import { DEFAULT_FIRE_PALETTE, isFireEffect, isFirePalette } from "./doom-fire.js";

/*
 * Random Version Selection Utility
 *
 * Sometimes the best way to experience the Matrix is to let the system
 * choose for you - like following the white rabbit down an unknown path.
 * This function selects a random Matrix version while excluding aliases
 * and deprecated version names.
 *
 * @param {Object} versions - Available version configurations
 * @returns {Object} Randomly selected version configuration
 */
/*
 * Version Exclusion List
 * These are aliases or deprecated version names that shouldn't
 * appear in random selection or available modes to avoid confusion or broken experiences
 */
const EXCLUDED_VERSIONS = ["excludeME"];

/**
 * Normalize `renderer` URL parameter.
 * `regl` is a legacy alias for the WebGL implementation in `js/webgl/` (npm `regl` runtime).
 * @param {string} s raw query value
 * @returns {string|null}
 */
function parseRenderer(s) {
	if (s == null || s === "") {
		return null;
	}
	const x = String(s).toLowerCase();
	if (x === "webgpu") {
		return "webgpu";
	}
	if (x === "three" || x === "three.js") {
		return "three";
	}
	if (x === "p5" || x === "p5js" || x === "p5.js") {
		return "p5";
	}
	if (x === "regl" || x === "webgl") {
		return "webgl";
	}
	return String(s);
}

/**
 * Get Random Version
 *
 * Selects a random Matrix version from available options, excluding aliases
 * and deprecated versions to ensure users get a working experience.
 */
export function getRandomVersion(versions) {
	const keys = Object.keys(versions).filter((v) => !EXCLUDED_VERSIONS.includes(v));
	const randomKey = keys[Math.floor(Math.random() * keys.length)];
	return versions[randomKey];
}

/*
 * Get All Available Modes
 *
 * Returns a list of all available version keys, excluding aliases
 */
export function getAvailableModes() {
	return Object.keys(versions).filter((v) => !EXCLUDED_VERSIONS.includes(v));
}

/*
 * Get Available Effects
 *
 * Returns a list of all available effect names
 */
export function getAvailableEffects() {
	return ["none", "plain", "palette", "customStripes", "stripes", "rainbow", "spectrum", "image", "mirror", "doomFire", "gallery"];
}

/*
 * Font Definitions - The Languages of the Matrix
 *
 * Each font represents different script systems used across Matrix versions.
 * The glyphs are stored as Multi-channel Signed Distance Fields (MSDF) which
 * preserve crisp vector-like quality at any scale - essential for the Matrix's
 * precise geometric appearance.
 *
 * Key properties:
 * - glyphMSDFURL: Path to the MSDF texture containing all glyphs
 * - glyphSequenceLength: Total number of unique glyphs in the font
 * - glyphTextureGridSize: [width, height] grid layout of glyphs in the texture
 * - glintMSDFURL: Optional separate texture for glyph highlights/glints
 */
const fonts = {
	coptic: {
		/*
		 * Coptic Script - Language of the Paradise Matrix
		 * The script the Gnostic codices were written in, representing
		 * the idealistic predecessor Matrix that was "too perfect"
		 */
		glyphMSDFURL: "assets/coptic_msdf.png",
		glyphSequenceLength: 32,
		glyphTextureGridSize: [8, 8],
	},
	gothic: {
		/*
		 * Gothic Script - Language of the Nightmare Matrix
		 * The script the Codex Argenteus was written in, representing
		 * the harsh, Hobbesian predecessor that was "too brutal"
		 */
		glyphMSDFURL: "assets/gothic_msdf.png",
		glyphSequenceLength: 27,
		glyphTextureGridSize: [8, 8],
	},
	matrixcode: {
		/*
		 * Classic Matrix Code - The Iconic Green Rain
		 * The authentic glyphs seen in the original film trilogy,
		 * derived from katakana and Susan Kare's Chicago typeface
		 */
		glyphMSDFURL: "assets/matrixcode_msdf.png",
		glyphSequenceLength: 57,
		glyphTextureGridSize: [8, 8],
	},
	megacity: {
		/*
		 * Megacity Variant - Revolutions Special Edition
		 * Includes the Megacity glyph as seen in the opening titles
		 * of The Matrix Revolutions
		 */
		glyphMSDFURL: "assets/megacity_msdf.png",
		glyphSequenceLength: 64,
		glyphTextureGridSize: [8, 8],
	},
	resurrections: {
		/*
		 * Resurrections Code - The Evolved Matrix
		 * Updated glyph set from The Matrix Resurrections (2021) featuring
		 * 135 symbols - the most comprehensive Matrix font ever created.
		 * Includes separate glint textures for enhanced visual effects.
		 */
		glyphMSDFURL: "assets/resurrections_msdf.png",
		glintMSDFURL: "assets/resurrections_glint_msdf.png",
		glyphSequenceLength: 135,
		glyphTextureGridSize: [13, 12],
	},
	huberfishA: {
		/*
		 * Huberfish Alpha - Futuristic Variant A
		 * Fictional alphabet designed for sci-fi aesthetics,
		 * representing code from a utopian spacefaring civilization
		 */
		glyphMSDFURL: "assets/huberfish_a_msdf.png",
		glyphSequenceLength: 34,
		glyphTextureGridSize: [6, 6],
	},
	huberfishD: {
		/*
		 * Huberfish Delta - Futuristic Variant D
		 * Alternative style of the Huberfish alphabet with
		 * different geometric characteristics and spacing
		 */
		glyphMSDFURL: "assets/huberfish_d_msdf.png",
		glyphSequenceLength: 34,
		glyphTextureGridSize: [6, 6],
	},
	gtarg_tenretniolleh: {
		/*
		 * Gtarg Tenretniolleh - Experimental Font
		 * Specialized glyph set for alternative Matrix interpretations
		 * Name appears to be "hellointernetgtag" reversed - a digital Easter egg
		 */
		glyphMSDFURL: "assets/gtarg_tenretniolleh_msdf.png",
		glyphSequenceLength: 36,
		glyphTextureGridSize: [6, 6],
	},
	gtarg_alientext: {
		/*
		 * Gtarg Alien Text - Xenolinguistic Matrix
		 * Represents communication from non-human intelligences
		 * within the Matrix simulation - the language of the machines themselves
		 */
		glyphMSDFURL: "assets/gtarg_alientext_msdf.png",
		glyphSequenceLength: 38,
		glyphTextureGridSize: [8, 5],
	},
	neomatrixology: {
		/*
		 * Neo-Matrixology - Minimalist Code
		 * Reduced glyph set focusing on essential symbols,
		 * representing the simplified truth Neo perceives after awakening
		 */
		glyphMSDFURL: "assets/neomatrixology_msdf.png",
		glyphSequenceLength: 12,
		glyphTextureGridSize: [4, 4],
	},
	mathcode: {
		/*
		 * Mathcode - The Language of the Simulation
		 * Mathematical symbols, Greek letters, set-theory notation, directional arrows,
		 * stars, music notes, and more — the universal grammar of the Matrix's reality.
		 *
		 * Glyph order (7×6 grid, 42 glyphs):
		 *   0:∑  1:∆  2:∇  3:∞  4:≠  5:≈  6:∈
		 *   7:∉  8:←  9:→ 10:↑ 11:↓ 12:↔ 13:↕
		 *  14:⇒ 15:⇔ 16:ඞ 17:∫ 18:π 19:τ 20:ψ
		 *  21:φ 22:Ω 23:Φ 24:ε 25:β 26:α 27:Σ
		 *  28:♬ 29:☆ 30:✮ 31:★ 32:✯ 33:✫ 34:₊
		 *  35:˚ 36:˙ 37:⁂ 38:◇ 39:⋄ 40:⁺ 41:𝝿
		 */
		glyphMSDFURL: "assets/mathcode_msdf.png",
		glyphSequenceLength: 42,
		glyphTextureGridSize: [7, 6],
	},
	alphabet: {
		/*
		 * Alphabet - The Human Language
		 * Full Latin alphabet in uppercase and lowercase — the building blocks of human
		 * communication cascading through the simulation. Letters A–Z and a–z rendered
		 * as falling digital rain, rotating and cycling through the Matrix.
		 *
		 * Glyph order (8×7 grid, 56 cells — 52 glyphs, last 4 cells unused):
		 *   0:A  1:B  2:C  3:D  4:E  5:F  6:G  7:H
		 *   8:I  9:J 10:K 11:L 12:M 13:N 14:O 15:P
		 *  16:Q 17:R 18:S 19:T 20:U 21:V 22:W 23:X
		 *  24:Y 25:Z 26:a 27:b 28:c 29:d 30:e 31:f
		 *  32:g 33:h 34:i 35:j 36:k 37:l 38:m 39:n
		 *  40:o 41:p 42:q 43:r 44:s 45:t 46:u 47:v
		 *  48:w 49:x 50:y 51:z  (52-55: empty)
		 */
		glyphMSDFURL: "assets/alphabet_msdf.png",
		glyphSequenceLength: 52,
		glyphTextureGridSize: [8, 7],
	},
};

/*
 * Texture Assets - Surface Materials for the Digital World
 *
 * These textures can be applied to glyphs to create different surface
 * appearances, adding depth and variety to the Matrix's visual language.
 * Each texture represents a different aspect of digital reality.
 */
const textureURLs = {
	sand: "assets/sand.png", // Organic, natural texture - reality bleeding through
	pixels: "assets/pixel_grid.png", // Raw digital structure - the Matrix's true form
	mesh: "assets/mesh.png", // Network connections - the web of the simulation
	metal: "assets/metal.png", // Industrial reality - the machine world
};

/*
 * Color Space Constructors
 *
 * These utility functions create color specifications for different color spaces:
 * - HSL: Human-intuitive (Hue, Saturation, Lightness)
 * - RGB: Machine-native (Red, Green, Blue)
 *
 * HSL is often more convenient for creating pleasing color palettes,
 * while RGB maps directly to display hardware capabilities.
 */
const hsl = (...values) => ({ space: "hsl", values });
const rgb = (...values) => ({ space: "rgb", values });

/*
 * Default Configuration Values - The Matrix's Base Parameters
 *
 * These settings define the fundamental characteristics of the digital rain effect.
 * Like the Architect's carefully balanced equations, each parameter influences
 * the overall behavior and appearance of the simulation.
 *
 * Categories:
 * - Visual: Colors, fonts, effects, and appearance
 * - Animation: Speeds, timing, and movement parameters
 * - Rendering: Performance, quality, and technical settings
 * - Interaction: Camera, input, and user interface options
 */
const defaults = {
	/* === Font and Glyph Settings === */
	font: "matrixcode", // Default to classic Matrix typography

	/* === Visual Effects === */
	effect: "palette", // Post-processing effect to apply (palette is the classic Matrix look)

	baseTexture: null, // Optional texture applied to the glyph base layer
	glintTexture: null, // Optional texture applied to glyph highlights

	/* === Camera and Interaction === */
	useCamera: false, // Enable webcam input for interactive effects

	/* === Color Configuration === */
	backgroundColor: hsl(0, 0, 0), // The void behind the glyphs - pure black

	/* === Cursor (Raindrop Leader) Settings === */
	isolateCursor: true, // Whether cursor has distinct appearance from other glyphs
	cursorColor: hsl(0.242, 1, 0.73), // Cyan-green cursor color (classic Matrix accent)

	cursorIntensity: 2, // Brightness multiplier for a cursor glow

	/* === Glint (Highlight) Settings === */
	isolateGlint: false, // Whether to render special glyph highlights
	glintColor: hsl(0, 0, 1), // Pure white glint color for maximum contrast
	glintIntensity: 1, // Brightness multiplier for glint effects

	/* === 3D and Perspective === */
	volumetric: false, // Enable 3D mode with depth and perspective
	forwardSpeed: 0.25, // Speed that 3D raindrops approach the viewer

	/* === Animation and Timing === */
	animationSpeed: 1, // Global multiplier for all animation speeds
	fps: 60, // Target frame rate for smooth motion

	/* === Procedural fire (effect=doomFire* on the native WebGL/WebGPU renderers) === */
	firePalette: DEFAULT_FIRE_PALETTE, // classic | matrix | blue | violet | blend
	fireBlendDuration: null, // fixed cross-fade milliseconds for blend; null picks a random 4–12 s
	fireSeed: 12345, // PRNG seed; identical seeds reproduce identical frames
	fireCooling: 0.85, // Heat removed per simulation step (0..8)
	fireWind: 0, // Horizontal drift bias (-2..2)
	fireIntensity: 1, // Bottom-row fuel multiplier (0..1)

	cycleSpeed: 0.03, // Rate at which glyphs change their symbols
	cycleFrameSkip: 1, // Minimum frames between glyph symbol changes
	baseBrightness: -0.5, // The brightness of the glyphs, before any effects are applied
	baseContrast: 1.1, // The contrast of the glyphs, before any effects are applied
	glintBrightness: -1.5, // The brightness of the glints, before any effects are applied
	glintContrast: 2.5, // The contrast of the glints, before any effects are applied
	brightnessOverride: 0.0, // A global override to the brightness of displayed glyphs. Only used if it is > 0.
	brightnessThreshold: 0, // The minimum brightness for a glyph to still be considered visible
	brightnessDecay: 1.0, // The rate at which glyphs light up and dim
	ditherMagnitude: 0.05, // The magnitude of the random per-pixel dimming
	fallSpeed: 0.3, // The speed the raindrops progress downwards
	glyphEdgeCrop: 0.0, // The border around a glyph in a font texture that should be cropped out
	glyphHeightToWidth: 1, // The aspect ratio of glyphs
	glyphVerticalSpacing: 1, // The ratio of the vertical distance between glyphs to their height
	glyphFlip: false, // Whether to horizontally reflect the glyphs
	glyphRotation: 0, // An angle to rotate the glyphs. Currently limited to 90° increments
	glyphRandomFlip: false, // Whether to randomly flip individual glyphs horizontally and vertically
	hasThunder: false, // An effect that adds dramatic lightning flashes
	isPolar: false, // Whether the glyphs arc across the screen or sit in a standard grid
	rippleTypeName: null, // The variety of the ripple effect
	rippleThickness: 0.2, // The thickness of the ripple effect
	rippleScale: 30, // The size of the ripple effect
	rippleSpeed: 0.2, // The rate at which the ripple effect progresses
	numColumns: 80, // The maximum dimension of the glyph grid
	density: 1, // In volumetric mode, the number of actual columns compared to the grid
	palette: [
		// The color palette that glyph brightness is color mapped to
		{ color: hsl(0.3, 0.9, 0.0), at: 0.0 },
		{ color: hsl(0.3, 0.9, 0.2), at: 0.2 },
		{ color: hsl(0.3, 0.9, 0.7), at: 0.7 },
		{ color: hsl(0.3, 0.9, 0.8), at: 0.8 },
	],
	raindropLength: 0.75, // Adjusts the frequency of raindrops (and their length) in a column
	slant: 0, // The angle at which rain falls; the orientation of the glyph grid
	resolution: 0.75, // An overall scale multiplier
	useHalfFloat: false,
	renderer: "webgl", // webgpu | webgl | three | p5 (URL may still use legacy alias regl)
	suppressWarnings: false, // Whether to show warnings to visitors on a load
	isometric: false,
	useHoloplay: false,
	loops: false,
	skipIntro: false,
	testFix: null,
	// Spotify integration settings
	spotifyEnabled: false, // Whether Spotify integration is active
	spotifyClientId: null, // Spotify application client ID
	spotifyControlsVisible: false, // Whether Spotify controls UI is visible by default

	// Date/time clock overlay: "auto" shows it on a phone-sized installed/fullscreen PWA
	dateTimeOverlay: "auto",

	// Screensaver mode settings
	screensaverMode: true, // Whether to enable automatic mode switching
	modeDisplayEnabled: true, // Whether to show current mode information
	modeSwitchInterval: 600000, // Time between mode switches in milliseconds (10 minutes)
	availableModes: null, // Array of modes to cycle through (null = all modes)
	showModeInfo: true, // Whether to display the current version and effect info

	// Multi-monitor fullscreen settings
	fullscreenMultiple: false, // Enable fullscreen on multiple displays (independent instances)
	fullscreenUniform: false, // Enable fullscreen on multiple displays (uniform config)
	multiMonitorChild: false, // Internal flag: indicates this is a child window spawned for multi-monitor
	screenIndex: null, // Internal: screen index for child windows
};

export const versions = {
	classic: {},
	megacity: {
		font: "megacity",
		animationSpeed: 0.5,
		numColumns: 40,
	},
	neomatrixology: {
		font: "neomatrixology",
		animationSpeed: 0.8,
		numColumns: 40,
		palette: [
			{ color: hsl(0.15, 0.9, 0.0), at: 0.0 },
			{ color: hsl(0.15, 0.9, 0.2), at: 0.2 },
			{ color: hsl(0.15, 0.9, 0.7), at: 0.7 },
			{ color: hsl(0.15, 0.9, 0.8), at: 0.8 },
		],
		cursorColor: hsl(0.167, 1, 0.75),
		cursorIntensity: 2,
	},
	operator: {
		cursorColor: hsl(0.375, 1, 0.66),
		cursorIntensity: 3,
		bloomSize: 0.6,
		bloomStrength: 0.75,
		highPassThreshold: 0.0,
		cycleSpeed: 0.01,
		cycleFrameSkip: 8,
		brightnessOverride: 0.22,
		brightnessThreshold: 0,
		fallSpeed: 0.6,
		glyphEdgeCrop: 0.15,
		glyphHeightToWidth: 1.35,
		rippleTypeName: "box",
		numColumns: 108,
		palette: [
			{ color: hsl(0.4, 0.8, 0.0), at: 0.0 },
			{ color: hsl(0.4, 0.8, 0.5), at: 0.5 },
			{ color: hsl(0.4, 0.8, 1.0), at: 1.0 },
		],
		raindropLength: 1.5,
	},
	nightmare: {
		font: "gothic",
		isolateCursor: false,
		highPassThreshold: 0.7,
		baseBrightness: -0.8,
		brightnessDecay: 0.75,
		fallSpeed: 1.2,
		hasThunder: true,
		numColumns: 60,
		cycleSpeed: 0.35,
		palette: [
			{ color: hsl(0.0, 1.0, 0.0), at: 0.0 },
			{ color: hsl(0.0, 1.0, 0.2), at: 0.2 },
			{ color: hsl(0.0, 1.0, 0.4), at: 0.4 },
			{ color: hsl(0.1, 1.0, 0.7), at: 0.7 },
			{ color: hsl(0.2, 1.0, 1.0), at: 1.0 },
		],
		raindropLength: 0.5,
		slant: (22.5 * Math.PI) / 180,
	},
	paradise: {
		font: "coptic",
		isolateCursor: false,
		bloomStrength: 1,
		highPassThreshold: 0,
		cycleSpeed: 0.005,
		baseBrightness: -1.3,
		baseContrast: 2,
		brightnessDecay: 0.05,
		fallSpeed: 0.02,
		isPolar: true,
		rippleTypeName: "circle",
		rippleSpeed: 0.1,
		numColumns: 40,
		palette: [
			{ color: hsl(0.0, 0.0, 0.0), at: 0.0 },
			{ color: hsl(0.0, 0.8, 0.3), at: 0.3 },
			{ color: hsl(0.1, 0.8, 0.5), at: 0.5 },
			{ color: hsl(0.1, 1.0, 0.6), at: 0.6 },
			{ color: hsl(0.1, 1.0, 0.9), at: 0.9 },
		],
		raindropLength: 0.4,
	},
	resurrections: {
		font: "resurrections",
		glyphEdgeCrop: 0.1,
		cursorColor: hsl(0.292, 1, 0.8),
		cursorIntensity: 2,
		baseBrightness: -0.7,
		baseContrast: 1.17,
		highPassThreshold: 0,
		numColumns: 70,
		cycleSpeed: 0.03,
		bloomStrength: 0.7,
		fallSpeed: 0.3,
		palette: [
			{ color: hsl(0.375, 0.9, 0.0), at: 0.0 },
			{ color: hsl(0.375, 1.0, 0.6), at: 0.92 },
			{ color: hsl(0.375, 1.0, 1.0), at: 1.0 },
		],
	},
	trinity: {
		font: "resurrections",
		glintTexture: "metal",
		baseTexture: "pixels",
		glyphEdgeCrop: 0.1,
		cursorColor: hsl(0.292, 1, 0.8),
		cursorIntensity: 2,
		isolateGlint: true,
		glintColor: hsl(0.131, 1, 0.6),
		glintIntensity: 3,
		glintBrightness: -0.5,
		glintContrast: 1.5,
		baseBrightness: -0.4,
		baseContrast: 1.5,
		highPassThreshold: 0,
		numColumns: 60,
		cycleSpeed: 0.03,
		bloomStrength: 0.7,
		fallSpeed: 0.3,
		palette: [
			{ color: hsl(0.37, 0.6, 0.0), at: 0.0 },
			{ color: hsl(0.37, 0.6, 0.5), at: 1.0 },
		],
		volumetric: true,
		forwardSpeed: 0.2,
		raindropLength: 0.3,
		density: 0.75,
	},
	morpheus: {
		font: "resurrections",
		glintTexture: "mesh",
		baseTexture: "metal",
		glyphEdgeCrop: 0.1,
		cursorColor: hsl(0.333, 1, 0.85),
		cursorIntensity: 2,
		isolateGlint: true,
		glintColor: hsl(0.4, 1, 0.5),
		glintIntensity: 2,
		glintBrightness: -1.5,
		glintContrast: 3,
		baseBrightness: -0.3,
		baseContrast: 1.5,
		highPassThreshold: 0,
		numColumns: 60,
		bloomStrength: 0.7,
		fallSpeed: 0.3,
		palette: [
			{ color: hsl(0.97, 0.6, 0.0), at: 0.0 },
			{ color: hsl(0.97, 0.6, 0.5), at: 1.0 },
		],
		cycleSpeed: 0.015,
		volumetric: true,
		forwardSpeed: 0.1,
		raindropLength: 0.4,
		density: 0.75,
	},
	bugs: {
		font: "resurrections",
		glintTexture: "sand",
		baseTexture: "metal",
		glyphEdgeCrop: 0.1,
		cursorColor: hsl(0.619, 1, 0.65),
		cursorIntensity: 2,
		isolateGlint: true,
		glintColor: hsl(0.625, 1, 0.6),
		glintIntensity: 3,
		glintBrightness: -1,
		glintContrast: 3,
		baseBrightness: -0.3,
		baseContrast: 1.5,
		highPassThreshold: 0,
		numColumns: 60,
		bloomStrength: 0.7,
		fallSpeed: 0.3,
		palette: [
			{ color: hsl(0.12, 0.6, 0.0), at: 0.0 },
			{ color: hsl(0.14, 0.6, 0.5), at: 1.0 },
		],
		cycleSpeed: 0.01,
		volumetric: true,
		forwardSpeed: 0.4,
		raindropLength: 0.3,
		density: 0.75,
	},
	palimpsest: {
		font: "huberfishA",
		isolateCursor: false,
		bloomStrength: 0.2,
		numColumns: 40,
		raindropLength: 1.2,
		cycleFrameSkip: 3,
		fallSpeed: 0.5,
		slant: Math.PI * -0.0625,
		palette: [
			{ color: hsl(0.15, 0.25, 0.9), at: 0.0 },
			{ color: hsl(0.6, 0.8, 0.1), at: 0.4 },
		],
	},
	twilight: {
		font: "huberfishD",
		cursorColor: hsl(0.167, 1, 0.8),
		cursorIntensity: 1.5,
		bloomStrength: 0.1,
		numColumns: 50,
		raindropLength: 0.9,
		fallSpeed: 0.1,
		highPassThreshold: 0.0,
		palette: [
			{ color: hsl(0.6, 1.0, 0.05), at: 0.0 },
			{ color: hsl(0.6, 0.8, 0.1), at: 0.1 },
			{ color: hsl(0.88, 0.8, 0.5), at: 0.5 },
			{ color: hsl(0.15, 1.0, 0.6), at: 0.8 },
			// { color: hsl(0.1, 1.0, 0.9), at: 1.0 },
		],
	},

	holoplay: {
		font: "resurrections",
		glintTexture: "metal",
		glyphEdgeCrop: 0.1,
		cursorColor: hsl(0.292, 1, 0.8),
		cursorIntensity: 2,
		isolateGlint: true,
		glintColor: hsl(0.131, 1, 0.6),
		glintIntensity: 3,
		glintBrightness: -0.5,
		glintContrast: 1.5,
		baseBrightness: -0.4,
		baseContrast: 1.5,
		highPassThreshold: 0,
		cycleSpeed: 0.03,
		bloomStrength: 0.7,
		fallSpeed: 0.3,
		palette: [
			{ color: hsl(0.37, 0.6, 0.0), at: 0.0 },
			{ color: hsl(0.37, 0.6, 0.5), at: 1.0 },
		],
		raindropLength: 0.3,

		renderer: "webgl",
		numColumns: 20,
		ditherMagnitude: 0,
		volumetric: true,
		forwardSpeed: 0,
		density: 3,
		useHoloplay: true,
	},

	["3d"]: {
		volumetric: true,
		fallSpeed: 0.5,
		cycleSpeed: 0.03,
		baseBrightness: -0.9,
		baseContrast: 1.5,
		raindropLength: 0.3,
	},

	mathcode: {
		/*
		 * Mathcode — The Universal Language
		 * Mathematical notation, Greek letters, set theory, directional arrows, stars, and
		 * music symbols rendered as cascading digital rain. The simulation speaks in equations:
		 * ∑∆∇∞≠≈∈∉ ←→↑↓↔↕⇒⇔ ∫πτψφΩΦεβαΣ ♬☆✮★✯✫ ₊˚˙⁂◇⋄⁺𝝿 and the ඞ that started it all.
		 * Symbols randomly flip horizontally and vertically for added visual variety.
		 */
		font: "mathcode",
		numColumns: 50,
		animationSpeed: 0.7,
		cycleSpeed: 0.05,
		fallSpeed: 0.6,
		bloomStrength: 0.7,
		bloomSize: 0.4,
		highPassThreshold: 0,
		baseBrightness: -0.5,
		baseContrast: 1.2,
		cursorColor: hsl(0.55, 1, 0.9),
		cursorIntensity: 2,
		palette: [
			{ color: hsl(0.55, 0.9, 0.0), at: 0.0 },
			{ color: hsl(0.55, 1.0, 0.4), at: 0.6 },
			{ color: hsl(0.56, 1.0, 0.8), at: 0.9 },
			{ color: hsl(0.57, 1.0, 1.0), at: 1.0 },
		],
		// Short enough that one full brightness cycle is always visible across the column
		// (numColumns * 0.01 / raindropLength > 1), ensuring dark gaps between glyphs.
		raindropLength: 0.45,
		glyphRandomFlip: true,
	},

	["mathcode-3d"]: {
		font: "mathcode",
		volumetric: true,

		// Favor readability in depth: fewer columns than 2D mathcode,
		// higher density, and a moderate forward motion.
		numColumns: 44,
		density: 1.35,
		forwardSpeed: 0.22,

		animationSpeed: 0.75,
		cycleSpeed: 0.045,
		fallSpeed: 0.55,
		// Match classic 3d raindropLength so dark gaps are always visible.
		// For this preset's numColumns: 44, numColumns * 0.01 / raindropLength = 1.47 cycles;
		// trinity/bugs share raindropLength: 0.3, but use different numColumns.
		raindropLength: 0.3,

		// Keep 3D "tunnel" clean.
		isPolar: false,
		slant: 0,

		baseBrightness: -0.85,
		baseContrast: 1.6,
		bloomStrength: 0.8,
		bloomSize: 0.45,
		highPassThreshold: 0,

		cursorColor: hsl(0.55, 1, 0.95),
		cursorIntensity: 2.2,
		palette: [
			{ color: hsl(0.55, 0.9, 0.0), at: 0.0 },
			{ color: hsl(0.55, 1.0, 0.35), at: 0.55 },
			{ color: hsl(0.56, 1.0, 0.8), at: 0.9 },
			{ color: hsl(0.57, 1.0, 1.0), at: 1.0 },
		],

		glyphRandomFlip: true,
	},

	mathcode_alphabet_three: {
		/*
		 * Mathcode + alphabet via Three.js (experimental): even columns sample the mathcode
		 * glyph set, odd columns the Latin A–Za–z set. Not MSDF / bloom / effects — see RENDERING_PIPELINE.md.
		 */
		font: "mathcode",
		renderer: "three",
		numColumns: 44,
		animationSpeed: 0.75,
		cycleSpeed: 0.05,
		fallSpeed: 0.45,
		baseBrightness: -0.45,
		baseContrast: 1.15,
		cursorColor: hsl(0.45, 1, 0.85),
		cursorIntensity: 2,
		palette: [
			{ color: hsl(0.52, 0.9, 0.0), at: 0.0 },
			{ color: hsl(0.52, 1.0, 0.45), at: 0.55 },
			{ color: hsl(0.36, 1.0, 0.5), at: 0.85 },
			{ color: hsl(0.36, 1.0, 0.95), at: 1.0 },
		],
		raindropLength: 1.0,
		resolution: 0.8,
	},

	mathcode_p5: {
		/*
		 * Mathcode via p5.js (experimental): 2D canvas text columns using the same glyph list as
		 * `fonts.mathcode`. Not MSDF / bloom / effects — see RENDERING_PIPELINE.md.
		 */
		font: "mathcode",
		renderer: "p5",
		numColumns: 48,
		animationSpeed: 0.75,
		cycleSpeed: 0.05,
		fallSpeed: 0.5,
		baseBrightness: -0.45,
		baseContrast: 1.1,
		cursorColor: hsl(0.55, 1, 0.88),
		cursorIntensity: 2,
		palette: [
			{ color: hsl(0.55, 0.9, 0.0), at: 0.0 },
			{ color: hsl(0.55, 1.0, 0.45), at: 0.55 },
			{ color: hsl(0.56, 1.0, 0.85), at: 0.95 },
		],
		raindropLength: 1.0,
		resolution: 0.8,
	},

	alphabet: {
		/*
		 * Alphabet — The Human Language
		 * The full Latin alphabet in uppercase (A–Z) and lowercase (a–z) cascading as
		 * digital rain. Letters randomly flip horizontally and vertically as they fall,
		 * transforming the language of humanity into the code of the simulation.
		 * "The Matrix is everywhere. It is all around us."
		 */
		font: "alphabet",
		numColumns: 60,
		animationSpeed: 0.8,
		cycleSpeed: 0.04,
		fallSpeed: 0.4,
		bloomStrength: 0.7,
		bloomSize: 0.4,
		highPassThreshold: 0,
		baseBrightness: -0.5,
		baseContrast: 1.2,
		cursorColor: hsl(0.35, 1, 0.8),
		cursorIntensity: 2,
		palette: [
			{ color: hsl(0.35, 0.9, 0.0), at: 0.0 },
			{ color: hsl(0.35, 1.0, 0.4), at: 0.6 },
			{ color: hsl(0.36, 1.0, 0.8), at: 0.9 },
			{ color: hsl(0.37, 1.0, 1.0), at: 1.0 },
		],
		raindropLength: 1.2,
		glyphRandomFlip: true,
	},
};
versions.throwback = versions.operator;
versions.updated = versions.resurrections;
versions["1999"] = versions.operator;
versions["2003"] = versions.classic;
versions["2021"] = versions.resurrections;

const range = (f, min = -Infinity, max = Infinity) => Math.max(min, Math.min(max, f));
const nullNaN = (f) => (isNaN(f) ? null : f);
const isTrue = (s) => s.toLowerCase().includes("true");

const parseColor = (isHSL) => (s) => ({
	space: isHSL ? "hsl" : "rgb",
	values: s.split(",").map(parseFloat),
});

const parseColors = (isHSL) => (s) => {
	const values = s.split(",").map(parseFloat);
	const space = isHSL ? "hsl" : "rgb";
	return Array(Math.floor(values.length / 3))
		.fill(undefined, undefined, undefined)
		.map((_, index) => ({
			space,
			values: values.slice(index * 3, (index + 1) * 3),
		}));
};

const parsePalette = (isHSL) => (s) => {
	const values = s.split(",").map(parseFloat);
	const space = isHSL ? "hsl" : "rgb";
	return Array(Math.floor(values.length / 4))
		.fill(undefined, undefined, undefined)
		.map((_, index) => {
			const colorValues = values.slice(index * 4, (index + 1) * 4);
			return {
				color: {
					space,
					values: colorValues.slice(0, 3),
				},
				at: colorValues[3],
			};
		});
};

const paramMapping = {
	testFix: { key: "testFix", parser: (s) => s },
	version: { key: "version", parser: (s) => s },
	font: { key: "font", parser: (s) => s },
	effect: { key: "effect", parser: (s) => s },
	camera: { key: "useCamera", parser: isTrue },
	numColumns: { key: "numColumns", parser: (s) => nullNaN(parseInt(s)) },
	density: { key: "density", parser: (s) => nullNaN(range(parseFloat(s), 0)) },
	resolution: { key: "resolution", parser: (s) => nullNaN(parseFloat(s)) },
	animationSpeed: {
		key: "animationSpeed",
		parser: (s) => nullNaN(parseFloat(s)),
	},
	forwardSpeed: {
		key: "forwardSpeed",
		parser: (s) => nullNaN(parseFloat(s)),
	},
	cycleSpeed: { key: "cycleSpeed", parser: (s) => nullNaN(parseFloat(s)) },
	fallSpeed: { key: "fallSpeed", parser: (s) => nullNaN(parseFloat(s)) },
	raindropLength: {
		key: "raindropLength",
		parser: (s) => nullNaN(parseFloat(s)),
	},
	slant: {
		key: "slant",
		parser: (s) => nullNaN((parseFloat(s) * Math.PI) / 180),
	},
	bloomSize: {
		key: "bloomSize",
		parser: (s) => nullNaN(range(parseFloat(s), 0, 1)),
	},
	bloomStrength: {
		key: "bloomStrength",
		parser: (s) => nullNaN(range(parseFloat(s), 0, 1)),
	},
	ditherMagnitude: {
		key: "ditherMagnitude",
		parser: (s) => nullNaN(range(parseFloat(s), 0, 1)),
	},
	url: { key: "bgURL", parser: (s) => s },
	palette: { key: "palette", parser: parsePalette(false) },
	stripeColors: { key: "stripeColors", parser: parseColors(false) },
	backgroundColor: { key: "backgroundColor", parser: parseColor(false) },
	cursorColor: { key: "cursorColor", parser: parseColor(false) },
	glintColor: { key: "glintColor", parser: parseColor(false) },

	paletteHSL: { key: "palette", parser: parsePalette(true) },
	stripeHSL: { key: "stripeColors", parser: parseColors(true) },
	backgroundHSL: { key: "backgroundColor", parser: parseColor(true) },
	cursorHSL: { key: "cursorColor", parser: parseColor(true) },
	glintHSL: { key: "glintColor", parser: parseColor(true) },

	cursorIntensity: {
		key: "cursorIntensity",
		parser: (s) => nullNaN(range(parseFloat(s), 0, Infinity)),
	},

	glyphIntensity: {
		key: "glyphIntensity",
		parser: (s) => nullNaN(range(parseFloat(s), 0, Infinity)),
	},

	volumetric: { key: "volumetric", parser: isTrue },
	glyphFlip: { key: "glyphFlip", parser: isTrue },
	glyphRandomFlip: { key: "glyphRandomFlip", parser: isTrue },
	glyphRotation: {
		key: "glyphRotation",
		parser: (s) => nullNaN(range(parseFloat(s), 0, Infinity)),
	},
	loops: { key: "loops", parser: isTrue },
	fps: { key: "fps", parser: (s) => nullNaN(range(parseFloat(s), 0, 60)) },

	// Fire simulation parameters are validated here so invalid URLs cannot reach the GPU passes.
	firePalette: { key: "firePalette", parser: (s) => (isFirePalette(s) ? s : null) },
	fireBlendDuration: { key: "fireBlendDuration", parser: (s) => nullNaN(Math.floor(range(parseFloat(s), 250, 60000))) },
	fireSeed: { key: "fireSeed", parser: (s) => nullNaN(Math.floor(range(parseFloat(s), 0, 4294967295))) },
	fireCooling: { key: "fireCooling", parser: (s) => nullNaN(range(parseFloat(s), 0, 8)) },
	fireWind: { key: "fireWind", parser: (s) => nullNaN(range(parseFloat(s), -2, 2)) },
	fireIntensity: { key: "fireIntensity", parser: (s) => nullNaN(range(parseFloat(s), 0, 1)) },

	skipIntro: { key: "skipIntro", parser: isTrue },
	renderer: { key: "renderer", parser: parseRenderer },
	suppressWarnings: { key: "suppressWarnings", parser: isTrue },
	once: { key: "once", parser: isTrue },
	isometric: { key: "isometric", parser: isTrue },
	// Spotify integration parameters
	spotifyEnabled: { key: "spotifyEnabled", parser: isTrue },
	spotifyClientId: { key: "spotifyClientId", parser: (s) => s },
	spotifyControls: { key: "spotifyControlsVisible", parser: isTrue },

	// Date/time clock overlay: "auto" | "true" | "false"
	dateTimeOverlay: { key: "dateTimeOverlay", parser: (s) => s },

	// Screensaver mode parameters
	screensaver: { key: "screensaverMode", parser: isTrue },
	modeDisplay: { key: "modeDisplayEnabled", parser: isTrue },
	switchInterval: { key: "modeSwitchInterval", parser: (s) => nullNaN(Math.max(60000, parseInt(s))) }, // Minimum 1 minute
	showModeInfo: { key: "showModeInfo", parser: isTrue },

	// Gallery screensaver timing
	shaderDisplayDuration: { key: "shaderDisplayDuration", parser: (s) => nullNaN(parseInt(s)) },
	fortuneDuration: { key: "fortuneDuration", parser: (s) => nullNaN(parseInt(s)) },
	screenshotCaptureDuration: { key: "screenshotCaptureDuration", parser: (s) => nullNaN(parseInt(s)) },

	// Multi-monitor fullscreen parameters
	fullscreenMultiple: { key: "fullscreenMultiple", parser: isTrue },
	fullscreenUniform: { key: "fullscreenUniform", parser: isTrue },
	multiMonitorChild: { key: "multiMonitorChild", parser: isTrue },
	screenIndex: { key: "screenIndex", parser: (s) => nullNaN(parseInt(s)) },
};

paramMapping.paletteRGB = paramMapping.palette;
paramMapping.stripeRGB = paramMapping.stripeColors;
paramMapping.backgroundRGB = paramMapping.backgroundColor;
paramMapping.cursorRGB = paramMapping.cursorColor;
paramMapping.glintRGB = paramMapping.glintColor;

paramMapping.width = paramMapping.numColumns;
paramMapping.dropLength = paramMapping.raindropLength;
paramMapping.angle = paramMapping.slant;
paramMapping.colors = paramMapping.stripeColors;

export default (urlParams) => {
	// Backward compatibility for legacy effect names
	if (urlParams.effect === "pride") {
		urlParams.effect = "rainbow";
	}
	if (urlParams.effect === "transPride") {
		urlParams.effect = "spectrum";
	}

	const validParams = Object.fromEntries(
		Object.entries(urlParams)
			.filter(([key]) => key in paramMapping)
			.map(([key, value]) => [paramMapping[key].key, paramMapping[key].parser(value)])
			.filter(([_, value]) => value != null),
	);

	if (validParams.effect != null) {
		if (validParams.cursorColor == null) {
			validParams.cursorColor = hsl(0, 0, 1);
		}

		if (validParams.cursorIntensity == null) {
			validParams.cursorIntensity = 2;
		}

		if (validParams.glintColor == null) {
			validParams.glintColor = hsl(0, 0, 1);
		}

		if (validParams.glyphIntensity == null) {
			validParams.glyphIntensity = 1;
		}
	}

	const version = validParams.version in versions ? versions[validParams.version] : versions.updated;
	const fontName = [validParams.font, version.font, defaults.font].find((name) => name in fonts);
	const font = fonts[fontName];

	const baseTextureURL = textureURLs[[version.baseTexture, defaults.baseTexture].find((name) => name in textureURLs)];
	const hasBaseTexture = baseTextureURL != null;
	const glintTextureURL = textureURLs[[version.glintTexture, defaults.glintTexture].find((name) => name in textureURLs)];
	const hasGlintTexture = glintTextureURL != null;

	const config = {
		...defaults,
		...version,
		...font,
		...validParams,
		baseTextureURL,
		glintTextureURL,
		hasBaseTexture,
		hasGlintTexture,
	};

	/*
	 * Fire uses the native GPU renderers rather than the experimental rain-only
	 * p5/three paths. The substitution is explicit and reported here instead of
	 * silently claiming support for a renderer that has no fire pass.
	 */
	if (isFireEffect(config.effect) && ["three", "p5"].includes(config.renderer)) {
		config.renderer = "webgl";
	}

	// A palette supplied by a preset or an out-of-range URL must not reach makePalette().
	if (!isFirePalette(config.firePalette)) {
		config.firePalette = DEFAULT_FIRE_PALETTE;
	}

	if (config.bloomSize <= 0) {
		config.bloomStrength = 0;
	}

	return config;
};

/**
 * Serialize configuration to URL parameters
 * Used for multi-monitor uniform mode to pass config to child windows
 * @param {Object} config - Configuration object to serialize
 * @returns {string} URL query string with serialized config
 */
export function serializeConfig(config) {
	const params = new URLSearchParams();

	// Conversion constant for angle serialization
	const RADIANS_TO_DEGREES = 180 / Math.PI;

	// Core parameters that should be passed to child windows
	const serializableParams = [
		"version",
		"font",
		"effect",
		"numColumns",
		"resolution",
		"animationSpeed",
		"forwardSpeed",
		"cycleSpeed",
		"fallSpeed",
		"raindropLength",
		"slant",
		"bloomSize",
		"bloomStrength",
		"volumetric",
		"fps",
		"firePalette",
		"fireBlendDuration",
		"fireSeed",
		"fireCooling",
		"fireWind",
		"fireIntensity",
		"renderer",
		"suppressWarnings",
		"cursorIntensity",
		"glyphIntensity",
		"ditherMagnitude",
		"glyphFlip",
		"glyphRotation",
		"isometric",
		"loops",
	];

	// Add each parameter if it differs from default or is explicitly set
	for (const key of serializableParams) {
		if (config[key] !== undefined && config[key] !== null) {
			// Special handling for different types
			if (typeof config[key] === "boolean") {
				params.set(key, config[key].toString());
			} else if (typeof config[key] === "number") {
				// For slant, convert back to degrees
				if (key === "slant") {
					params.set(key, (config[key] * RADIANS_TO_DEGREES).toString());
				} else {
					params.set(key, config[key].toString());
				}
			} else if (typeof config[key] === "string") {
				params.set(key, config[key]);
			}
		}
	}

	// Handle color parameters (convert from internal format to URL format)
	if (config.backgroundColor && config.backgroundColor.values) {
		const values = config.backgroundColor.values.join(",");
		params.set(config.backgroundColor.space === "hsl" ? "backgroundHSL" : "backgroundColor", values);
	}

	if (config.cursorColor && config.cursorColor.values) {
		const values = config.cursorColor.values.join(",");
		params.set(config.cursorColor.space === "hsl" ? "cursorHSL" : "cursorColor", values);
	}

	if (config.glintColor && config.glintColor.values) {
		const values = config.glintColor.values.join(",");
		params.set(config.glintColor.space === "hsl" ? "glintHSL" : "glintColor", values);
	}

	if (config.palette && Array.isArray(config.palette)) {
		const paletteValues = config.palette.flatMap((p) => [...p.color.values, p.at]).join(",");
		const space = config.palette[0]?.color.space || "hsl";
		params.set(space === "hsl" ? "paletteHSL" : "palette", paletteValues);
	}

	if (config.stripeColors && Array.isArray(config.stripeColors)) {
		const stripeValues = config.stripeColors.flatMap((c) => c.values).join(",");
		const space = config.stripeColors[0]?.space || "rgb";
		params.set(space === "hsl" ? "stripeHSL" : "stripeColors", stripeValues);
	}

	return params.toString();
}
