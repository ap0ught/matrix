/*
 * WebGPU fire pass — uploads the shared CPU fire frame as an RGBA8 texture and
 * exposes it as this step's primary output. The existing end pass scales the
 * low-resolution texture to the canvas with its nearest sampler.
 *
 * The texture is created once. `device.destroy()` in the session teardown releases
 * it when the renderer is switched or the page unloads.
 */
import { createFireFrame, fireFrameOptions } from "../doom-fire.js";
import { makePass } from "./utils.js";

export default ({ device, config }) => {
	const frame = createFireFrame(config.effect, undefined, fireFrameOptions(config));

	const texture = device.createTexture({
		size: [frame.width, frame.height],
		format: "rgba8unorm",
		usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
	});

	/** Copy the latest pixels into the same GPU allocation every simulation tick. */
	const upload = () =>
		device.queue.writeTexture(
			{ texture },
			frame.pixels,
			{ bytesPerRow: frame.width * 4, rowsPerImage: frame.height },
			[frame.width, frame.height],
		);
	upload();

	return makePass("DOOM fire", Promise.resolve(), () => ({ primary: texture }), (_encoder, shouldRender) => {
		if (shouldRender && frame.advance()) {
			upload();
		}
	});
};
