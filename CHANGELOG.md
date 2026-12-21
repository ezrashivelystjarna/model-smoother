# Changelog

## Unreleased (1.0.0 in progress)
- Ported from the Proteus brain smoother into a standalone, static tool.
- Smoothing, shave, paint mask and STL writer moved to the shared `smoothing-core` v1.0.0, vendored from its tag.
- Page rewritten to run under `default-src 'self'; connect-src 'self'`: no inline script or style, no import map, libraries bundled into `app.js` from `vendor/`.
- Removed local-only plumbing: `launch.vbs`, the hard-coded Python path, the 127.0.0.1:8766 server and the `?model=` loader. Samples are same-origin files behind two buttons.
- Exports are binary STL with the fixed header `model-smoother export`.
- Files are welded only when points match to a millionth of a unit (was 1e-4, which collapsed a few real point pairs in the sample brain and broke watertightness).
- Look: the page paints `look.css` (after the Fournee base styles; empty means defaults). The public page has no settings button or panel; CSP unchanged. Only the owner sets the look, in a private editor (`admin/`, local server `scripts/admin-server.mjs`, `_for-ezra/set-look.cmd`) with Fournee's settings button, right-hand drawer and four-step panel. `scripts/make-site.mjs` builds the deploy folder without `admin/`, the panel or unused fonts.
- Fournee vendored with the panel files and the whole font library (licences in NOTICE and LEGAL.md); commit recorded in `vendor/FOURNEE-VERSION.txt`.
- Added guide, privacy line, not-for-diagnosis line, About page, tests in Chromium, Firefox and WebKit, Lighthouse accessibility check.
