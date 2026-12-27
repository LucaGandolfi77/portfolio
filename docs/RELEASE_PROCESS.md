# Release process

This checklist applies to the website and to every item. Replace
`<item-id>` with a canonical id from `data/catalog.json`.

1. **Finish and test the changes**
   ```bash
   npm test
   npm run versions:test
   ```
   For a Vite app, run its own `npm test` and `npm run build` as well.

2. **Update the CHANGELOG**
   Add the changes under the new version, using Keep a Changelog categories:
   Added, Changed, Deprecated, Removed, Fixed, Security. For films you may also
   use Scenes, Editing, Audio, Subtitles, Visuals and Credits.

3. **Set the new version**
   ```bash
   npm run versions:set -- --id <item-id> --version 0.x.y
   ```
   The command updates the authoritative source, README, CHANGELOG, PWA cache
   constant and `data/catalog.json`. It never creates a tag.

4. **Validate**
   ```bash
   npm run versions:generate -- --check
   npm run versions:validate
   npm run versions:check-caches
   ```

5. **Regenerate the catalog** (normally already done by step 3)
   ```bash
   npm run versions:generate
   ```

6. **Run build and tests**
   ```bash
   npm run build
   npm test
   ```

7. **Check GitHub Pages locally**
   ```bash
   npm run serve
   # http://localhost:4180/portfolio/
   ```
   Open the item page and verify the version banner, the changelog link, the
   cards and the offline behavior.

8. **Commit the release**
   ```bash
   git add -A
   git commit -m "release(<item-id>): 0.x.y"
   ```

9. **Create the qualified tag**
   ```bash
   npm run versions:release-notes -- --id <item-id>
   git tag -a "<item-id>/v0.x.y" -m "<Title> 0.x.y"
   git push origin "<item-id>/v0.x.y"
   ```

10. **Create a GitHub Release (optional)**
    Use the same tag and the notes printed by `versions:release-notes`.
    Never create a tag or a release automatically from CI.

## Checks before publishing

- GitHub runs no tests: `deploy.yml` only builds and publishes the site.
- `npm run verify` must pass locally before every push to `main`. It includes
  `versions:check` (catalog freshness, versions, PWA caches, versioning tests)
  and the Playwright specs chosen by `scripts/ci-e2e-scope.mjs`.
