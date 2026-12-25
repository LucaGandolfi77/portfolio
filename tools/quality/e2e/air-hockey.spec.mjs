import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

function paddles(page) {
  const at = async (x, y, rgb) => {
    await expect.poll(() => page.locator('#gameCanvas').evaluate((canvas, [x, y, rgb]) =>
      Array.from(canvas.getContext('2d').getImageData(x, y, 1, 1).data).slice(0, 3).every((v, i) => Math.abs(v - rgb[i]) <= 3),
      [x, y, rgb]), { timeout: 2000 }).toBe(true);
  };
  const top = (x, y) => at(x, y, [255, 77, 77]);
  const bottom = (x, y) => at(x, y, [0, 212, 255]);

  return { top, bottom };
}

test('two fingers keep independent paddles near the centre line', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Multi-contact injection uses the Chromium protocol');
  await page.goto('/games/mobile-air-hockey/index.html');
  const session = await page.context().newCDPSession(page);
  const red = (x, y) => ({ id: 1, x, y });
  const blue = (x, y) => ({ id: 2, x, y });
  const touch = (type, ...touchPoints) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints });
  const { top, bottom } = paddles(page);
  await touch('touchStart', red(195, 211), blue(195, 633));
  await touch('touchMove', red(100, 392), blue(100, 452));
  await top(100, 392);
  await bottom(100, 452);
  await touch('touchEnd');

  // Both fingers start on the inner edges of the paddles, 32px apart.
  await touch('touchStart', red(100, 406), blue(100, 438));
  await touch('touchMove', red(65, 260), blue(310, 610));
  await top(65, 260);
  await bottom(310, 610);
  await touch('touchEnd');
  await touch('touchStart', blue(310, 610), red(65, 260));
  await touch('touchMove', blue(305, 340), red(85, 535));
  await top(85, 392);
  await bottom(305, 452);
  await touch('touchCancel');
  await touch('touchStart', red(85, 392), blue(305, 452));
  await touch('touchMove', red(110, 150), blue(250, 690));
  await top(110, 150);
  await bottom(250, 690);
  await touch('touchEnd');
});

test('releasing one grip leaves the other active and extra fingers cannot steal it', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/games/mobile-air-hockey/index.html');
  const canvas = page.locator('#gameCanvas');
  const { top, bottom } = paddles(page);
  await expect(canvas).toHaveCSS('touch-action', 'none');
  await page.touchscreen.tap(195, 211);
  // Synthetic IDs have no native capture target. Native capture is covered by CDP above.
  await canvas.evaluate(el => { el.setPointerCapture = () => {}; });
  const pointer = (type, pointerId, clientX, clientY) =>
    canvas.dispatchEvent('pointer' + type, { pointerType: 'touch', pointerId, clientX, clientY });
  await pointer('down', 3, 195, 211);
  await pointer('down', 4, 195, 633);
  await pointer('move', 3, 110, 150);
  await pointer('move', 4, 240, 650);
  await top(110, 150);
  await bottom(240, 650);
  await pointer('up', 3, 110, 150);
  await pointer('down', 5, 245, 650);
  await pointer('move', 5, 95, 750);
  await pointer('move', 4, 315, 700);
  await pointer('move', 5, 95, 750);
  await pointer('move', 3, 300, 180);
  await bottom(315, 700);
  await top(110, 150);
  await pointer('cancel', 4, 315, 700);
  await pointer('down', 6, 315, 700);
  await pointer('move', 6, 190, 555);
  await bottom(190, 555);
  expect(errors).toEqual([]);
});
