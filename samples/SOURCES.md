# Sample sources

Checked 2026-12-20. For education and display only. Not a medical device. Not for diagnosis or treatment.

## sample-brain.stl

| Field | Value |
|---|---|
| What | A brain surface (one watertight body, 361,774 triangles, 18 MB, millimetres) |
| Made from | The Phase 0 whole-brain surface, itself built from a public test scan by the Disc to Brain page |
| Scan | OpenNeuro ds000030 (UCLA Consortium for Neuropsychiatric Phenomics LA5c Study), sub-10159, `anat/sub-10159_T1w.nii.gz`. Version 1.0.0, DOI 10.18112/openneuro.ds000030.v1.0.0, https://openneuro.org/datasets/ds000030 |
| Licence | CC0 (`"License": "CC0"` in the dataset's dataset_description.json and OpenNeuro's metadata). Defaced by the dataset (FreeSurfer mri_deface). |
| Citation | Poldrack et al. 2016, Sci Data 3:160110, https://www.nature.com/articles/sdata2016110 (the dataset asks for it) |
| Processing | Phase 0 surface: 1,583,992 triangles, 79 MB. Direct triangle reduction broke it into non-watertight pieces, so `tools/make_sample_brain.py` re-meshes it: fill the inside at 1 mm, smooth lightly (sigma 0.8 voxel), marching cubes at the level that keeps the volume. Result: volume within 0.01% of the Phase 0 surface, bounding box shrunk by under 1 mm on each side, one watertight body. |
| Size note | 18 MB, under the 25 MB limit for keeping a sample in git. The 79 MB original is not in this repository. |
| Not used | No private scan, no report, nothing from Ezra's own data. |

## sample-stone.stl

A made-up shape: a 60 mm lumpy stone with a ledge, 81,920 triangles, watertight, made from nothing by `scripts/make-sample-shape.mjs` (a sphere pushed in and out by a few fixed waves). No scan and no third-party mesh. Released under CC0 1.0.

## Why not the Stanford bunny

It was the suggested second sample. Its npm copy is labelled "Public Domain" by the person who packaged it, but the Stanford 3D Scanning Repository publishes it under its own terms (credit requested, other conditions on that page), and that page could not be reached from the build machine to confirm them. A made-up stone avoids the question. The bunny can be added later once its terms are confirmed.
