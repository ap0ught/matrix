import makeConfig, { getAvailableModes } from "./config.js";
import { loadClockSetting, loadFavoriteVersions } from "./mode-favorites.js";
import SpotifyIntegration from "./spotify.js";
import SpotifyUI from "./spotify-ui.js";
import ModeManager from "./mode-manager.js";
import ModeDisplay from "./mode-display.js";
import GalleryManager, { buildGalleryURL } from "./gallery.js";
import { formatModeName } from "./utils.js";
import MultiMonitorManager from "./multi-monitor.js";
import { setMultiMonitorManager, setMatrixConfig } from "./fullscreen.js";
import { updateFavicon } from "./favicon.js";
import DateTimeOverlay from "./clock.js";

/*
 * Matrix Digital Rain - Main Entry Point
 *
 * This is the primary application bootstrap that initializes the Matrix
 * digital rain effect. It handles renderer selection between WebGL and WebGPU,
 * detects software rendering fallbacks, and presents Matrix-themed warnings.
 */

/**
 * Looking Glass Holoplay quilt rendering exists only on the WebGL path (`js/webgl`).
 */
function enforceHoloplayRenderer(config) {
	if (!config.useHoloplay) {
		return;
	}
	const r = config.renderer?.toLowerCase?.();
	if (r === "webgpu") {
		console.warn("[Matrix] Looking Glass (Holoplay) requires WebGL; ignoring renderer=webgpu for this session.");
		config.renderer = "webgl";
	}
	if (r === "three" || r === "p5") {
		console.warn("[Matrix] Looking Glass (Holoplay) requires the regl/WebGL rain path; ignoring experimental renderer for this session.");
		config.renderer = "webgl";
	}
}

/*
 * Application Version Management
 *
 * Load version from VERSION file and display it for debugging and cache management.
 * This helps users and developers understand which version is running and
 * troubleshoot PWA caching issues.
 */
let appVersion = "unknown";

/** Matches `const VER` in `service-worker.js` (read at runtime so CI-stamped deploys stay accurate). */
let serviceWorkerVerStamp = "local";

/**
 * Same scope key algorithm as `service-worker.js` (BASE_PATH → SCOPE_KEY).
 * Uses the registered script URL so subpaths (e.g. GitHub Pages project sites) match the SW.
 * @returns {string}
 */
function getPwaCacheScopeKey() {
	const swPath = new URL("service-worker.js", location.href).pathname;
	const basePath = swPath.replace(/service-worker\.js$/, "");
	return basePath.replace(/^\/|\/$/g, "").replace(/\//g, "-") || "root";
}

/**
 * Offline cache bucket name the service worker uses after a successful install
 * (`CACHE_NAME` in `service-worker.js`). If VERSION could not be read, the SW falls back to `v1`.
 * @param {string} versionTrimmed
 * @param {string} verStamp
 * @returns {string}
 */
function getExpectedPwaCacheName(versionTrimmed, verStamp) {
	const prefix = `matrix-sw-${getPwaCacheScopeKey()}-`;
	const versionSeg = versionTrimmed && versionTrimmed !== "unknown" ? versionTrimmed : "1";
	return `${prefix}v${versionSeg}-${verStamp}`;
}

/**
 * Load application version from VERSION file
 * @returns {Promise<string>} The version string (e.g., "1.0.0")
 */
async function loadVersion() {
	try {
		const response = await fetch("VERSION", { cache: "no-cache" });
		const version = await response.text();
		appVersion = version.trim();
		return appVersion;
	} catch (error) {
		console.warn("[Matrix] Failed to load VERSION file:", error);
		return "unknown";
	}
}

/**
 * Read `VER` from the deployed service worker script (same source CI rewrites on gh-pages).
 * @returns {Promise<void>}
 */
async function loadServiceWorkerVerStamp() {
	try {
		const url = new URL("service-worker.js", location.href).href;
		const response = await fetch(url, { cache: "no-cache" });
		const text = await response.text();
		const match = text.match(/const\s+VER\s*=\s*"([^"]*)"/);
		if (match) {
			serviceWorkerVerStamp = match[1];
		}
	} catch (error) {
		console.warn("[Matrix] Could not read service worker VER for cache name hint:", error);
	}
}

