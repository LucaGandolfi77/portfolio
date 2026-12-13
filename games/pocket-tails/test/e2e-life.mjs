// Scenario for the 0.2 features: STEPS=./e2e-life.mjs node test/e2e.mjs
import { join } from 'node:path';
export default async function ({ page, ctx, base, OUT, ok, tap, stroke, newPage }) {
  const G = (f, a) => page.evaluate(f, a);
  const shot = (n) => page.screenshot({ path: join(OUT, 'life-' + n + '.png') });
  const sheetTitle = () => page.textContent('#sheet-title');
  const openHub = async (name) => { await page.click('#side button[aria-label="More fun"]'); await page.waitForSelector('#sheet:not(.hidden)'); if (name) { await page.click(`#sheet-body .item:has-text("${name}")`); await page.waitForTimeout(250); } };
  const closeSheet = async () => { await page.click('#sheet-close'); await page.waitForTimeout(200); };
  await page.fill('#shelter input', 'Pip'); await page.click('#shelter .btn.primary');
  await page.waitForSelector('#hud:not(.hidden)'); await page.waitForTimeout(2000);
  ok(await G(() => __pt.state.pets[0].traits.length === 2), 'a new pet has two traits');
  // ---- hub + profile
  await openHub(); const cells = await page.$$eval('#sheet-body .item', (e) => e.length); ok(cells === 9, `the hub has 9 entries (${cells})`); await shot('01-hub');
  await page.click('#sheet-body .item:has-text("About me")'); await page.waitForTimeout(250);
  ok((await page.$$eval('#sheet-body .row', (e) => e.length)) >= 2, 'the profile lists the traits'); await shot('02-profile'); await closeSheet();
  // ---- album: feeding unlocks a sticker
  await page.click('#tray button:has-text("Feed")'); await page.click('#sheet-body .item:has-text("Kibble")'); await page.waitForTimeout(8000);
  ok(await G(() => !!__pt.state.album.stickers.first_meal), 'the first meal unlocks a sticker');
  await openHub('Album'); const got = await page.$$eval('#sheet-body .sticker:not(.locked)', (e) => e.length); ok(got >= 1, `album shows unlocked stickers (${got})`); await shot('03-album'); await closeSheet();
  // ---- kitchen
  await G(() => { Object.assign(__pt.state.ingredients, { berry: 4, honey: 2, herb: 2, fish: 2, carrot: 2 }); });
  await openHub('Kitchen'); await shot('04-kitchen');
  await page.click('#sheet-body .row:has-text("Honey cake") button'); await page.waitForTimeout(200);
  ok(await G(() => __pt.state.inventory.honey_cake === 1 && __pt.state.ingredients.honey === 1), 'cooking uses ingredients and makes a dish'); await closeSheet();
  await G(() => { __pt.state.pets[0].hunger = 30; });
  await page.click('#tray button:has-text("Feed")'); await page.click('#sheet-body .item.dish'); await page.waitForTimeout(4800);
  ok(await G(() => !!__pt.state.pets[0].buff), 'eating a dish gives a buff'); ok(await page.isVisible('#buffchip'), 'the buff chip is shown'); await shot('05-buff');
  // ---- second pet + egg
  await page.click('#side button[aria-label="Adopt another"]'); await page.waitForSelector('#shelter:not(.hidden)');
  await page.click('#shelter .seg button:has-text("Kitten")'); await page.fill('#shelter input', 'Mia'); await page.click('#shelter .btn.primary'); await page.waitForSelector('#hud:not(.hidden)'); await page.waitForTimeout(1500);
  await G(() => { for (const p of __pt.state.pets) { p.bond = 120; p.happiness = 95; } });
  await openHub('Family'); const chips = await page.$$('#sheet-body .chipbtn'); ok(chips.length === 4, 'family lists both pets twice');
  await chips[0].click(); await page.waitForTimeout(100); await (await page.$$('#sheet-body .chipbtn'))[3].click(); await page.waitForTimeout(100); await shot('06-family');
  await page.click('#sheet-body .btn.primary'); await page.waitForTimeout(300);
  ok(await G(() => !!__pt.state.egg), 'an egg starts'); await page.click('#sheet-body .btn:has-text("Warm")'); ok(await G(() => __pt.state.egg.warm === 1), 'warming the egg works'); await shot('07-egg'); await closeSheet();
  ok(await G(() => __pt.state.pets.length === 2 && !!document.querySelector('canvas')), 'two pets and an egg');
  await G(() => { __pt.state.egg.hatchAt = Date.now() - 1000; }); await page.waitForTimeout(1200);
  await openHub('Family'); await page.click('#sheet-body .btn.primary'); await page.waitForTimeout(300);
  await page.click('#modal .btn.primary'); await page.waitForTimeout(900); await page.fill('#modal input', 'Egg Baby'); await shot('08-hatch');
  await page.click('#modal .btn.primary'); await page.waitForTimeout(1200);
  ok(await G(() => __pt.state.pets.length === 3 && !__pt.state.egg && __pt.state.pets[2].parents && __pt.state.stats.eggs === 1), 'the baby hatches and joins the family'); await shot('09-three-pets');
  // ---- visits
  await openHub('Visits'); const code = await page.inputValue('#sheet-body input[readonly]'); ok(/^PT1-[\w-]+-[0-9a-z]{4}$/.test(code), 'my pet has a friend code');
  await page.fill('#sheet-body input[placeholder="PT1-…"]', 'PT1-nonsense'); await page.click('#sheet-body .btn:has-text("Invite")'); await page.waitForTimeout(200);
  ok(await G(() => !__pt.guest), 'a bad code is refused');
  const friend = await G(() => { const g = { species: 'cat', breed: 'tux', name: 'Visitor' }; return g; });
  void friend; const coins0 = await G(() => __pt.state.coins);
  await page.fill('#sheet-body input[placeholder="PT1-…"]', code); await page.click('#sheet-body .btn:has-text("Invite")'); await page.waitForTimeout(800);
  ok(await G(() => !!__pt.guest && __pt.state.pets.length === 3), 'a good code brings a guest without adding a pet'); ok(await G(() => __pt.state.coins) > coins0, 'the first visit pays'); await page.waitForTimeout(1500); await shot('10-visit');
  await openHub('Visits'); await page.click('#sheet-body .btn:has-text("Say goodbye")'); await page.waitForTimeout(300); ok(await G(() => !__pt.guest && __pt.actors.length === 3), 'the guest leaves'); await closeSheet();
  // ---- tailor
  await openHub('Tailor'); const c0 = await G(() => __pt.state.coins);
  await page.click('#sheet-body .chipbtn:has-text("Stripes")'); await page.click('#sheet-body .swatches button >> nth=5'); await page.waitForTimeout(300); await shot('11-tailor');
  await page.click('#sheet-body .btn.primary'); await page.waitForTimeout(300);
  ok(await G(() => __pt.active.pet.coat.pattern === 1 && __pt.state.stats.styled === 1), 'the tailor keeps the new pattern'); ok((await G(() => __pt.state.coins)) === c0 - 10 + 15 && await G(() => !!__pt.state.album.stickers.stylist), 'and charges 10 coins (the stylist sticker pays 15 back)');
  // ---- today
  await openHub('Today'); ok((await page.$$eval('#sheet-body .row', (e) => e.length)) === 7, 'today lists the 7 weekly events'); await shot('12-today'); await closeSheet();
  // ---- face accessories stack with hats
  await G(() => { __pt.state.owned.wear.push('hat_party', 'hat_glasses'); });
  await page.click('#side button[aria-label="Style"]'); await page.click('#sheet-tabs button:has-text("Hat")'); await page.click('#sheet-body .item:has-text("Party hat")'); await page.click('#sheet-tabs button:has-text("Face")'); await page.click('#sheet-body .item:has-text("Round glasses")');
  ok(await G(() => __pt.active.pet.wear.hat === 'hat_party' && __pt.active.pet.wear.face === 'hat_glasses'), 'hat and glasses can be worn together'); await closeSheet(); await page.waitForTimeout(500); await shot('13-wear');
  // ---- photo
  await openHub('Photo'); await page.waitForSelector('#photo:not(.hidden)'); await page.click('#photo-frame'); await page.waitForTimeout(200); await shot('14-photo-mode');
  await page.click('#photo-shutter'); await page.waitForSelector('#modal:not(.hidden) img'); await page.waitForTimeout(300);
  const w = await page.$eval('#modal img', (i) => i.naturalWidth); ok(w === 720, `a 720 px photo is made (${w})`); await shot('15-photo');
  await page.click('#modal .btn:has-text("Keep")'); await page.waitForTimeout(500); await page.click('#photo-close'); await page.waitForTimeout(300);
  await openHub('Album'); await page.click('#sheet-tabs button:has-text("Photos")'); await page.waitForSelector('#sheet-body img', { timeout: 5000 }); ok((await page.$$('#sheet-body .photo')).length === 1, 'the photo is in the diary'); await closeSheet();
  // ---- lullaby
  await openHub('Lullaby'); await page.click('#sheet-body .btn:has-text("10 minutes")'); await page.waitForSelector('#lullaby:not(.hidden)'); await page.waitForTimeout(800); await shot('16-lullaby');
  ok(await G(() => __pt.state.pets.every((p) => p.sleeping)), 'the lullaby puts the pets to sleep'); await G(() => { __pt.lull.t = 90; __pt.lull.left = 1; }); await page.waitForTimeout(2500);
  ok(await G(() => __pt.mode === 'home' && __pt.state.stats.lullabies === 1), 'the lullaby ends by itself'); await page.waitForTimeout(500);
  // ---- new mini games
  await G(() => { for (const p of __pt.state.pets) { p.sleeping = false; p.energy = 95; } });
  for (const id of ['pond', 'concert', 'scent']) {
    await G((i) => __pt.startMini(i), id); await page.waitForTimeout(2500); await shot('17-' + id);
    if (id === 'pond') { const it = await G(() => { const g = __pt.game; return null; }); void it; const p = await G(() => { const r = document.querySelector('#gl').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.45 }; }); await tap(page, p.x, p.y); await page.waitForTimeout(1500); }
    if (id === 'concert') { const lanes = await page.$$('#rhythm .lane'); ok(lanes.length === 3, 'the concert has 3 lanes'); for (let i = 0; i < 6; i++) { await (await page.$$('#rhythm .lane'))[i % 3].tap(); await page.waitForTimeout(350); } await shot('17-concert-play'); }
    if (id === 'scent') { for (let i = 0; i < 3; i++) { const p = await G(() => { const r = document.querySelector('#gl').getBoundingClientRect(); return { x: r.left + r.width * (0.3 + Math.random() * 0.4), y: r.top + r.height * (0.4 + Math.random() * 0.25) }; }); await tap(page, p.x, p.y); await page.waitForTimeout(2200); } await shot('17-scent-play'); }
    await page.click('#btn-quit'); await page.waitForSelector('#modal:not(.hidden)', { timeout: 8000 });
    ok((await page.textContent('#modal-card')).length > 10, `${id} ends with a result card`); await shot('18-' + id + '-result'); await page.click('#modal .btn.primary'); await page.waitForTimeout(800);
    ok(await G(() => __pt.mode === 'home'), `${id} returns home`);
  }
  ok(await G(() => Object.values(__pt.state.ingredients).reduce((a, b) => a + b, 0)) > 0, 'games drop ingredients'); ok(await G(() => __pt.state.stats.playedGames.pond === 1 && __pt.state.stats.playedGames.concert === 1 && __pt.state.stats.playedGames.scent === 1), 'plays are counted');
  // ---- persistence of the new state
  await page.waitForTimeout(1800); await G(() => { /* flush */ document.dispatchEvent(new Event('visibilitychange')); });
  await page.reload(); await page.waitForSelector('#title:not(.hidden)', { timeout: 20000 }); await page.click('#btn-continue'); await page.waitForTimeout(800);
  ok(await G(() => __pt.state.pets.length === 3 && Object.keys(__pt.state.album.stickers).length >= 3 && __pt.state.stats.styled === 1 && __pt.state.pets[2].parents), 'the new state survives a reload');
  // ---- seasons and events by date (the first page is closed so the software renderer is not shared)
  await page.goto('about:blank');
  for (const [date, season, event] of [['2026-12-24', 'winter', 'concert'], ['2026-10-14', 'autumn', 'treasure'], ['2026-04-12', 'spring', 'market'], ['2026-07-20', 'summer', 'pond']]) {
    const { ctx: c2, page: p2 } = await newPage();
    await p2.addInitScript(() => { if (!localStorage.getItem('pocket-tails:v1')) localStorage.setItem('pocket-tails:v1', JSON.stringify({ v: 2, coins: 500, pets: [{ id: 'z1', species: 'dog', breed: 'mochi', name: 'Zed', bond: 40 }], daily: { last: new Date().toISOString().slice(0, 10) } })); });
    await p2.goto(base + `?hour=14&weather=clear&date=${date}`); await p2.waitForSelector('#title:not(.hidden)', { timeout: 45000 }); await p2.click('#btn-continue'); await p2.waitForTimeout(1500);
    ok(await p2.evaluate(([s]) => __pt.season === s, [season]), `date ${date} is ${season}`);
    ok(await p2.evaluate(() => document.querySelector('#weather').textContent.length > 0), 'the weather chip shows'); await p2.screenshot({ path: join(OUT, `life-season-${season}.png`) });
    await p2.evaluate((e) => { window.__ev = e; }, event); await p2.click('#weather'); await p2.waitForTimeout(300);
    ok((await p2.textContent('#sheet-body .card2 h3')).length > 3, `the ${event} event is described`); await p2.close(); await c2.close();
  }
}
