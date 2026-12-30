/**
 * Matrix Mode Display UI
 *
 * Shows the current Matrix version and effect being displayed,
 * along with controls for the screensaver mode functionality.
 */

import { getAvailableModes, getAvailableEffects } from "./config.js";
import { loadClockSetting, loadFavoriteVersions, saveClockSetting, toggleFavoriteVersion } from "./mode-favorites.js";
import { formatModeName } from "./utils.js";

export default class ModeDisplay {
	constructor(config = {}) {
		this.config = {
			position: "top-right",
			autoHide: true,
			autoHideDelay: 5000,
			showControls: true,
			...config,
		};

		/** @type {string[]} */
		this.favoriteVersions = [...(this.config.favoriteVersions ?? loadFavoriteVersions(getAvailableModes()))];

		this.element = null;
		this.isVisible = false;
		this.isMouseOverPanel = false;
		this.hideTimer = null;
		this.mouseMoveHandler = null;
		/** @type {{ passive: boolean }} */
		this.touchRevealOptions = { passive: true };
		this.modeManager = null;
		this.callbacks = {
			toggleScreensaver: [],
			toggleDateTimeOverlay: [],
			changeSwitchInterval: [],
			versionChange: [],
			effectChange: [],
			toggleFullscreenMultiple: [],
			toggleFullscreenUniform: [],
		};

		this.init();
	}

	/**
	 * Initialize the mode display
	 */
	init() {
		this.createElement();
		this.setupEventListeners();

		if (this.config.autoHide) {
			// Show briefly on load so users know the panel exists, then auto-hide
			this.show();
			this.scheduleAutoHide();
		}
	}

	/**
	 * Set the mode manager instance
	 */
	setModeManager(modeManager) {
		this.modeManager = modeManager;
		this.modeManager.updateConfig({ favoriteVersions: [...this.favoriteVersions] });
		this.updateModeInfo();

		// Listen for mode changes
		modeManager.on("modeChange", () => {
			this.updateModeInfo();
			this.show(); // Show briefly when mode changes
			if (this.config.autoHide) {
				this.scheduleAutoHide();
			}
		});
	}

