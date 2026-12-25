# Model Smoother

For education and display only. Not a medical device. Not for diagnosis or treatment.

Smooth or brush a 3D model in your browser. Open an STL, OBJ or PLY file, round off the bumps on the tops while leaving the grooves alone (everywhere, or only where you paint), shave off a painted bump, and save a binary STL at the same size and position. Nothing to install, and **your model never leaves your computer**: the page is static files plus one small piece of server code that only picks the page's colours and fonts (`look.css`), and it is told by the browser to talk to nobody but its own address.

![The Model Smoother with the sample brain open](docs/screenshot-brain.png)

## Try it

The public address is added here when the tool is published. Until then, see "Run it locally".

1. Press **Try the sample brain** or **Try the sample stone**, or open your own file (or drag it onto the view).
2. Press **Smooth**. Undo steps back; Start over returns to the original.
3. For one spot: turn **Brush** on, paint, then press **Smooth** (only the paint changes) or **Shave off painted bump**.
4. Press **Save as STL**. The file is in millimetres, with the model's own coordinates, so it lands where the original was.

| Paint a spot | After Smooth and Shave on that spot |
|---|---|
| ![Painted patch on the sample stone](docs/screenshot-paint.png) | ![After smoothing and shaving the patch](docs/screenshot-smoothed.png) |

Show tops and grooves in colour:

![Tops and grooves map on the sample brain](docs/screenshot-map.png)

## Privacy

- Files are read and changed inside your browser. Nothing is uploaded, and there are no accounts, cookies or analytics.
- `_headers` sets `Content-Security-Policy: default-src 'self'; connect-src 'self'`. The page has no inline scripts or styles and loads everything (three.js, fonts, styles, samples) from its own address. A test makes a deliberate off-origin request and checks the browser blocks it and reports the violation.
- The saved STL has a fixed 80-byte header, `model-smoother export`. The name of your original file is not written into it. (Your browser names the download `<original name>-smoothed.stl` on your own computer.)

## What it does

- **Smooth**: moves each point toward the average of its neighbours, a little at a time. Points in grooves move less (Protect the grooves), so folds stay sharp while tops round off. "What counts as a groove" sets how wide a fold has to be.
- **Keep the size**: pushes the surface back out evenly so the volume matches the original (within 1% in the tests).
- **Brush**: paints along the surface, so paint never jumps across a groove. "Smooth only where I painted" leaves everything else exactly where it was.
- **Shave**: fits a plane to the surface just outside the paint and cuts everything painted that sticks out above it down level.

The maths lives in the shared smoothing core (its own repository, address added when published), a dependency-free ES module with its own tests and version tags. It is copied into `vendor/smoothing-core/` by `scripts/vendor-core.mjs` from a tag; never edit the copy.

## Run it locally

You need Node 20 or newer (no installs for just running it):

```
node scripts/serve.mjs
```

Then open the address it prints (`http://127.0.0.1:8765/`). The small server only listens on your own computer and sends the same headers as the deployed site. Opening `index.html` straight from the folder does not work: browsers do not run modules from `file://`.

## Set the look (owner only)

The public page has no settings button. Its colours and type come from one stylesheet, `look.css`, loaded after the Fournee base styles (empty means the Fournee defaults). Only the owner sets it:

- **Online (the usual way):** the private tools admin (a separate, owner-only site behind Cloudflare Access) saves the look into a Cloudflare KV store. On the deployed site, `functions/look.css.js` and `functions/look.json.js` serve that saved look from the same address, or the static `look.css` in this folder when nothing is saved. A save shows on the live page within about a minute; no deploy is needed. The function code is `edge/look-serve.js` (an exact copy of the one in the tools admin).
- **Locally:** double-click `_for-ezra/set-look.cmd`. It starts a small local server (127.0.0.1 only), opens Chrome on `admin/`, and stops the server when you close that window. Publish writes `look.css` (and `look.json`) into this folder; commit them and deploy. This becomes the fallback the online look replaces.
- `node scripts/make-site.mjs` builds the folder to deploy (`dist/site`): it leaves out `admin/`, the panel scripts, `functions/` and `edge/`, and ships the whole font library (about 7 MB, each folder with its licence) so a look saved online can use any face.
- Deploy from this folder so wrangler finds `functions/` and `wrangler.toml` (which binds the KV store as `LOOK`): `npx wrangler pages deploy dist/site --project-name model-smoother --branch main` (use `--branch preview` to try it first).
- Panel files and the font library are copied from Fournee by `npm run vendor:fournee` (commit in `vendor/FOURNEE-VERSION.txt`); never edit them.

## Develop and test

```
npm install        # exact, pinned versions
npm run build      # bundles src/ + vendor/ into app.js
npm test           # unit, text and browser tests (Chromium, Firefox, WebKit)
node tools/lighthouse.mjs   # accessibility score
node tools/shots.mjs        # re-take the README screenshots (light mode)
```

Tests check: sample, smooth, paint, shave, export (watertight, volume within 1%, bounding box within 0.1 mm for a patch edit); no request outside the page's own address; the CSP blocks and reports an off-origin request; the not-for-diagnosis line on every page and here; no medical-sounding words in shipped text.

Layout: `index.html`, `about.html`, `styles.css`, `src/` (page code), `app.js` (built bundle, committed so the site can be served as is), `vendor/` (three.js, three-mesh-bvh, smoothing core, Fournee; each with its version record), `samples/`, `_headers`, `scripts/`, `tools/`, `test/`, `docs/`.

## Samples

- `samples/sample-brain.stl`: a brain surface made from a public, defaced test scan (OpenNeuro ds000030, CC0), re-meshed to about 360,000 triangles.
- `samples/sample-stone.stl`: a made-up lumpy stone with a ledge, generated by `scripts/make-sample-shape.mjs` (CC0).

Sources and checks: [samples/SOURCES.md](samples/SOURCES.md).

## Credits and licences

- Code: Apache-2.0 (see `LICENSE` and `NOTICE`). SPDX headers are in the source files.
- Documentation and images (this README, `docs/`): CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ .
- three.js 0.170.0 (MIT) and three-mesh-bvh 0.8.3 (MIT), copied into `vendor/`.
- Colour and type: Fournee (MIT), commit recorded in `vendor/FOURNEE-VERSION.txt`; fonts Inter and JetBrains Mono (SIL Open Font Licence 1.1), self-hosted.
- Full table with links and dates: [LEGAL.md](LEGAL.md).

## Support

Support: GitHub Issues only.

## Updating Fournee

This app carries a copy of Fournee (colour, type and the settings panel) in `vendor/`. Never edit those files: change Fournee, then update.

- **Update:** `npm run vendor:fournee` (named in `package.json` under `fournee`).
- **Test after updating:** `npm test`.
- **Easiest:** from the Fournee checkout run `node scripts/upgrade-apps.mjs` and pick this app. It updates on a new branch in a temp worktree, runs the tests and commits; it never pushes.

Keep these true, or the next upgrade breaks (they all broke once on 2026-12-24):

1. The update script reads Fournee from `FOURNEE_DIR` first, and only falls back to the `fournee` folder beside this repo.
2. Updating leaves `FOURNEE_VERSION` (or `FOURNEE-VERSION.txt`) and `panel-files.json` in place. A build step that empties the panel folder must copy the panel in again.
3. The test command passes in a fresh checkout after installing dependencies; it builds anything else it needs itself.
4. If you change the build or test scripts, update the commands above and in `package.json`.

Full rules: `docs/app-reference.md` in the Fournee repo.
