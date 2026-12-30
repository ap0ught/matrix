import { makeFullScreenQuad, makePipeline } from "./utils.js?v=5";

import makeRain from "./rainPass.js?v=5";
import makeBloomPass from "./bloomPass.js?v=5";
import makePalettePass from "./palettePass.js?v=5";
import makeStripePass from "./stripePass.js?v=5";
import makeImagePass from "./imagePass.js?v=5";
import makeQuiltPass from "./quiltPass.js?v=5";
import makeMirrorPass from "./mirrorPass.js?v=5";
import { setupCamera, cameraCanvas, cameraAspectRatio } from "../camera.js";
import getLKG from "./lkgHelper.js?v=5";
import { setupFullscreenToggle } from "../fullscreen.js";
import { createEffectsMapping, getEffectPass } from "../effects.js";

const dimensions = { width: 1, height: 1 };

/**
 * Surface the first shader compile / program link failure (otherwise the browser only shows
 * INVALID_OPERATION: useProgram: program not valid and then suppresses further errors).
 */
function installWebGLShaderDebugHooks() {
	if (typeof WebGLRenderingContext === "undefined") {
		return;
	}
	const proto = WebGLRenderingContext.prototype;
	if (proto.__matrixShaderDebugHooked) {
		return;
	}
	proto.__matrixShaderDebugHooked = true;
	const compileShader = proto.compileShader;
	proto.compileShader = function (shader) {
		compileShader.call(this, shader);
		if (!this.getShaderParameter(shader, this.COMPILE_STATUS)) {
			console.error("[Matrix][WebGL] shader compile failed:\n", this.getShaderInfoLog(shader));
		}
	};
	const linkProgram = proto.linkProgram;
	proto.linkProgram = function (program) {
		linkProgram.call(this, program);
		if (!this.getProgramParameter(program, this.LINK_STATUS)) {
			console.error("[Matrix][WebGL] program link failed:\n", this.getProgramInfoLog(program));
		}
	};
}

const loadJS = (src) =>
	new Promise((resolve, reject) => {
		const tag = document.createElement("script");
		tag.onload = resolve;
		tag.onerror = reject;
		tag.src = src;
		document.body.appendChild(tag);
	});

