# Changelog

## Unreleased (1.0.0 in progress)
- Ported from the Proteus brain smoother into a standalone, static tool.
- Smoothing, shave, paint mask and STL writer moved to the shared `smoothing-core` v1.0.0, vendored from its tag.
- Page rewritten to run under `default-src 'self'; connect-src 'self'`: no inline script or style, no import map, libraries bundled into `app.js` from `vendor/`.
- Removed local-only plumbing: `launch.vbs`, the hard-coded Python path, the 127.0.0.1:8766 server and the `?model=` loader. Samples are same-origin files behind two buttons.
- Exports are binary STL with the fixed header `model-smoother export`.
- Files are welded only when points match to a millionth of a unit (was 1e-4, which collapsed a few real point pairs in the sample brain and broke watertightness).
- Added guide, privacy line, not-for-diagnosis line, About page, tests in Chromium, Firefox and WebKit, Lighthouse accessibility check.
