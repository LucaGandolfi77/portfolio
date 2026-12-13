// Soak test: plays every mini-game several times and checks that GPU resources and the scene do not keep growing.  STEPS=./e2e-soak.mjs node test/e2e.mjs
export default async function ({ page, ok }) {
  const G = (f, a) => page.evaluate(f, a);
  await page.fill('#shelter input', 'Soak'); await page.click('#shelter .btn.primary'); await page.waitForSelector('#hud:not(.hidden)'); await page.waitForTimeout(1500);
  const snap = () => G(() => { const i = __pt.renderer.info; let n = 0; __pt.scene && __pt.scene.traverse(() => n++); return { geo: i.memory.geometries, tex: i.memory.textures, prog: i.programs ? i.programs.length : 0, nodes: n, heap: performance.memory ? performance.memory.usedJSHeapSize : 0 }; });
  const run = async (id) => {
    await G(() => { for (const p of __pt.state.pets) { p.energy = 100; p.sleeping = false; } });
    await G((i) => __pt.startMini(i), id); await page.waitForTimeout(1200);
    await page.click('#btn-quit'); await page.waitForSelector('#modal:not(.hidden)', { timeout: 10000 }); await page.click('#modal .btn.primary'); await page.waitForTimeout(500);
  };
  const ids = ['frisbee', 'agility', 'hide', 'walk', 'pond', 'concert', 'scent'];
  for (const id of ids) await run(id);                                   // warm-up: shaders, caches
  const a = await snap(); const per = {};
  for (let r = 0; r < 3; r++) for (const id of ids) { const t0 = (await snap()).tex; await run(id); per[id] = (per[id] || 0) + (await snap()).tex - t0; }
  console.log('texture growth per game:', JSON.stringify(per));
  const b = await snap();
  console.log('before', JSON.stringify(a), '\nafter ', JSON.stringify(b));
  ok(b.nodes <= a.nodes + 5, `scene nodes stay flat (${a.nodes} -> ${b.nodes})`);
  ok(b.geo <= a.geo + 40, `geometries stay flat (${a.geo} -> ${b.geo})`);
  ok(b.tex <= a.tex + 3, `textures stay flat (${a.tex} -> ${b.tex})`);
  ok(!a.heap || b.heap < a.heap * 1.6 + 8e6, `heap does not balloon (${(a.heap / 1e6).toFixed(1)} -> ${(b.heap / 1e6).toFixed(1)} MB)`);
}
