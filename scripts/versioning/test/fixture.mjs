import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SCRIPT = (name) => path.join(REPO_ROOT, 'scripts/versioning', name);

export function makeFixture({ film = false, duplicate = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-versioning-'));
  const write = (rel, content) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  };

  write('package.json', JSON.stringify({ name: 'fixture', private: true, version: '0.1.0' }, null, 2));
  write('README.md', '# Fixture\n\nRoot readme.\n');
  write('data/website.json', JSON.stringify({ name: 'Fixture', status: 'alpha', updated: '2026-12-03' }, null, 2));
  write('data/item-overrides.json', JSON.stringify(film ? { films: ['projects/fixture-project'] } : {}, null, 2));
  write('assets/js/projects-data.js', `
const PROJECTS_DATA = [
  {
    "id": "fixture-project",
    "title": "Fixture Project",
    "description": "A fixture project.",
    "href": "projects/fixture-project/",
    "emoji": "🧪",
    "badge": "Utility"
  }${duplicate ? `,
  {
    "id": "fixture-project",
    "title": "Duplicate Project",
    "description": "Duplicate id.",
    "href": "projects/fixture-other/",
    "emoji": "🧪",
    "badge": "Utility"
  }` : ''}
];
`);
  write('assets/js/catalog-data.js', `
(function (root) {
  const projects = (typeof PROJECTS_DATA === 'undefined' ? [] : PROJECTS_DATA).map((project) => ({
    ...project, type: 'project', category: 'tools', badges: [], featured: false
  }));
  root.PORTFOLIO_CATALOG = { projects, games: [], shelves: {}, categories: [] };
}(typeof window === 'undefined' ? globalThis : window));
`);

  write('projects/fixture-project/index.html', '<!doctype html><html><head><title>Fixture</title></head><body><h1>Fixture</h1></body></html>\n');
  write('projects/fixture-project/manifest.webmanifest', JSON.stringify({ name: 'Fixture', start_url: './' }));
  write('projects/fixture-project/version.json', JSON.stringify({
    id: 'fixture-project', name: 'Fixture Project', type: film ? 'film' : 'project',
    version: '0.1.0', status: film ? 'rough-cut' : 'alpha', releaseDate: '2026-12-03',
  }, null, 2));
  write('projects/fixture-project/README.md', '# Fixture Project\n\nOriginal content that must be preserved.\n');
  write('projects/fixture-project/CHANGELOG.md', '# Changelog\n\n## [Unreleased]\n\n### Added\n\n### Changed\n\n### Fixed\n\n## [0.1.0] - 2026-12-03\n\n### Added\n\n- Initial fixture.\n');
  write('projects/fixture-project/sw.js', `
const CACHE = 'fixture-v1';
const ASSETS = ['./', './index.html'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key.startsWith('fixture-')).map((key) => caches.delete(key)))));
});
self.addEventListener('fetch', (event) => event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request))));
`);

  if (film) {
    write('projects/fixture-project/package.json', JSON.stringify({ name: 'fixture-film', private: true, version: '0.1.0' }, null, 2));
  }
  if (duplicate) {
    write('projects/fixture-other/index.html', '<!doctype html><title>Other</title>\n');
    write('projects/fixture-other/version.json', JSON.stringify({
      id: 'fixture-project', name: 'Other', type: 'project', version: '0.1.0', status: 'alpha', releaseDate: '2026-12-03',
    }, null, 2));
  }

  write('sw.js', `
const CACHE_NAME = 'portfolio-test';
self.addEventListener('install', (event) => event.waitUntil(caches.open(CACHE_NAME).then(() => self.skipWaiting())));
`);
  return root;
}

export function runScript(root, script, args = []) {
  return spawnSync(process.execPath, [SCRIPT(script), ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, VERSIONING_ROOT: root, TZ: 'UTC' },
  });
}

export function read(root, rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

export function cleanup(root) {
  fs.rmSync(root, { recursive: true, force: true });
}
