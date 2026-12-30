// Dressing by eye: PORT=4631 node tests/look.mjs out.png look|debug '<json>'
import { createRequire } from 'node:module'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..'), { chromium } = createRequire(join(ROOT, 'tools/quality/x.js'))('playwright'), [out, fn, arg] = process.argv.slice(2);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 720 } }); p.on('pageerror', (e) => console.log('PAGE', e.stack)); p.on('console', (m) => console.log(m.text().slice(0, 200)));
await p.goto(`http://127.0.0.1:${process.env.PORT || 4631}/projects/guardaroba/tests/people.html`); await p.waitForFunction(() => window.ready); await p.evaluate(([f, a]) => window[f](a), [fn, JSON.parse(arg)]); await p.screenshot({ path: out, fullPage: true }); await b.close();