	/**
	 * Create the UI element
	 */
	createElement() {
		this.injectModeDisplayStyles();
		this.element = document.createElement("div");
		this.element.className = "mode-display";
		this.element.style.cssText = this.getBaseStyles();

		const availableEffects = getAvailableEffects();

		const versionOptions = this.buildVersionSelectInnerHtml();
		const effectOptions = availableEffects.map((e) => `<option value="${e}">${formatModeName(e)}</option>`).join("");

		this.element.innerHTML = `
			<div class="mode-header" style="cursor: pointer; padding: 8px; border-bottom: 1px solid rgba(0, 255, 0, 0.2); margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
				<span class="mode-title">Matrix Mode</span>
				<span class="toggle-icon">◐</span>
			</div>
			<div class="mode-content" style="display: none;">
				<div class="current-mode" style="margin-bottom: 10px; padding: 5px 0;">
					<div class="mode-version" style="font-weight: bold; margin-bottom: 5px;">
						<div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 2px;">
							<label style="display: block; font-size: 10px; margin: 0; flex: 1;">Version:</label>
							<button type="button" class="version-favorite-btn" title="Add to favorites" aria-label="Toggle favorite for selected version" aria-pressed="false">☆</button>
						</div>
						<select class="version-select matrix-select" style="width: 100%; font-size: 10px; padding: 3px;">
							${versionOptions}
						</select>
					</div>
					<div class="mode-effect" style="margin-bottom: 5px;">
						<label style="display: block; font-size: 10px; margin-bottom: 2px;">Effect:</label>
						<select class="effect-select matrix-select" style="width: 100%; font-size: 10px; padding: 3px;">
							${effectOptions}
						</select>
					</div>
				</div>
				
				<div class="mode-controls" style="border-top: 1px solid rgba(0, 255, 0, 0.2); padding-top: 8px;">
					<label style="display: block; margin-bottom: 5px; font-size: 10px;">
						<input type="checkbox" class="screensaver-toggle" style="margin-right: 5px;" />
						Auto Mode Switching
					</label>
					<label style="display: block; margin-bottom: 5px; font-size: 10px;">
						<input type="checkbox" class="clock-toggle" style="margin-right: 5px;" />
						Date/Time Drop
					</label>
					<div style="margin: -3px 0 6px 20px; font-size: 8px; opacity: 0.6; line-height: 1.3;">
						On by default on a phone in fullscreen. Turn this on to keep it everywhere.
					</div>
					<div class="auto-switch-interval" style="margin-left: 20px; margin-bottom: 5px; font-size: 10px;">
						<label style="display: block;">
							Interval:
							<select class="interval-select matrix-select" style="margin-left: 5px; font-size: 9px; padding: 2px;">
								<option value="600000">10 min</option>
								<option value="1200000">20 min</option>
								<option value="1800000">30 min</option>
								<option value="2400000">40 min</option>
								<option value="3000000">50 min</option>
								<option value="3600000">60 min</option>
							</select>
						</label>
					</div>
					<button class="switch-mode-btn" style="width: 100%; padding: 4px; background: rgba(0, 255, 0, 0.2); border: 1px solid rgba(0, 255, 0, 0.3); color: #00ff00; font-family: monospace; font-size: 9px; border-radius: 3px; cursor: pointer; margin-top: 5px;">
						Switch Mode Now
					</button>
					
					<div style="border-top: 1px solid rgba(0, 255, 0, 0.2); margin-top: 8px; padding-top: 8px;">
						<div style="margin-bottom: 3px; font-size: 9px; opacity: 0.8;">Multi-Monitor Fullscreen:</div>
						<label style="display: block; margin-bottom: 5px; font-size: 10px;">
							<input type="checkbox" class="fullscreen-multiple-toggle" style="margin-right: 5px;" />
							Independent Instances
						</label>
						<label style="display: block; margin-bottom: 5px; font-size: 10px;">
							<input type="checkbox" class="fullscreen-uniform-toggle" style="margin-right: 5px;" />
							Uniform Config
						</label>
						<div style="font-size: 8px; opacity: 0.6; margin-top: 3px; font-style: italic;">
							Double-click to activate
						</div>
					</div>
				</div>
				
				<div class="mode-info" style="margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(0, 255, 0, 0.1); font-size: 8px; opacity: 0.6;">
					<div class="next-switch-time"></div>
				</div>
			</div>
		`;

		document.body.appendChild(this.element);
		this.updateFavoriteButton();
	}

	/**
	 * Dark dropdown styling so native option lists are readable (esp. Windows/Chrome).
	 */
	injectModeDisplayStyles() {
		if (document.getElementById("mode-display-styles")) return;
		const style = document.createElement("style");
		style.id = "mode-display-styles";
		style.textContent = `
			.mode-display select.matrix-select {
				color-scheme: dark;
				background-color: #0a140a;
				color: #b6f7b6;
				border: 1px solid rgba(0, 255, 0, 0.45);
				font-family: monospace;
				border-radius: 3px;
			}
			.mode-display select.matrix-select option {
				background-color: #050805;
				color: #d4ffd4;
			}
			.mode-display select.matrix-select option:checked,
			.mode-display select.matrix-select option:hover {
				background-color: #145a20;
				color: #ffffff;
			}
			.mode-display .version-favorite-btn {
				flex-shrink: 0;
				min-width: 28px;
				padding: 2px 6px;
				font-size: 14px;
				line-height: 1;
				cursor: pointer;
				background: rgba(0, 255, 0, 0.12);
				border: 1px solid rgba(0, 255, 0, 0.35);
				border-radius: 3px;
				color: #9ff59f;
			}
			.mode-display .version-favorite-btn:hover {
				background: rgba(0, 255, 0, 0.22);
			}
		`;
		document.head.appendChild(style);
	}

	/**
	 * Build version <select> HTML: favorites group first, then remaining modes.
	 */
	buildVersionSelectInnerHtml() {
		const availableVersions = getAvailableModes();
		const favSet = new Set(this.favoriteVersions);
		const favList = this.favoriteVersions.filter((f) => availableVersions.includes(f));
		const rest = availableVersions.filter((v) => !favSet.has(v));
		let html = "";
		if (favList.length > 0) {
			html += `<optgroup label="★ Favorites">`;
			for (const v of favList) {
				html += `<option value="${v}">${formatModeName(v)}</option>`;
			}
			html += `</optgroup>`;
		}
		html += `<optgroup label="All modes">`;
		for (const v of rest) {
			html += `<option value="${v}">${formatModeName(v)}</option>`;
		}
		html += `</optgroup>`;
		return html;
	}

