import { expect, test } from '@playwright/test';

const APP = '/projects/rsa/';
const SMALL_KEY = { p: '61', q: '53', n: '3233', e: '17', d: '2753' };

test.use({ reducedMotion: 'reduce' });

async function setSmallKey(page) {
  await page.evaluate((key) => {
    window.__lab.setCurrent({
      p: BigInt(key.p), q: BigInt(key.q), n: BigInt(key.n),
      e: BigInt(key.e), d: BigInt(key.d), phi: (BigInt(key.p) - 1n) * (BigInt(key.q) - 1n), bits: 12
    });
  }, SMALL_KEY);
}

test.describe('Laboratorio Crittografico — liquid glass', () => {
  test('home has glass UI, six tabs and a persistent theme toggle', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(APP);
    await expect(page.locator('.hero')).toHaveClass(/glass/);
    await expect(page.locator('.tab')).toHaveCount(6);
    await expect(page.locator('.panel.on')).toHaveAttribute('data-panel', 'rsa');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'midnight');

    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'opal');
    await expect(page.locator('#themeToggleLabel')).toHaveText('Midnight');
    await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('lab_crypto_settings_v1') || '{}').theme)).toBe('opal');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'opal');
    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'midnight');

    expect(errors).toEqual([]);
  });

  test('textbook RSA, CRT comparison, signature and vault state', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(APP);
    await setSmallKey(page);
    await expect(page.locator('#pub')).toContainText('n = 3 233');
    await expect(page.locator('#pub')).toContainText('e = 17');

    await page.fill('#plain', 'A');
    await page.click('#enc');
    await expect(page.locator('#cipher')).not.toHaveValue('');
    await page.click('#dec');
    await expect(page.locator('#rsaLog')).toContainText('A');
    await expect(page.locator('#useCrt')).toBeChecked();
    await expect(page.locator('#rsaLog')).toContainText('CRT/Garner');

    await page.click('#crtCompare');
    await expect(page.locator('#rsaLog')).toContainText('risultati coincidono: SÌ ✓');

    await page.fill('#signText', 'Ciao firma');
    await page.click('#signBtn');
    await expect(page.locator('#signature')).not.toHaveValue('');
    await page.click('#verifyBtn');
    await expect(page.locator('#verifyStatus')).toContainText('Firma valida');

    await page.click('.tab[data-tab="vault"]');
    await expect(page.locator('.panel.on')).toHaveAttribute('data-panel', 'vault');
    await expect(page.locator('#vaultStateLabel')).toHaveText('Verificato');
    await expect(page.locator('#vaultFallback')).toBeVisible();
    await page.click('#vaultErrTest');
    await expect(page.locator('#vaultStateLabel')).toHaveText('Non valido');
    await page.click('#vaultEncTest');
    await expect(page.locator('#vaultStateLabel')).toHaveText('Cifratura');
    await page.click('#vaultDecTest');
    await expect(page.locator('#vaultStateLabel')).toHaveText('Decifratura');

    expect(errors).toEqual([]);
  });

  test('factorization lab and RSA malleability demos', async ({ page }) => {
    await page.goto(APP);
    await setSmallKey(page);
    await page.fill('#attackN', '10403');
    await page.selectOption('#attackMethod', 'rho');
    await page.click('#attackRun');
    await expect(page.locator('#attackOut')).toContainText('p = 101');
    await expect(page.locator('#attackOut')).toContainText('q = 103');
    await expect(page.locator('#attackOut')).toContainText('verifica p·q = n ✓');

    await page.click('#attackDemo');
    await expect(page.locator('#attackOut')).toContainText('Fattorizzato con');

    await page.fill('#plain', 'A');
    await page.click('#enc');
    await page.click('#malleaBtn');
    await expect(page.locator('#malleaOut')).toContainText('coincide ✓');

    await page.fill('#signText', 'Ciao firma');
    await page.click('#signBtn');
    await page.click('#malleaSigBtn');
    await expect(page.locator('#malleaOut')).toContainText('SÌ ✓');
  });

  test('classic ciphers, frequency analysis, hash, KDF, PoW and AES-GCM', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(APP);

    await page.click('.tab[data-tab="classic"]');
    await page.fill('#clText', 'Ciao mondo');
    await page.selectOption('#clMethod', 'atbash');
    await page.click('#clEnc');
    await expect(page.locator('#clOut')).toHaveText('Xrzl nlmwl');

    await page.fill('#clText', 'WEAREDISCOVEREDFLEEATONCE');
    await page.selectOption('#clMethod', 'railfence');
    await page.fill('#clRails', '3');
    await page.click('#clEnc');
    await expect(page.locator('#clOut')).toHaveText('WECRLTEERDSOEEFEAOCAIVDEN');
    await page.click('#clSwap');
    await page.click('#clDec');
    await expect(page.locator('#clOut')).toHaveText('WEAREDISCOVEREDFLEEATONCE');

    await page.fill('#clText', 'questa e una frase italiana con molte lettere comuni');
    await page.click('#clFreq');
    await expect(page.locator('#freqBox .freq-row').first()).toBeVisible();

    await page.click('.tab[data-tab="hash"]');
    await page.fill('#hashInput', 'abc');
    await expect(page.locator('#hashOut')).toHaveText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    await page.click('#kdfRun');
    await expect(page.locator('#kdfOut')).toContainText('PBKDF2 · 256 bit');
    await page.selectOption('#kdfAlg', 'hkdf');
    await page.click('#kdfRun');
    await expect(page.locator('#kdfOut')).toContainText('HKDF · 256 bit');

    await page.selectOption('#powBits', '4');
    await page.fill('#powPrefix', 'test:');
    await page.click('#powRun');
    await expect(page.locator('#powOut')).toContainText('Nonce trovato');
    await expect(page.locator('#powOut')).toContainText('verifica: SÌ ✓');

    await page.click('.tab[data-tab="aes"]');
    await page.fill('#aesPass', 'password-forte-123');
    await page.selectOption('#aesKdf', 'fast');
    await page.fill('#aesAad', 'header:lab');
    await page.fill('#aesPlain', 'Ciao AES-GCM');
    await page.click('#aesEnc');
    await expect(page.locator('#aesOut')).toHaveValue(/\|/);
    await page.click('#aesDec');
    await expect(page.locator('#aesPlain')).toHaveValue('Ciao AES-GCM');
    await page.click('#aesTamper');
    await page.click('#aesDec');
    await expect(page.locator('#toast')).toContainText('Decifratura fallita');

    expect(errors).toEqual([]);
  });

  test('RSA-OAEP + AES-GCM hybrid round-trip and Visual RSA flow', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(APP);

    await page.click('#oaepGen');
    await expect(page.locator('#oaepStatus')).toContainText('chiave OAEP 2048 pronta', { timeout: 15000 });
    await page.fill('#oaepPlain', 'Messaggio ibrido segreto');
    await page.click('#oaepEnc');
    await expect(page.locator('#oaepOut')).toHaveValue(/"key":"/);
    const envelope = JSON.parse(await page.inputValue('#oaepOut'));
    expect(envelope.alg).toContain('RSA-OAEP');
    await page.fill('#oaepPlain', 'another text');
    await page.click('#oaepDec');
    await expect(page.locator('#oaepPlain')).toHaveValue('Messaggio ibrido segreto');

    await page.click('.tab[data-tab="visual"]');
    await page.fill('#vp', '61');
    await page.fill('#vq', '53');
    await page.fill('#vm', '65');
    await page.selectOption('#vizSpeed', '250');
    await page.click('#runViz');
    await expect(page.locator('#vizSteps .fstep')).toHaveCount(8);
    await expect(page.locator('#vizSteps .fstep.ok')).toHaveClass(/in/, { timeout: 8000 });
    await expect(page.locator('#vizSteps')).toContainText('m′ = m ? SÌ ✓');
    await page.click('#vizToVault');
    await expect(page.locator('.panel.on')).toHaveAttribute('data-panel', 'vault');
    await expect(page.locator('#vaultStateLabel')).toHaveText('Verificato');

    expect(errors).toEqual([]);
  });
});

test.describe('Laboratorio Crittografico — Blender 3D live viewer', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('vault loads the Blender GLB in the Three.js canvas', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(APP);
    await page.click('.tab[data-tab="vault"]');
    await expect(page.locator('#vaultCanvas')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#vaultFallback')).toBeHidden();
    await page.click('#vaultDecTest');
    await expect(page.locator('#vaultStateLabel')).toHaveText('Decifratura');
    expect(errors).toEqual([]);
  });
});