/**
 * Display version information to console
 * Includes Matrix-themed messaging and helpful cache information
 */
function displayVersionInfo() {
	const cacheName = getExpectedPwaCacheName(appVersion, serviceWorkerVerStamp);
	console.log("%c⎡ MATRIX DIGITAL RAIN ⎦", "color: #0F0; font-size: 16px; font-weight: bold; text-shadow: 0 0 10px #0F0");
	console.log(`%cVersion: ${appVersion}`, "color: #0F0; font-size: 12px");
	console.log(`%cPWA offline cache: ${cacheName}`, "color: #0F0; font-size: 12px");
	console.log(`%c"Wake up, Neo... The Matrix has you."`, "color: #0F0; font-style: italic; font-size: 10px");
	console.log("");
	console.log("%cPWA Cache Debug Commands:", "color: #0F0; font-size: 11px; font-weight: bold");
	console.log(`%c  caches.open("${cacheName}").then(c => c.keys()).then(k => console.log(k.map(r => r.url)))`, "color: #0A0; font-size: 10px");
	console.log(`%c  caches.keys().then(names => names.forEach(name => caches.delete(name)))`, "color: #0A0; font-size: 10px");
	console.log("");
}

/*
 * Dynamic CSS Styles for Matrix Warning Interface
 *
 * These styles are injected when the SwiftShader warning is displayed,
 * creating the iconic Matrix choice between blue pill and red pill.
 */
const matrixWarningStyles = `
	.notice {
		margin-top: 10em;
		animation: fadeInAnimation ease 3s;
		animation-iteration-count: 1;
		animation-fill-mode: forwards;
	}

	@keyframes fadeInAnimation {
		0% {
			opacity: 0;
		}
		100% {
			opacity: 1;
		}
	}

	.pill {
		display: inline-block;
		background: gray;
		border: 0.3em solid lightgray;
		font-size: 1rem;
		font-family: monospace;
		color: white;
		padding: 0.5em 1em;
		border-radius: 2em;
		min-width: 6rem;
		margin: 3em;
		text-decoration: none;
		cursor: pointer;
		text-transform: uppercase;
		font-weight: bold;
	}

	.blue {
		background: linear-gradient(skyblue, blue, black, black, darkblue);
		border-color: darkblue;
		color: lightblue;
	}

	.blue:hover {
		border-color: blue;
		color: white;
	}

	.red {
		background: linear-gradient(lightpink, crimson, black, black, darkred);
		border-color: darkred;
		color: lightpink;
	}

	.red:hover {
		border-color: crimson;
		color: white;
	}
`;

/*
 * Inject Matrix Warning Styles
 *
 * Creates and injects the CSS styles needed for the Matrix choice interface.
 * This approach keeps the styles with the code that uses them.
 */
function injectMatrixWarningStyles() {
	const styleElement = document.createElement("style");
	styleElement.textContent = matrixWarningStyles;
	document.head.appendChild(styleElement);
}

/*
 * Initialize the main rendering canvas
 * Creates a full-screen canvas element that will display the Matrix effect
 */
const canvas = document.createElement("canvas");
document.body.appendChild(canvas);

/*
 * Prevent scrolling on touch devices during Matrix experience
 * Touch movements could interfere with the immersive digital rain effect
 */
document.addEventListener("touchmove", (e) => e.preventDefault(), {
	passive: false,
});

/*
 * WebGPU Capability Detection
 *
 * WebGPU is the next-generation graphics API that provides better performance
 * and more modern features compared to WebGL. This function checks if the
 * browser supports the required WebGPU interfaces for our Matrix rendering.
 *
 * @returns {Promise<boolean>} True if WebGPU is fully supported
 */
