import { test, expect } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

test.use({
  launchOptions: {
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--autoplay-policy=no-user-gesture-required'
    ]
  }
});

function intersects(a, b) {
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

async function hudBoxes(page) {
  return page.evaluate(() => {
    const box = (id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        x: r.x, y: r.y, width: r.width, height: r.height,
        display: s.display, opacity: s.opacity
      };
    };
    return {
      hp: box('hp-box'),
      top: box('top-right'),
      tip: box('rotate-tip'),
      wave: box('wave-banner'),
      joy: box('joy-zone'),
      torp: box('btn-torp')
    };
  });
}

async function startBattle(page) {
  await lightGL(page);
  await page.goto('/games/steel-waves/index.html', { waitUntil: 'load' });
  await expect(page.locator('#scr-menu')).toBeVisible();
  await page.locator('#battle-btn').click();
  await expect(page.locator('#scr-menu')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  await page.waitForTimeout(850);
}

test('Steel Waves: la battaglia nasconde il porto e separa i layer HUD', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await startBattle(page);
  const boxes = await hudBoxes(page);

  expect(boxes.hp.display).not.toBe('none');
  expect(boxes.top.display).not.toBe('none');
  expect(boxes.hp.x + boxes.hp.width).toBeLessThanOrEqual(boxes.top.x);

  if (boxes.tip.display !== 'none' && boxes.tip.opacity !== '0') {
    expect(intersects(boxes.tip, boxes.hp)).toBe(false);
    expect(intersects(boxes.tip, boxes.top)).toBe(false);
    if (boxes.wave.display !== 'none' && boxes.wave.opacity !== '0') {
      expect(intersects(boxes.tip, boxes.wave)).toBe(false);
    }
  }

  if (boxes.joy.display !== 'none' && boxes.torp.display !== 'none') {
    expect(intersects(boxes.joy, boxes.torp)).toBe(false);
  }

  await page.locator('#pause-btn').click();
  await expect(page.locator('#ov-pause')).toBeVisible();
  await page.locator('#quit-btn').click();
  await expect(page.locator('#scr-menu')).toBeVisible();
  await expect(page.locator('#hud')).toBeHidden();

  expect(errors).toEqual([]);
});

test('Steel Waves: HUD composto anche su schermo stretto', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.setViewportSize({ width: 320, height: 568 });
  await startBattle(page);
  const boxes = await hudBoxes(page);

  expect(boxes.hp.display).not.toBe('none');
  expect(boxes.top.display).not.toBe('none');
  expect(boxes.hp.x + boxes.hp.width).toBeLessThanOrEqual(boxes.top.x);

  if (boxes.tip.display !== 'none' && boxes.tip.opacity !== '0') {
    expect(intersects(boxes.tip, boxes.hp)).toBe(false);
    expect(intersects(boxes.tip, boxes.top)).toBe(false);
    if (boxes.wave.display !== 'none' && boxes.wave.opacity !== '0') {
      expect(intersects(boxes.tip, boxes.wave)).toBe(false);
    }
  }

  if (boxes.joy.display !== 'none' && boxes.torp.display !== 'none') {
    expect(intersects(boxes.joy, boxes.torp)).toBe(false);
  }

  expect(errors).toEqual([]);
});
