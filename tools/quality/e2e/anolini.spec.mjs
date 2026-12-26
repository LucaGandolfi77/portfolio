import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
const APP = '/games/anolini/'; // also tells scripts/ci-e2e-scope.mjs which game this spec covers
const url = process.env.ANOLINI_URL || APP;

test('Casa Anolini — preparazione interamente touch', async ({page,browserName}) => {
  test.skip(browserName!=='chromium','Sequenze touch tramite CDP');
  test.setTimeout(80000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  const action=page.locator('#action');
  const scene=page.locator('#scene');
  const client=await page.context().newCDPSession(page);
  async function gesture(points,hold=0){
    const r=await scene.boundingBox();
    for(const [i,[x,y]] of points.entries()){
      await client.send('Input.dispatchTouchEvent',{
        type:i?'touchMove':'touchStart',
        touchPoints:[{x:r.x+r.width*x/100,y:r.y+r.height*y/100}]
      });
    }
    if(hold)await page.waitForTimeout(hold);
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  async function capture(name){
    if(!process.env.ANOLINI_SHOTS)return;
    await page.locator("#scene img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    await page.waitForTimeout(330);
    await page.screenshot({path:'/tmp/touch-'+name+'.png'});
  }
  await page.locator('#recipe').tap();
  await page.locator('#book .ok').tap();
  await capture('start');
  await gesture([[50,50]]);
  await expect(action).toContainText('0 / 6');
  const turn=Array.from({length:34},(_,i)=>[50+10*Math.cos(i*Math.PI/16),50+18.67*Math.sin(i*Math.PI/16)]);
  await gesture(turn);
  await expect(action).toContainText('2 / 6');
  if(process.env.ANOLINI_OFFLINE){
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.context().setOffline(true);
  }
  await page.reload();
  await expect(action).toContainText('2 / 6');
  await gesture(turn);
  await gesture(turn);
  await expect(action).toContainText('Stendi');
  await capture('roll');
  await gesture([[50,33],[50,67],[50,33],[50,67],[50,33],[50,67],[50,33]]);
  await expect(action).toContainText('Farcisci');
  await gesture([[39,40]]);
  await expect(action).toContainText('0 / 6');
  for(const y of [40,60])for(const x of [39,50,61])await gesture([[x,y]],510);
  await expect(action).toContainText('Ripiega');
  await capture('fold');
  await gesture([[50,74],[50,53],[50,31]]);
  await expect(action).toContainText('Ritaglia');
  for(let i=0;i<6;i++)await page.locator('.next').first().tap();
  await expect(action).toContainText('Versa');
  await capture('tray');
  await gesture([[50,83],[40,70]]);
  await expect(action).toContainText('Versa');
  const pour=()=>gesture([[50,83],[50,60],[50,40]]);
  const drain=()=>gesture([[50,54],[50,42],[50,25]]);
  await pour();
  await expect(action).toContainText('Scola');
  await drain();
  await expect(page.locator('#hint')).toContainText('Ancora crudi');
  await pour();
  await page.waitForFunction(()=>parseFloat(document.querySelector('#needle')?.style.left)>65);
  await drain();
  await expect(page.locator('h1')).toHaveText('Buon appetito!');
  await action.tap();
  await expect(action).toContainText('0 / 6');
  expect(errors).toEqual([]);
});