	rebuildVersionSelect() {
		const versionSelect = this.element.querySelector(".version-select");
		if (!versionSelect) return;
		const current = versionSelect.value;
		versionSelect.innerHTML = this.buildVersionSelectInnerHtml();
		versionSelect.value = current;
		if (versionSelect.value !== current && versionSelect.options.length) {
			versionSelect.selectedIndex = 0;
		}
	}

	/**
	 * Keep the date/time drop toggle honest: ticked exactly when the clock is on screen.
	 * @param {boolean} visible
	 */
	syncClockToggle(visible) {
		const toggle = this.element?.querySelector(".clock-toggle");
		if (!toggle) return;
		if (toggle.checked !== visible) toggle.checked = visible;
	}

	updateFavoriteButton() {
		const btn = this.element?.querySelector(".version-favorite-btn");
		const versionSelect = this.element?.querySelector(".version-select");
		if (!btn || !versionSelect) return;
		const v = versionSelect.value;
		const isFav = this.favoriteVersions.includes(v);
		btn.textContent = isFav ? "★" : "☆";
		btn.setAttribute("aria-pressed", isFav ? "true" : "false");
		btn.title = isFav ? "Remove from favorites" : "Add to favorites";
	}

	/**
	 * Get base CSS styles for the element
	 */
	getBaseStyles() {
		const position = this.getPosition();
		return `
			position: fixed;
			${position.top ? `top: ${position.top}px;` : ""}
			${position.bottom ? `bottom: ${position.bottom}px;` : ""}
			${position.left ? `left: ${position.left}px;` : ""}
			${position.right ? `right: ${position.right}px;` : ""}
			background: rgba(0, 0, 0, 0.9);
			border: 1px solid rgba(0, 255, 0, 0.3);
			border-radius: 8px;
			padding: 5px;
			font-family: monospace;
			color: #00ff00;
			font-size: 11px;
			z-index: 1000;
			min-width: 180px;
			max-width: 250px;
			backdrop-filter: blur(5px);
			transition: all 0.3s ease;
			transform: ${this.getHiddenTransform()};
			opacity: 0.9;
		`;
	}

	/**
	 * Get position coordinates based on config
	 */
	getPosition() {
		const margin = 20;
		switch (this.config.position) {
			case "top-left":
				return { top: margin, left: margin };
			case "top-right":
				return { top: margin, right: margin };
			case "bottom-left":
				return { bottom: margin, left: margin };
			case "bottom-right":
				return { bottom: margin, right: margin };
			default:
				return { top: margin, right: margin };
		}
	}

	/**
	 * Get transform for hidden state
	 * Uses 120% to ensure the panel is fully off-screen regardless of panel width
	 */
	getHiddenTransform() {
		switch (this.config.position) {
			case "top-left":
			case "bottom-left":
				return "translateX(-120%)";
			case "top-right":
			case "bottom-right":
			default:
				return "translateX(120%)";
		}
	}