// Initialize Spotify integration
let spotifyIntegration = null;
let spotifyUI = null;
let matrixConfig = null;
let modeManager = null;
let modeDisplay = null;
let currentMatrixRenderer = null;
let galleryManager = null;
let multiMonitorManager = null;
let dateTimeOverlay = null;

/**
 * Attach the Matrix date/time drop, once, if the config asks for it.
 * It stays up across mode switches: it reads the wall clock, not the renderer config.
 * @param {Object} config - Matrix config
 */
function startDateTimeOverlay(config) {
	if (dateTimeOverlay) return;
	dateTimeOverlay = DateTimeOverlay.create(config);
	// The menu's toggle tracks what is actually on screen, not the setting, so that "auto" reads as
	// on for a phone in fullscreen and off on a desktop instead of always claiming to be on.
	dateTimeOverlay.onVisibilityChange = (visible) => modeDisplay?.syncClockToggle(visible);
	// evaluateVisibility has already run inside create(); ask for the current state directly.
	modeDisplay?.syncClockToggle(dateTimeOverlay.lastVisible === true);
}

const supportsWebGPU = async () => {
	return window.GPUQueue != null && navigator.gpu != null && navigator.gpu.getPreferredCanvasFormat != null;
};

/*
 * SwiftShader Software Renderer Detection
 *
 * SwiftShader is Chrome's software fallback renderer used when hardware
 * acceleration is disabled. While it can run WebGL applications, performance
 * is significantly reduced. This detection helps us warn users about the
 * "blue pill" of disabled hardware acceleration versus the "red pill" of
 * optimal performance.
 *
 * @returns {boolean} True if running on SwiftShader software renderer
 */
const isRunningSwiftShader = () => {
	const gl = document.createElement("canvas").getContext("webgl");
	const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
	const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
	return renderer.toLowerCase().includes("swiftshader");
};

/*
 * Matrix Initialization Sequence
 *
 * Once the page loads, we begin the sequence to enter the Matrix. This involves:
 * 1. Parsing URL parameters for customization (like choosing red pill options)
 * 2. Determining the optimal rendering path (WebGPU vs WebGL)
 * 3. Checking for performance limitations (SwiftShader detection)
 * 4. Presenting the iconic choice between blue pill (accept limitations)
 *    and red pill (optimize for truth/performance)
 */
