import { expect, test } from '@playwright/test';

const APP = '/projects/dumb-phone/';

test.describe('DUMB//PHONE', () => {
  test('boots, sends a T9 SMS, calculates and starts Snake', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(APP);
    await expect(page.locator('#screen')).toContainText('PRESS ANY KEY');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'boot');

    await page.click('[data-key="2"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'home');
    await expect(page.locator('#homeTime')).toBeVisible();

    await page.click('#btnCenter');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'menu');
    await expect(page.locator('#screen')).toContainText('Messages');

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
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'snake');
    await page.click('#btnCenter');
    await expect(page.locator('#snakeCanvas')).toBeVisible();
    await page.waitForTimeout(400);
    await expect(page.locator('#snakeScore')).toContainText('Score');

    expect(errors).toEqual([]);
  });

  test('settings switch the LCD theme and persist', async ({ page }) => {
    await page.goto(APP);
    await page.click('[data-key="2"]');
    await page.click('#btnCenter');
    await page.click('[data-key="7"]');
    await expect(page.locator('#phone')).toHaveAttribute('data-screen', 'settings');
    await page.locator('[data-action="setting"][data-id="0"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-lcd', 'amber');
    await page.reload();
    await page.click('[data-key="2"]');
    await page.click('#btnCenter');
    await page.click('[data-key="7"]');
    await expect(page.locator('html')).toHaveAttribute('data-lcd', 'amber');
    await expect(page.locator('#screen')).toContainText('Theme');
  });
});
