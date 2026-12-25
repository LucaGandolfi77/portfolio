import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test('Casa Anolini — impasto, sfoglia, ripieno, taglio e secondo tentativo di cottura', async ({page}) => {
  await page.goto('/games/anolini/');
  const action = page.locator('#action');
  await page.locator('#recipe').tap();
  await expect(page.locator('#book')).toBeVisible();
  await page.locator('#book .ok').tap();
  const {x,y,width,height} = await page.locator('#scene').boundingBox();
  await page.mouse.move(x+width/2, y+height/2);
  await page.mouse.down();
  await page.mouse.move(x+width*.67, y+height/2, {steps:8});
  await page.mouse.up();
  await page.reload();
  await expect(action).toContainText('1 / 6');
  for(let i=0;i<5;i++) await action.tap();
  await expect(action).toContainText('Stendi');
  for(let i=0;i<6;i++) await action.tap();
  for(const label of ['Farcisci','Ritaglia']){
    await expect(action).toContainText(label);
    for(let i=0;i<6;i++) await page.locator('.next').first().tap();
  }
  await action.tap();
  await action.tap();
  await expect(page.locator('#hint')).toContainText('Ancora crudi');
  await action.tap();
  await page.waitForFunction(()=>parseFloat(document.querySelector('#needle')?.style.left)>65);
  await action.tap();
  await expect(page.locator('h1')).toHaveText('Buon appetito!');
  await action.tap();
  await expect(action).toContainText('0 / 6');
});