export default async (canvas, config) => {
	await Promise.all([loadJS("lib/regl.min.js"), loadJS("lib/gl-matrix.js")]);
	installWebGLShaderDebugHooks();

	const resize = () => {
		const devicePixelRatio = window.devicePixelRatio ?? 1;
		canvas.width = Math.ceil(canvas.clientWidth * devicePixelRatio * config.resolution);
		canvas.height = Math.ceil(canvas.clientHeight * devicePixelRatio * config.resolution);
	};
	window.onresize = resize;

	// Setup fullscreen toggle with proper cleanup
	const cleanupFullscreen = setupFullscreenToggle(canvas);

	// Recalculate canvas size when entering/exiting fullscreen.
	// Chrome does not always fire window resize with updated clientWidth/clientHeight
	// when entering/exiting fullscreen, so the render canvas keeps its pre-fullscreen
	// bitmap size and looks badly scaled in fullscreen only.
	const recalcOnFullscreenChange = () => {
		resize();
	};
	document.addEventListener("fullscreenchange", recalcOnFullscreenChange);
	document.addEventListener("webkitfullscreenchange", recalcOnFullscreenChange);
	document.addEventListener("mozfullscreenchange", recalcOnFullscreenChange);
	document.addEventListener("MSFullscreenChange", recalcOnFullscreenChange);

	resize();

	if (config.useCamera) {
		await setupCamera();
	}

	const extensions = [
		"OES_texture_half_float",
		"OES_texture_half_float_linear",
		"OES_standard_derivatives",
		// Required to render into half-float FBOs (compute passes + rain); without it, framebuffer attachments can be incomplete.
		"EXT_color_buffer_half_float",
	];
	// rainPass.frag.glsl uses fwidth() for MSDF anti-aliasing (OES_standard_derivatives).
	// Some older stacks only expose float renderbuffers under a different name — regl may still enable it.
	const optionalExtensions = ["WEBGL_color_buffer_float"];

	switch (config.testFix) {
		case "fwidth_10_1_2022_A":
			extensions.push("OES_standard_derivatives");
			break;
		case "fwidth_10_1_2022_B":
			optionalExtensions.forEach((ext) => extensions.push(ext));
			extensions.length = 0;
			break;
	}

	const regl = createREGL({
		canvas,
		pixelRatio: 1,
		extensions,
		optionalExtensions,
	});

	const cameraTex = regl.texture(cameraCanvas);
	const lkg = await getLKG(config.useHoloplay, true);

	// Create dynamic effects mapping
	const passModules = {
		makePalettePass,
		makeStripePass,
		makeImagePass,
		makeMirrorPass,
	};
	const effects = createEffectsMapping("webgl", passModules);
	const effectPass = getEffectPass(config.effect, effects, "palette");
	const context = { regl, canvas, config, lkg, cameraTex, cameraAspectRatio };
	const pipeline = makePipeline(context, [makeRain, makeBloomPass, effectPass, makeQuiltPass]);
	const screenUniforms = { tex: pipeline[pipeline.length - 1].outputs.primary };
	// Blit the final texture to the canvas. A nested `regl({ uniforms })` inside another draw can
	// inherit the last pass's framebuffer binding, so the screen never gets the composed image.
	const blitToCanvas = makeFullScreenQuad(regl, screenUniforms);
	await Promise.all(pipeline.map((step) => step.ready));

	const targetFrameTimeMilliseconds = 1000 / config.fps;
	let last = NaN;

	// #region agent log
	let __dbgFrames = 0;
	const __dbgLog = (hypothesisId, location, message, data) => {
		fetch("http://127.0.0.1:7344/ingest/fdc180bd-7188-47c2-b179-901506ca6dfc", {
			method: "POST",
			headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "943160" },
			body: JSON.stringify({
				sessionId: "943160",
				runId: "pre-fix",
				hypothesisId,
				location,
				message,
				data,
				timestamp: Date.now(),
			}),
		}).catch(() => {});
	};
	__dbgLog("H0", "webgl/main.js:init", "pipeline start", {
		effect: config.effect,
		bloomSize: config.bloomSize,
		bloomStrength: config.bloomStrength,
		resolution: config.resolution,
		cursorColor: config.cursorColor,
		backgroundColor: config.backgroundColor,
		canvas: { w: canvas.width, h: canvas.height, cw: canvas.clientWidth, ch: canvas.clientHeight },
		dpr: window.devicePixelRatio,
		htmlBg: getComputedStyle(document.documentElement).backgroundColor,
		bodyBg: getComputedStyle(document.body).backgroundColor,
		triangleVerts: [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1],
		runIdTag: "post-fix-v5",
	});
	// #endregion

	const tick = regl.frame(({ viewportWidth, viewportHeight }) => {
		if (config.once) {
			tick.cancel();
		}

		const now = regl.now() * 1000;

		if (isNaN(last)) {
			last = now;
		}

		const shouldRender = config.fps >= 60 || now - last >= targetFrameTimeMilliseconds || config.once == true;

		if (shouldRender) {
			while (now - targetFrameTimeMilliseconds > last) {
				last += targetFrameTimeMilliseconds;
			}
		}

		if (config.useCamera) {
			cameraTex(cameraCanvas);
		}
		if (dimensions.width !== viewportWidth || dimensions.height !== viewportHeight) {
			dimensions.width = viewportWidth;
			dimensions.height = viewportHeight;
			for (const step of pipeline) {
				step.setSize(viewportWidth, viewportHeight);
			}
			// #region agent log
			__dbgLog("H3", "webgl/main.js:resize", "pipeline resize", {
				viewportWidth,
				viewportHeight,
				canvas: { w: canvas.width, h: canvas.height, cw: canvas.clientWidth, ch: canvas.clientHeight },
			});
			// #endregion
		}
		for (const step of pipeline) {
			step.execute(shouldRender);
		}
		// Ensure the default framebuffer is fully opaque black before blit (avoids
		// uncleared white canvas pixels if any pass misses coverage).
		regl.clear({ color: [0, 0, 0, 1], depth: 1, framebuffer: null });
		blitToCanvas();

		// #region agent log
		// Sample after blit while drawing buffer is still valid (preserveDrawingBuffer=false).
		if (__dbgFrames < 8 && shouldRender) {
			__dbgFrames++;
			const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
			const sample = (x, y) => {
				const buf = new Uint8Array(4);
				gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
				return [...buf];
			};
			// WebGL origin is bottom-left
			const ur = sample(Math.max(0, canvas.width - 5), Math.max(0, canvas.height - 5));
			const urInner = sample(Math.floor(canvas.width * 0.85), Math.floor(canvas.height * 0.85));
			const center = sample(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2));
			const ll = sample(5, 5);
			const topMid = sample(Math.floor(canvas.width / 2), Math.max(0, canvas.height - 5));
			const midRight = sample(Math.max(0, canvas.width - 5), Math.floor(canvas.height / 2));
			__dbgLog("H1", "webgl/main.js:readPixels", "post-blit corner samples", {
				frame: __dbgFrames,
				runId: "post-fix",
				viewportWidth,
				viewportHeight,
				canvas: { w: canvas.width, h: canvas.height },
				triangleVerts: [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1],
				samples: { ur, urInner, center, ll, topMid, midRight },
				urIsTransparent: ur[3] === 0,
				urIsWhite: ur[0] > 240 && ur[1] > 240 && ur[2] > 240 && ur[3] > 240,
				urIsBlack: ur[0] < 15 && ur[1] < 15 && ur[2] < 15 && ur[3] > 200,
			});
		}
		// #endregion
	});
};