document.body.onload = async () => {
	/*
	 * Load and Display Version Information
	 * Shows version and cache debugging info in console for PWA management
	 */
	await Promise.all([loadVersion(), loadServiceWorkerVerStamp()]);
	displayVersionInfo();

	/*
	 * Configuration Parsing
	 * URL parameters allow users to customize their Matrix experience,
	 * from choosing different versions (classic, resurrections, etc.)
	 * to adjusting visual effects and performance settings
	 */
	const urlParams = new URLSearchParams(window.location.search);
	matrixConfig = makeConfig(Object.fromEntries(urlParams.entries()));
	enforceHoloplayRenderer(matrixConfig);

	/*
	 * Gallery Mode Detection
	 * If the effect is set to "gallery", initialize the gallery slideshow
	 * instead of the normal Matrix rendering
	 */
	if (matrixConfig.effect === "gallery") {
		await initializeGalleryMode();
		return;
	}

	/*
	 * Renderer Selection Logic
	 * Choose between WebGPU (cutting-edge) and WebGL (widely supported)
	 * WebGPU provides better performance and more advanced features,
	 * but WebGL ensures broader browser compatibility
	 */
	const rendererName = matrixConfig.renderer?.toLowerCase() ?? "webgl";
	const solution =
		rendererName === "three"
			? import("./three-rain/main.js")
			: rendererName === "p5"
				? import("./p5-rain/main.js")
				: import(`./${(await supportsWebGPU()) && rendererName === "webgpu" ? "webgpu" : "webgl"}/main.js`);

	/*
	 * The Matrix Choice: Blue Pill vs Red Pill
	 *
	 * If hardware acceleration is disabled (SwiftShader detected), we present
	 * the user with a Matrix-themed choice:
	 * - Blue Pill: Accept the performance limitations and continue
	 * - Red Pill: Learn how to enable hardware acceleration for optimal experience
	 *
	 * This mirrors the film's central metaphor about choosing between
	 * comfortable ignorance and enlightening truth.
	 */
	// Initialize Spotify integration if enabled
	initializeSpotifyIntegration(matrixConfig);

	// Initialize mode management and display
	initializeModeManagement(matrixConfig);

	// Initialize multi-monitor manager
	initializeMultiMonitorManager(matrixConfig);

	if (!matrixConfig.suppressWarnings && isRunningSwiftShader()) {
		// Inject the styles needed for the Matrix warning interface
		injectMatrixWarningStyles();

		const notice = document.createElement("notice");
		notice.innerHTML = `<div class="notice">
		<p>Wake up, Neo... you've got hardware acceleration disabled.</p>
		<p>This project will still run, incredibly, but at a noticeably low framerate.</p>
		<button class="blue pill">Plug me in</button>
		<a class="red pill" target="_blank" href="https://www.google.com/search?q=chrome+enable+hardware+acceleration">Free me</a>
		`;
		canvas.style.display = "none";
		document.body.appendChild(notice);

		/*
		 * Blue Pill Handler
		 * User chooses to continue with software rendering despite limitations.
		 * We suppress further warnings and proceed with the Matrix experience.
		 */
		document.querySelector(".blue.pill").addEventListener("click", async () => {
			matrixConfig.suppressWarnings = true;
			urlParams.set("suppressWarnings", true);
			history.replaceState({}, "", "?" + unescape(urlParams.toString()));
			currentMatrixRenderer = await solution;
			await startMatrix(currentMatrixRenderer, canvas, matrixConfig);
			canvas.style.display = "unset";
			document.body.removeChild(notice);
		});
	} else {
		/*
		 * Direct Matrix Entry
		 * Hardware acceleration is available or warnings are suppressed.
		 * Initialize the chosen rendering solution immediately.
		 */
		currentMatrixRenderer = await solution;
		await startMatrix(currentMatrixRenderer, canvas, matrixConfig);
	}
};

/**
 * Initialize mode management and display components
 */
function initializeModeManagement(config) {
	const favoriteVersions = loadFavoriteVersions(getAvailableModes());

	// Create mode manager
	modeManager = new ModeManager({ ...config, favoriteVersions });

	// Create mode display
	modeDisplay = new ModeDisplay({
		position: "top-right",
		autoHide: true,
		autoHideDelay: 5000,
		showControls: true,
		favoriteVersions,
	});

	// Connect mode display to mode manager
	modeDisplay.setModeManager(modeManager);

	// Set initial toggle states
	modeDisplay.setToggleStates(config.screensaverMode || false, config.modeSwitchInterval || 600000);

	// Set up event listeners
	setupModeManagementEvents(config);

	// Start screensaver mode if enabled in config
	if (config.screensaverMode) {
		modeManager.start();
	}

	// Update page title and favicon with initial mode
	updatePageTitle(config);
	updateFavicon(config);
}

/**
 * Set up mode management event listeners
 */
