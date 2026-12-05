import { expect, test } from '@playwright/test';

const APP = '/projects/dumb-phone/';

async function boot(page) {
  await page.goto(APP);
  await expect(page.locator('#screen')).toContainText('PRESS ANY KEY');
  await page.click('[data-key="2"]');
  await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'home');
}

test.describe('DUMB//PHONE', () => {
  test('boots, sends a T9 SMS, calculates and starts Snake from the games hub', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await boot(page);
    await expect(page.locator('#homeTime')).toBeVisible();

    await page.click('#btnCenter');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'menu');
    await expect(page.locator('#screen')).toContainText('Messages');
    await expect(page.locator('#screen')).toContainText('Games');

    await page.click('[data-key="1"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'messages');
    await page.click('#btnSoftLeft');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'compose');
    await page.click('[data-key="2"]');
    await expect(page.locator('.compose-text')).toContainText('a');
    await page.click('#btnCenter');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'thread');
    await expect(page.locator('.lcd-msg.me').last()).toContainText('a');

    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'home');

    await page.click('[data-key="6"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'calculator');
    await page.click('[data-key="1"]');
    await page.click('[data-key="2"]');
    await page.click('[data-key="*"]');
    await page.click('[data-key="3"]');
    await page.click('[data-key="#"]');
    await expect(page.locator('.calc-result')).toHaveText('15');

    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await page.click('[data-key="4"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'games');
    await expect(page.locator('#screen')).toContainText('5 games');
    await page.click('[data-key="1"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'snake');
    await page.click('#btnCenter');
    await expect(page.locator('#snakeCanvas')).toBeVisible();
    await page.waitForTimeout(400);
    await expect(page.locator('#snakeScore')).toContainText('Score');

    expect(errors).toEqual([]);
  });

  test('settings switch the LCD theme and persist', async ({ page }) => {
    await boot(page);
    await page.click('[data-key="7"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'settings');
    await page.locator('[data-action="setting"][data-id="0"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-lcd', 'amber');
    await page.reload();
    await page.click('[data-key="2"]');
    await page.click('[data-key="7"]');
    await expect(page.locator('html')).toHaveAttribute('data-lcd', 'amber');
    await expect(page.locator('#screen')).toContainText('Theme');
  });

  test('notes, calendar, converter and flashlight work from the home shortcuts', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);

    await page.click('[data-key="5"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'notes');
    await page.click('#btnSoftLeft');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'noteEdit');
    await page.click('[data-key="2"]');
    await page.click('[data-key="6"]');
    await page.click('#btnCenter');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'note');
    await expect(page.locator('#screen')).toContainText('am');

    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'home');

    await page.click('[data-key="8"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'calendar');
    await expect(page.locator('#screen')).toContainText('Calendar');
    await page.click('#btnCenter');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'calendarDay');
    await expect(page.locator('#screen')).toContainText('Dentist');
    await page.click('#btnSoftLeft');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'calCompose');
    await page.click('[data-key="2"]');
    await page.click('[data-key="6"]');
    await page.click('#btnCenter');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'calendarDay');
    await expect(page.locator('#screen')).toContainText('am');

    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await page.click('[data-key="9"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'converter');
    await page.click('[data-key="1"]');
    await page.click('[data-key="2"]');
    await page.click('[data-key="*"]');
    await page.click('[data-key="5"]');
    await expect(page.locator('#screen')).toContainText('12.5 m');
    await expect(page.locator('#screen')).toContainText('1250 cm');

    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await page.click('[data-key="0"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'flashlight');
    await expect(page.locator('body')).toHaveClass(/torch-on/);
    await expect(page.locator('#torchOff')).toBeVisible();
    await page.click('#torchOff');
    await expect(page.locator('body')).not.toHaveClass(/torch-on/);
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'menu');

    expect(errors).toEqual([]);
  });

  test('airplane mode blocks calls and the charging screen fills the battery', async ({ page }) => {
    await boot(page);
    await page.click('[data-key="7"]');
    await page.locator('[data-action="setting"][data-id="4"]').click();
    await expect(page.locator('#airplaneIcon')).toHaveClass(/on/);
    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'home');
    await expect(page.locator('#screen')).toContainText('Airplane mode');
    await expect(page.locator('.signal')).toHaveClass(/off/);

    await page.click('[data-key="2"]');
    await page.click('#btnSoftLeft');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'contacts');
    await expect(page.locator('#toast')).toContainText('Airplane mode');

    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await page.click('[data-key="7"]');
    await page.locator('[data-action="setting"][data-id="4"]').click();
    await page.locator('[data-action="setting"][data-id="7"]').click();
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'charging');
    await expect(page.locator('#screen')).toContainText('CHARGING');
    await page.waitForTimeout(900);
    await expect(page.locator('#screen')).toContainText('100%');
    await page.click('#btnEnd');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'settings');
  });

  test('speed dial can be assigned from contacts and called from home', async ({ page }) => {
    await boot(page);
    await page.click('[data-key="2"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'contacts');
    await page.click('[data-key="3"]');
    await expect(page.locator('#toast')).toContainText('Speed dial 3');

    await page.click('#btnEnd');
    await page.click('#btnEnd');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'home');

    const key = page.locator('[data-key="3"]');
    const box = await key.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(750);
    await page.mouse.up();
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'call');
    await expect(page.locator('#screen')).toContainText('Mum');
    await page.click('#btnEnd');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'calls');
  });

  test('games hub runs Tetris, Memory, Pong and Invaders', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);

    await page.click('[data-key="4"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'games');
    await expect(page.locator('[data-action="game"]')).toHaveCount(5);

    await page.click('[data-key="2"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'tetris');
    await page.click('#btnCenter');
    await page.waitForTimeout(500);
    await page.click('#btnLeft');
    await page.click('#btnUp');
    await page.click('#btnDown');
    await page.click('#btnCenter');
    await expect(page.locator('#tetrisScore')).toContainText('Score');

    await page.click('#btnEnd');
    await page.click('[data-key="3"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'memory');
    await expect(page.locator('[data-action="memory-card"]')).toHaveCount(16);
    await page.locator('[data-action="memory-card"]').first().click();
    await expect(page.locator('[data-action="memory-card"]').first()).toHaveClass(/flipped/);

    await page.click('#btnEnd');
    await page.click('[data-key="4"]');
    await page.click('#btnCenter');
    await page.waitForTimeout(500);
    await expect(page.locator('#pongCanvas')).toBeVisible();

    await page.click('#btnEnd');
    await page.click('[data-key="5"]');
    await page.click('#btnCenter');
    await page.waitForTimeout(500);
    await expect(page.locator('#invadersCanvas')).toBeVisible();
    await expect(page.locator('#invadersLives')).toContainText('Lives');

    expect(errors).toEqual([]);
  });
});
