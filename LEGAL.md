# LEGAL.md: licence and framing findings for the Model Smoother

All entries checked 2026-12-20 against the licence files copied into this repository. Nobody was contacted.
For education and display only. Not a medical device. Not for diagnosis or treatment.

## L5. JavaScript libraries and fonts that ship with the page

Everything below is copied into `vendor/` and served from the site's own address. Nothing loads from a CDN.

| # | Item | Version | Licence | Copyright holder | Source / licence file | What we do |
|---|---|---|---|---|---|---|
| 1 | three.js | 0.170.0 | MIT | 2010-2024 three.js authors | https://github.com/mrdoob/three.js/blob/r170/LICENSE ; copy: `vendor/three/LICENSE` | Bundle `three.module.js` and six addon files (controls, loaders, utils) into `app.js`; keep the licence text next to the copy and in NOTICE. |
| 2 | three-mesh-bvh | 0.8.3 | MIT | 2018 Garrett Johnson | https://github.com/gkjohnson/three-mesh-bvh/blob/master/LICENSE ; copy: `vendor/three-mesh-bvh/LICENSE` | Bundle `index.module.js`; keep the licence text. |
| 3 | Fournee (Frosting colours, Fontdant type) | commit recorded in `vendor/FOURNEE-VERSION.txt` | Apache-2.0 (from v1.7.0; earlier releases MIT) | 2026 The Fournee authors | `vendor/fournee/LICENSE` and `vendor/fournee/NOTICE` (copied from the Fournee repository) | Built CSS ships with the page. The settings panel scripts are also copied (`vendor/fournee/panel/`) for the private look editor only; they are never deployed. Never edited. |
| 4 | Inter (font) | latin variable files from Fournee's library | SIL Open Font License 1.1 | 2020 The Inter Project Authors | https://github.com/rsms/inter ; copy: `vendor/fournee/fonts/inter/LICENSE.txt` | Served unmodified as `.woff2`. The OFL lets fonts be bundled and redistributed with software as long as the licence text and copyright notice go with them and the font is not sold by itself. The font names are reserved, so any modified version would need another name; ours are unmodified. |
| 5 | JetBrains Mono (font) | latin variable files from Fournee's library | SIL Open Font License 1.1 | 2020 The JetBrains Mono Project Authors | https://github.com/JetBrains/JetBrainsMono ; copy: `vendor/fournee/fonts/jetbrains-mono/LICENSE.txt` | Same as Inter. |
| 6 | smoothing-core | tag recorded in `vendor/smoothing-core/VERSION` | Apache-2.0 | The Model Smoother authors | `vendor/smoothing-core/LICENSE` | Our own shared module, copied from a tag. |
| 7 | Fournee font library (the other 61 families) | commit recorded in `vendor/FOURNEE-VERSION.txt` | SIL Open Font License 1.1 for 60 of them; Apache-2.0 for Permanent Marker | each family's own project authors (see its `LICENSE.txt`) | `vendor/fournee/fonts/<family>/LICENSE.txt` and `source.json` beside each copy | Kept in the repository so the private look editor can preview and publish any face. Only the font files the published look names (in `look.css`) are copied to the deployed site, each with its licence file (`scripts/make-site.mjs`). Served unmodified. The OFL lets fonts be bundled and redistributed as long as the licence text and copyright notice go with them and the font is not sold by itself; reserved font names apply to modified versions only and ours are unmodified. Apache-2.0 requires its licence text to travel with the file, which it does. |

Build and test tools are not shipped: esbuild 0.28.2 (MIT), Playwright core 1.65.0 (Apache-2.0), Lighthouse 13.9.1 (Apache-2.0). Their licences travel with the npm packages in `package-lock.json`.

Security policy: the public site's policy is unchanged (`default-src 'self'; connect-src 'self'`; no inline scripts or styles; no `blob:` or `data:`). The private look editor runs only from a small local server on 127.0.0.1 that is never deployed. That server sends its own, slightly wider policy for the editor only: inline styles (the settings panel sets some), and `data:`/`blob:` for fonts and images it previews. It still allows no other address.  Nothing is added to the public policy.

Fonts are self-hosted so no visitor's address is sent to a font service. Each file in the Fournee library records where it was originally fetched from (`source.json` beside it).

Design meaning: the site's own code is Apache-2.0; the combined `app.js` contains MIT code, so `app.js.LEGAL.txt` (the three.js notice) is shipped next to it and `NOTICE` lists everything.

## L6. Sample data

See `samples/SOURCES.md`. The sample brain comes from a CC0 public dataset (OpenNeuro ds000030); the sample stone is generated here (CC0). No private scan or report is used.

## L7. Medical framing

This tool changes the shape of 3D models. Models may be made from medical scans, but the tool never reads a scan, a diagnosis, a report or a patient detail, and it has no medical function.

- It is not a medical device and makes no claim to diagnose, monitor, treat or prevent anything. Every page and the README carry this exact line: "For education and display only. Not a medical device. Not for diagnosis or treatment."
- A test checks that line is on every page and in the README, and another scans all shipped text for a list of medical-sounding terms (the list lives in the test, not in shipped text).
- Smoothing and shaving change the geometry on purpose. A smoothed or shaved model must not be used to judge the shape, size or condition of a real organ.
- Privacy by design: files stay in the browser; the saved STL header is fixed text, and no names, dates or IDs are added by this tool. A file you open may carry its own details; check before sharing.
- Not legal advice. If the tool is ever offered as a clinical product, the rules for medical software would need to be checked for each country first.
