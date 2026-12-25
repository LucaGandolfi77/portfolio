/*
 * CI runners have no GPU: WebGL is drawn by the CPU and a 3D game falls to a few
 * frames per second. Most games cap how far their clock moves per frame, so a
 * match that takes one minute on a phone takes ten there, and tests time out
 * while they also slow down the test running next to them.
 *
 * lightGL keeps every game frame (input, physics, rules, sound, HUD, all WebGL
 * state calls and shader compilation) but sends only one frame in `every` to the
 * rasteriser. Use it for tests about what happens in a game, not about how it
 * looks: screenshots and pixel checks need the full picture.
 */
export const lightGL = (target, every = 40) => target.addInitScript((step) => {
  let frame = 0;
  const count = () => { frame++; requestAnimationFrame(count); };
  requestAnimationFrame(count);
  const draws = ['clear', 'drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced', 'blitFramebuffer'];
  for (const type of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!type) continue;
    for (const name of draws) {
      const draw = type.prototype[name];
      if (draw) type.prototype[name] = function light(...args) { if (frame < 10 || frame % step === 0) draw.apply(this, args); };
    }
  }
}, every);
