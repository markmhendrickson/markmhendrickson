# Blocked verification

The requested `og:locale` filter change is committed, but the required checks could not all pass in this workspace.

- `npm ci` failed with `Exit handler never called!`; `npm ci --offline` failed because `zwitch-2.0.4.tgz` is not cached.
- `SKIP_WEBSITE_CACHE_REGEN=1 npm run build:ci` failed in `prebuild` when npm could not resolve `registry.npmjs.org` to fetch `tsx` (`EAI_AGAIN`). No `dist/` was produced.
- `node --test scripts/removed-locales.test.mjs` failed to load because `jsdom` is missing after the failed install. The reported pre-change assertion, `withings-callback/index.html: one og:locale en_US`, could not be reproduced here, and the post-change assertion could not be verified.
- `node --test scripts/withings-callback-page.test.mjs` exited 0, but its built-page check did not run without `dist/`.

CI needs to run `npm ci`, `npm run build:ci`, `node --test scripts/removed-locales.test.mjs`, and `node --test scripts/withings-callback-page.test.mjs` in `react-app` with npm registry access.
