# CSA Transportation fork

This is CSA Transportation's copy of `payload-sync-ai-translations`, kept so the
website (`mgoddyncsa/csatransportation`) can fix the plugin without waiting for
a release. Upstream is `nielsreijnders/payload-content-ops` (MIT, © Niels
Reijnders & Codex; see `README.md` and `package.json`).

## What is here

- Branch `csa-1.31` starts at upstream commit
  `848c04b50ca2996e2dd6614d836d652dae4d0379`, the commit npm records for
  `payload-sync-ai-translations@1.31.0`.
- `main` is upstream's 2.x line (`payload-content-ops`). CSA does not use it.
  Do not press "Sync fork" and do not merge `main` into `csa-1.31`.

## What CSA changed

| Release | Change |
|---------|--------|
| `v1.31.0-csa.1` | `src/utils/localizedFields.ts`: both pattern collectors now walk into `type: 'row'` fields, the same way they walk into `collapsible`. Before this, a localized field inside a row was never translated. |
| `v1.31.0-csa.2` | `package.json`: `node-html-parser` moves from `^7.0.0` to exactly `9.0.22`. It carries `css-select` 7, `css-what` 8.1 and `domutils` 4.1, which clears nine security notices about slow or crashing reads of deeply nested HTML. Needs Node 20.19 or newer (the website runs 24). `tests/server/htmlParsing.test.ts` covers the page reader. |

The package name and the version (`1.31.0`) are unchanged on purpose: the
website checks both. A build is identified by its release tag.

## How a release is made

1. Open a pull request into `csa-1.31`. Raise the number in `CSA_RELEASE`
   (`csa.1` becomes `csa.2`) and add a row to the table above.
2. The `CSA release` workflow tests, builds and compares the build with the
   published 1.31.0 (`scripts/csa-compare-with-npm.mjs`); every file that is
   meant to differ is named in the workflow's `--allow` list, and a changed
   dependency in its `--allow-dependency` list.
3. When the pull request is merged, the workflow attaches
   `payload-sync-ai-translations-1.31.0-csa.N.tgz` to a GitHub Release
   `v1.31.0-csa.N`. Released files are never replaced.
4. On the website, change the URL in `package.json` to the new file and run
   `pnpm install`; the lockfile records the new file's hash.