function setupModeManagementEvents(config) {
	// Mode display events
	modeDisplay.on("toggleScreensaver", (enabled) => {
		config.screensaverMode = enabled;
		if (enabled) {
			modeManager.start();
		} else {
			modeManager.stop();
		}
	});

	// The menu's date/time drop toggle. "on" forces the clock on anywhere, which is how it becomes
	// available on a desktop; "off" forces it off. Leaving it alone leaves the config on "auto",
	// which is on for a phone in fullscreen and off everywhere else.
	modeDisplay.on("toggleDateTimeOverlay", (value) => {
		const setting = value === "on" ? true : value === "off" ? false : "auto";
		config.dateTimeOverlay = setting;
		dateTimeOverlay?.setSetting(setting);

		const urlParams = new URLSearchParams(window.location.search);
		if (setting === "auto") urlParams.delete("dateTimeOverlay");
		else urlParams.set("dateTimeOverlay", value);
		history.replaceState({}, "", "?" + urlParams.toString());
	});

	modeDisplay.on("versionChange", (version) => {
		// Update URL and reload with new version
		const urlParams = new URLSearchParams(window.location.search);
		urlParams.set("version", version);
		window.location.search = urlParams.toString();
	});

	modeDisplay.on("effectChange", (effect) => {
		// Update URL and reload with new effect
		const urlParams = new URLSearchParams(window.location.search);
		urlParams.set("effect", effect);
		window.location.search = urlParams.toString();
	});

	modeDisplay.on("changeSwitchInterval", (interval) => {
		config.modeSwitchInterval = interval;
		if (modeManager) {
			modeManager.updateInterval(interval);
		}
	});

	// Multi-monitor fullscreen events
	modeDisplay.on("toggleFullscreenMultiple", (enabled) => {
		config.fullscreenMultiple = enabled;
		config.fullscreenUniform = false; // Ensure only one is active
		if (multiMonitorManager) {
			multiMonitorManager.setMode(enabled ? "multiple" : null);
		}
		// Update URL params
		const urlParams = new URLSearchParams(window.location.search);
		if (enabled) {
			urlParams.set("fullscreenMultiple", "true");
			urlParams.delete("fullscreenUniform");
		} else {
			urlParams.delete("fullscreenMultiple");
		}
		history.replaceState({}, "", "?" + urlParams.toString());
	});

	modeDisplay.on("toggleFullscreenUniform", (enabled) => {
		config.fullscreenUniform = enabled;
		config.fullscreenMultiple = false; // Ensure only one is active
		if (multiMonitorManager) {
			multiMonitorManager.setMode(enabled ? "uniform" : null);
		}
		// Update URL params
		const urlParams = new URLSearchParams(window.location.search);
		if (enabled) {
			urlParams.set("fullscreenUniform", "true");
			urlParams.delete("fullscreenMultiple");
		} else {
			urlParams.delete("fullscreenUniform");
		}
		history.replaceState({}, "", "?" + urlParams.toString());
	});

	// Mode manager events
	modeManager.on("modeChange", async (modeChangeData) => {
		try {
			// Update the URL parameters and reload the configuration
			const urlParams = new URLSearchParams(window.location.search);
			urlParams.set("version", modeChangeData.version);
			urlParams.set("effect", modeChangeData.effect);

			if (modeChangeData.isManual) {
				// For manual mode switches (via "Switch Mode Now" button), reload the page
				// to ensure the new configuration is fully applied
				window.location.search = urlParams.toString();
			} else {
				// For automatic mode switches (screensaver), update URL and try in-place update
				history.replaceState({}, "", "?" + urlParams.toString());

				// Update the configuration and restart the renderer
				const newConfig = makeConfig(Object.fromEntries(urlParams.entries()));
				await restartMatrixWithNewConfig(newConfig);

				// Update page title and favicon
				updatePageTitle(newConfig);
				updateFavicon(newConfig);
			}
		} catch (err) {
			console.error("[Matrix] Error during automatic mode change:", err);
		}
	});
}

/**
 * Update page title with current version and effect
 */
function updatePageTitle(config) {
	const version = config.version || "classic";
	const effect = config.effect || "palette";

	const versionName = formatModeName(version);
	const effectName = formatModeName(effect);

	document.title = `Matrix - ${versionName} / ${effectName}`;
}

