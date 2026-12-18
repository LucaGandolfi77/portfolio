import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

describe('accessibility and mobile shell contract', () => {
  it('declares viewport, language switching and a screen-reader heading', () => {
    const html = read('index.html');
    expect(html).toMatch(/viewport-fit=cover/);
    expect(html).toMatch(/<h1 class="sr-only">/);
    expect(html).toMatch(/<noscript>/);
    const i18n = read('src/i18n/index.ts');
    expect(i18n).toContain('document.documentElement.lang = lang');
    expect(i18n).toContain("localStorage.setItem('mythos_pocket_lang', lang)");
  });

  it('keeps safe areas, touch targets, focus rings, reduced motion and high contrast', () => {
    const css = read('src/styles/main.css');
    expect(css).toMatch(/--safe-top:\s*env\(safe-area-inset-top/);
    expect(css).toMatch(/--safe-bottom:\s*env\(safe-area-inset-bottom/);
    expect(css).toMatch(/\.btn\s*\{[^}]*min-height:\s*44px/s);
    expect(css).toMatch(/\.icon-btn\s*\{[^}]*min-height:\s*44px/s);
    expect(css).toMatch(/\.nav-btn\s*\{[^}]*min-height:\s*50px/s);
    expect(css).toMatch(/button:focus-visible,\s*summary:focus-visible\s*\{[^}]*outline:/s);
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    expect(css).toMatch(/@media\s*\(prefers-contrast:\s*more\)/);
  });

  it('labels the shell controls and builds an accessible dialog', () => {
    const shell = read('src/ui/shell.ts');
    expect(shell).toMatch(/aria-label="\$\{t\('app\.soundAria'\)\}"/);
    expect(shell).toMatch(/aria-label="\$\{t\('app\.langAria'\)\}"/);
    expect(shell).toMatch(/aria-label="\$\{t\('app\.keeperAria'\)\}"/);
    const keeper = read('src/ui/keeper.ts');
    expect(keeper).toContain("modal.setAttribute('role', 'dialog')");
    expect(keeper).toContain("modal.setAttribute('aria-modal', 'true')");
    expect(keeper).toContain("modal.setAttribute('aria-label'");
    expect(read('src/ui/app-context.ts')).toContain('switchTab');
    expect(read('src/ui/pack-screen.ts')).toMatch(/swipe|quickRip/);
    expect(read('index.html')).toContain('id="app"');
  });
});
