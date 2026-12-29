/** node scripts/icons.mjs: draws the app icons from the game's own models. */
import fs from 'node:fs'; import { serve, launch } from '../test/serve.mjs';
const s = await serve(), b = await launch('chromium'), p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`http://127.0.0.1:${s.address().port}/games/candide/scripts/icons.html`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 });
for (const [k, u] of Object.entries(await p.evaluate(() => window.png))) fs.writeFileSync(new URL(`../icons/${k}.png`, import.meta.url), Buffer.from(u.split(',')[1], 'base64')); await b.close(); s.close();