/**
 * Initialize multi-monitor manager
 */
function initializeMultiMonitorManager(config) {
	// Don't initialize multi-monitor on child windows
	if (config.multiMonitorChild) {
		console.log("This is a multi-monitor child window, skipping multi-monitor manager initialization");
		// Set up child window fullscreen handling
		MultiMonitorManager.handleChildFullscreenRequest(canvas);
		return;
	}

	// Create multi-monitor manager
	multiMonitorManager = new MultiMonitorManager();

	// Set the multi-monitor manager in fullscreen module
	setMultiMonitorManager(multiMonitorManager);
	setMatrixConfig(config);

	// Set initial mode based on config
	if (config.fullscreenMultiple) {
		multiMonitorManager.setMode("multiple");
		// Ensure uniform is disabled
		config.fullscreenUniform = false;
	} else if (config.fullscreenUniform) {
		multiMonitorManager.setMode("uniform");
		// Ensure multiple is disabled
		config.fullscreenMultiple = false;
	}

	// Update mode display toggles
	if (modeDisplay) {
		modeDisplay.setFullscreenToggles(config.fullscreenMultiple || false, config.fullscreenUniform || false);
	}

	// Set up event listeners
	multiMonitorManager.on("permissionGranted", ({ screens }) => {
		console.log(`Multi-monitor permission granted. ${screens} displays available.`);
	});

	multiMonitorManager.on("permissionDenied", ({ error }) => {
		console.warn("Multi-monitor permission denied:", error);
		alert("Multi-monitor fullscreen requires permission to access display information. Please allow the permission and try again.");
	});

	multiMonitorManager.on("error", ({ code, message }) => {
		console.error(`Multi-monitor error [${code}]:`, message);
		if (code === "NOT_SUPPORTED") {
			alert("Multi-monitor fullscreen is not supported in this browser. Please use a browser that supports the Window Management API.");
		} else if (code === "INSUFFICIENT_SCREENS") {
			alert("Multi-monitor fullscreen requires at least 2 displays. Only one display was detected.");
		}
	});

	multiMonitorManager.on("windowsOpened", ({ count }) => {
		console.log(`Opened ${count} windows for multi-monitor fullscreen`);
	});

	multiMonitorManager.on("allWindowsClosed", () => {
		console.log("All multi-monitor windows have been closed");
	});
}

/*
 * Restarts are serialized: the gallery can advance (or the user can pick an item) while a
 * previous switch is still building its pipeline, and two overlapping teardown/init pairs
 * would leave a half-torn-down renderer attached to the canvas.
 */
let restartChain = Promise.resolve();

/**
 * Restart the Matrix renderer with new configuration
 */
function restartMatrixWithNewConfig(newConfig) {
	restartChain = restartChain
		.then(async () => {
			if (!currentMatrixRenderer) return;

			// Update the global config
			Object.assign(matrixConfig, newConfig);

			/*
			 * Config lives inside each renderer's pipeline (passes read it when they are built),
			 * so a config change only takes effect if the renderer rebuilds. Each entry point in
			 * js/webgl, js/webgpu, js/three-rain and js/p5-rain exports `updateConfig` for this.
			 */
			if (typeof currentMatrixRenderer.updateConfig === "function") {
				await currentMatrixRenderer.updateConfig(newConfig);
			} else {
				console.error("[Matrix] Renderer cannot restart with a new config — nothing on screen will change");
			}

			console.log(`Matrix restarted with: ${newConfig.version || "default"} + ${newConfig.effect || "default"}`);
		})
		.catch((error) => {
			console.error("[Matrix] Failed to switch renderer config:", error);
		});

	return restartChain;
}

/**
 * Initialize Spotify integration components
 */
