/*
 * WebGL fire pass — uploads the shared CPU fire frame into a small nearest-sampled
 * texture and draws it to a full-viewport framebuffer for the quilt/final pass.
 *
 * No rain or bloom input is required: when the effect is a fire mode the main module
 * builds a two-step pipeline with this pass first and the quilt pass last.
 */
import { createFireFrame, fireFrameOptions } from "../doom-fire.js";
import { fullscreenQuadReglBase, makePassFBO, makePass } from "./utils.js";

export default ({ regl, config }) => {
	const frame = createFireFrame(config.effect, undefined, fireFrameOptions(config));

	// A bounded 160x64 RGBA8 texture is enough; the fullscreen draw scales it up.
	const tex = regl.texture({
		width: frame.width,
		height: frame.height,
		data: frame.pixels,
		format: "rgba",
		type: "uint8",
		min: "nearest",
		mag: "nearest",
		wrap: "clamp",
	});
	const output = makePassFBO(regl, config.useHalfFloat);

	/*
	 * Flip the vertical coordinate: heat row 0 is the top of the simulation, while
	 * the texture's first row arrives at the bottom of the quad without this flip.
	 */
	const render = regl({
		...fullscreenQuadReglBase,
		frag: `precision mediump float;
		varying vec2 vUV;
		uniform sampler2D fireTex;
		void main() {
			gl_FragColor = texture2D(fireTex, vec2(vUV.x, 1.0 - vUV.y));
		}`,
		uniforms: { fireTex: tex },
		framebuffer: output,
	});

	let dirty = true;
	return makePass(
		{ primary: output },
		Promise.resolve(),
		(width, height) => {
			output.resize(width, height);
			dirty = true;
		},
		(shouldRender) => {
			// Redraw after a resize even when the simulation itself did not advance.
			if (!shouldRender && !dirty) {
				return;
			}
			if (shouldRender && frame.advance()) {
				// subimage reuses the existing GPU allocation; no per-frame texture creation.
				tex.subimage({ data: frame.pixels, width: frame.width, height: frame.height });
			}
			render();
			dirty = false;
		},
	);
};