	/**
	 * Setup event listeners
	 */
	setupEventListeners() {
		// Toggle panel expansion
		const header = this.element.querySelector(".mode-header");
		header.addEventListener("click", () => {
			this.toggleExpanded();
		});

		// Version dropdown change
		const versionSelect = this.element.querySelector(".version-select");
		versionSelect.addEventListener("change", (e) => {
			this.updateFavoriteButton();
			this.emit("versionChange", e.target.value);
		});

		const favoriteBtn = this.element.querySelector(".version-favorite-btn");
		favoriteBtn.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const v = versionSelect.value;
			this.favoriteVersions = toggleFavoriteVersion(v, getAvailableModes());
			if (this.modeManager) {
				this.modeManager.updateConfig({ favoriteVersions: [...this.favoriteVersions] });
			}
			this.rebuildVersionSelect();
			this.updateFavoriteButton();
		});

		// Effect dropdown change
		const effectSelect = this.element.querySelector(".effect-select");
		effectSelect.addEventListener("change", (e) => {
			this.emit("effectChange", e.target.value);
		});

		// Screensaver toggle
		const clockToggle = this.element.querySelector(".clock-toggle");
		if (clockToggle) {
			// The box reflects whether the clock is showing *right now*, not what the setting happens
			// to be. With the default "auto" that means ticked on a phone in fullscreen and unticked on
			// a desktop, so it never claims the clock is on when it is not. main.js keeps it in sync via
			// syncClockToggle() whenever the overlay attaches or detaches.
			clockToggle.checked = false;
			clockToggle.addEventListener("change", (e) => {
				const value = e.target.checked ? "on" : "off";
				saveClockSetting(value);
				this.emit("toggleDateTimeOverlay", value);
			});
			this.clockSetting = loadClockSetting() ?? "auto";
		}

		const screensaverToggle = this.element.querySelector(".screensaver-toggle");
		screensaverToggle.addEventListener("change", (e) => {
			this.emit("toggleScreensaver", e.target.checked);
			if (this.modeManager) {
				if (e.target.checked) {
					this.modeManager.start();
				} else {
					this.modeManager.stop();
				}
			}
			this.updateNextSwitchTime();
		});

		// Interval selection
		const intervalSelect = this.element.querySelector(".interval-select");
		intervalSelect.addEventListener("change", (e) => {
			const newInterval = parseInt(e.target.value);
			this.emit("changeSwitchInterval", newInterval);
			this.updateNextSwitchTime();
		});

		// Switch mode button
		const switchBtn = this.element.querySelector(".switch-mode-btn");
		switchBtn.addEventListener("click", () => {
			if (this.modeManager) {
				this.modeManager.switchToRandomMode(true); // Pass true to indicate manual switch
			}
		});

		// Multi-monitor fullscreen toggles
		const fullscreenMultipleToggle = this.element.querySelector(".fullscreen-multiple-toggle");
		const fullscreenUniformToggle = this.element.querySelector(".fullscreen-uniform-toggle");

		fullscreenMultipleToggle.addEventListener("change", (e) => {
			if (e.target.checked) {
				// Uncheck uniform mode (only one can be active)
				fullscreenUniformToggle.checked = false;
			}
			this.emit("toggleFullscreenMultiple", e.target.checked);
		});

		fullscreenUniformToggle.addEventListener("change", (e) => {
			if (e.target.checked) {
				// Uncheck multiple mode (only one can be active)
				fullscreenMultipleToggle.checked = false;
			}
			this.emit("toggleFullscreenUniform", e.target.checked);
		});

		// Auto-hide on mouse leave
		this.element.addEventListener("mouseleave", () => {
			this.isMouseOverPanel = false;
			if (this.config.autoHide && this.isVisible) {
				this.scheduleAutoHide();
			}
		});

		// Cancel auto-hide on mouse enter
		this.element.addEventListener("mouseenter", () => {
			this.isMouseOverPanel = true;
			this.cancelAutoHide();
		});

		// Show panel on any mouse movement (re-triggers auto-hide timer when not hovering panel)
		// Throttled to ~100ms to avoid excessive calls during continuous mouse movement
		let mouseMoveThrottle = null;
		this.mouseMoveHandler = () => {
			if (mouseMoveThrottle) return;
			mouseMoveThrottle = setTimeout(() => {
				mouseMoveThrottle = null;
				if (!this.isVisible) {
					this.show();
				}
				if (this.config.autoHide && !this.isMouseOverPanel) {
					this.scheduleAutoHide();
				}
			}, 100);
		};
		document.addEventListener("pointermove", this.mouseMoveHandler);
		document.addEventListener("touchstart", this.mouseMoveHandler, this.touchRevealOptions);

		// Button hover effects
		this.element.addEventListener("mouseover", (e) => {
			if (e.target.tagName === "BUTTON") {
				e.target.style.opacity = "0.8";
			}
		});

		this.element.addEventListener("mouseout", (e) => {
			if (e.target.tagName === "BUTTON") {
				e.target.style.opacity = "1";
			}
		});
	}

	/**
	 * Toggle expanded state
	 */
	toggleExpanded() {
		const content = this.element.querySelector(".mode-content");
		const icon = this.element.querySelector(".toggle-icon");

		if (content.style.display === "none") {
			this.show();
			content.style.display = "block";
			icon.textContent = "◑";
			this.cancelAutoHide(); // Don't auto-hide when expanded
		} else {
			content.style.display = "none";
			icon.textContent = "◐";
			if (this.config.autoHide) {
				this.scheduleAutoHide();
			}
		}
	}

	/**
	 * Show the mode display
	 */
	show() {
		this.isVisible = true;
		this.element.style.transform = "translateX(0)";
		this.element.style.opacity = "0.9";
	}

	/**
	 * Hide the mode display
	 */
	hide() {
		this.isVisible = false;
		this.element.style.transform = this.getHiddenTransform();
		this.element.style.opacity = "0.7";

		// Collapse content when hiding
		const content = this.element.querySelector(".mode-content");
		const icon = this.element.querySelector(".toggle-icon");
		content.style.display = "none";
		icon.textContent = "◐";
	}

	/**
	 * Schedule auto-hide
	 */
	scheduleAutoHide() {
		this.cancelAutoHide();
		if (this.config.autoHide) {
			this.hideTimer = setTimeout(() => {
				this.hide();
			}, this.config.autoHideDelay);
		}
	}

	/**
	 * Cancel auto-hide
	 */
	cancelAutoHide() {
		if (this.hideTimer) {
			clearTimeout(this.hideTimer);
			this.hideTimer = null;
		}
	}

	/**
	 * Update mode information display
	 */
	updateModeInfo() {
		if (!this.modeManager) return;

		const modeInfo = this.modeManager.getModeInfo();
		const versionSelect = this.element.querySelector(".version-select");
		const effectSelect = this.element.querySelector(".effect-select");

		if (versionSelect) {
			versionSelect.value = modeInfo.version;
		}
		if (effectSelect) {
			effectSelect.value = modeInfo.effect;
		}

		this.updateFavoriteButton();
		this.updateNextSwitchTime();
	}

	/**
	 * Update next switch time display
	 */
	updateNextSwitchTime() {
		const nextSwitchElement = this.element.querySelector(".next-switch-time");
		const screensaverToggle = this.element.querySelector(".screensaver-toggle");
		const intervalSelect = this.element.querySelector(".interval-select");

		if (!nextSwitchElement) return;

		if (screensaverToggle.checked && this.modeManager && this.modeManager.isActive) {
			const interval = intervalSelect ? parseInt(intervalSelect.value) : this.modeManager.config.modeSwitchInterval || 600000;
			const minutes = Math.floor(interval / 60000);
			nextSwitchElement.textContent = `Next switch: ${minutes}min`;
		} else {
			nextSwitchElement.textContent = "";
		}
	}

	/**
	 * Set toggle states
	 */
	setToggleStates(screensaverEnabled, switchInterval = 600000) {
		const screensaverToggle = this.element.querySelector(".screensaver-toggle");
		const intervalSelect = this.element.querySelector(".interval-select");

		if (screensaverToggle) {
			screensaverToggle.checked = screensaverEnabled;
		}
		if (intervalSelect) {
			intervalSelect.value = switchInterval.toString();
		}

		this.updateNextSwitchTime();
	}

	/**
	 * Set multi-monitor fullscreen toggle states
	 */
	setFullscreenToggles(multipleEnabled, uniformEnabled) {
		const fullscreenMultipleToggle = this.element.querySelector(".fullscreen-multiple-toggle");
		const fullscreenUniformToggle = this.element.querySelector(".fullscreen-uniform-toggle");

		if (fullscreenMultipleToggle) {
			fullscreenMultipleToggle.checked = multipleEnabled;
		}
		if (fullscreenUniformToggle) {
			fullscreenUniformToggle.checked = uniformEnabled;
		}
	}

	/**
	 * Add event listener
	 */
	on(event, callback) {
		if (this.callbacks[event]) {
			this.callbacks[event].push(callback);
		}
	}

	/**
	 * Emit event to listeners
	 */
	emit(event, data) {
		if (this.callbacks[event]) {
			this.callbacks[event].forEach((callback) => {
				try {
					callback(data);
				} catch (error) {
					console.error("Error in mode display event callback:", error);
				}
			});
		}
	}

	/**
	 * Cleanup
	 */
	destroy() {
		this.cancelAutoHide();
		if (this.mouseMoveHandler) {
			document.removeEventListener("pointermove", this.mouseMoveHandler);
			document.removeEventListener("touchstart", this.mouseMoveHandler, this.touchRevealOptions);
			this.mouseMoveHandler = null;
		}
		if (this.element && this.element.parentNode) {
			this.element.parentNode.removeChild(this.element);
		}
		this.callbacks = {};
	}
}