function initializeSpotifyIntegration(config) {
	// Create Spotify integration instance
	spotifyIntegration = new SpotifyIntegration();

	// Create UI controls - hidden by default
	spotifyUI = new SpotifyUI({
		clientId: config.spotifyClientId,
		visible: false, // Always hide Spotify controls
	});
	spotifyUI.setSpotifyIntegration(spotifyIntegration);

	// Set up event listeners
	setupSpotifyEventListeners(config);

	// Initialize Spotify with client ID if available
	if (config.spotifyClientId) {
		spotifyIntegration.init(config.spotifyClientId);
	}
}
/**
 * Set up Spotify event listeners
 */
function setupSpotifyEventListeners() {
	// Track changes
	spotifyIntegration.on("trackChange", (data) => {
		if (data) {
			spotifyUI.updateCurrentTrack(data.track);
		}
	});

	// Authentication changes
	spotifyIntegration.on("authChange", (isAuthenticated) => {
		console.log("Spotify authentication changed:", isAuthenticated);
	});

	// Errors
	spotifyIntegration.on("error", (error) => {
		console.error("Spotify error:", error);
	});

	// UI events
	spotifyUI.on("clientIdChange", (clientId) => {
		if (spotifyIntegration) {
			spotifyIntegration.init(clientId);
		}
	});
}

/**
 * Start the Matrix renderer
 */
async function startMatrix(matrixRenderer, canvas, config) {
	// Start the Matrix renderer
	// Note: setupFullscreenToggle is called within the renderer implementations
	// (webgl/main.js and webgpu/main.js) to avoid duplicate event listeners
	await matrixRenderer.default(canvas, config);

	// The date/time drop rides above whichever renderer started. A stored preference from the menu
	// makes the toggle survive a reload, but the URL wins over it: an explicit ?dateTimeOverlay=
	// is a stronger signal than a remembered choice, and it is what makes the behaviour scriptable.
	if (!new URLSearchParams(window.location.search).has("dateTimeOverlay")) {
		const savedClock = loadClockSetting();
		if (savedClock) config.dateTimeOverlay = savedClock === "on" ? true : false;
	}
	startDateTimeOverlay(config);
}

/**
 * Initialize Gallery Mode
 * Creates a slideshow of different Matrix shader configurations
 * Following the new architecture with fortune screens and smart screenshot generation
 */
async function initializeGalleryMode() {
	// Create gallery manager with configuration
	galleryManager = new GalleryManager(matrixConfig);

	// Set up event listeners
	galleryManager.on("itemChange", async ({ item, index }) => {
		// Update URL without reloading
		const url = buildGalleryURL(item);
		const params = new URLSearchParams(url.substring(1)); // Remove leading ?
		// Note: We don't set effect=gallery here because gallery state is managed by galleryManager
		// Setting it would override the actual effect (rainbow, palette, etc.) from the gallery item
		history.replaceState({}, "", "?" + params.toString());

		// Update configuration and restart renderer
		const newConfig = makeConfig(Object.fromEntries(params.entries()));
		enforceHoloplayRenderer(newConfig);

		// Initialize renderer if not yet started
		if (!currentMatrixRenderer) {
			const rendererName = newConfig.renderer?.toLowerCase() ?? "webgl";
			const solution =
				rendererName === "three"
					? await import("./three-rain/main.js")
					: rendererName === "p5"
						? await import("./p5-rain/main.js")
						: await import(`./${(await supportsWebGPU()) && rendererName === "webgpu" ? "webgpu" : "webgl"}/main.js`);
			currentMatrixRenderer = solution;
			await startMatrix(currentMatrixRenderer, canvas, newConfig);
		} else {
			await restartMatrixWithNewConfig(newConfig);
		}
	});

	galleryManager.on("screenshotCapture", ({ item, duration }) => {
		console.log(`Capturing screenshot for ${item.title} (${duration}ms)`);
	});

	galleryManager.on("playlistComplete", () => {
		console.log("Playlist complete - generating new playlist");
	});

	// Start the gallery
	galleryManager.start();
}
