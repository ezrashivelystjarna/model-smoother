# SPDX-License-Identifier: Apache-2.0
# Makes samples/sample-brain.stl from the Phase 0 brain surface (built from the CC0 public test scan, see samples/SOURCES.md).
# The original has about 1.58 million triangles (79 MB). Direct mesh decimation broke it into non-watertight pieces, so this
# re-meshes it instead: fill the inside at 1 mm, smooth very lightly (sigma 0.8 voxel), run marching cubes at the level that
# keeps the volume exactly, and keep one watertight body (about 360,000 triangles, 18 MB).
# Needs trimesh, numpy, scipy, scikit-image (tools/requirements-sample.txt). Usage:
#   python tools/make_sample_brain.py <phase0-brain.stl> samples/sample-brain.stl
import sys
import numpy as np
import trimesh
from scipy import ndimage as ndi
from skimage.measure import marching_cubes

src, dst = sys.argv[1], sys.argv[2]
m = trimesh.load(src, process=True)
assert m.is_watertight, "input must be watertight"
vox = m.voxelized(1.0)
filled = ndi.binary_fill_holes(np.pad(vox.matrix, 4))
a = ndi.gaussian_filter(filled.astype(np.float32), 0.8)

def build(level):
    v, f, _, _ = marching_cubes(a, level)
    return trimesh.Trimesh((v - 4) + vox.translation, f[:, ::-1], process=True)

lo, hi = 0.4, 0.98
for _ in range(12):                       # find the level that keeps the volume
    mid = (lo + hi) / 2
    if build(mid).volume > m.volume: lo = mid
    else: hi = mid
out = build(mid)
bodies = out.split(only_watertight=False)
assert len(bodies) == 1 and out.is_watertight and out.volume > 0, (len(bodies), out.is_watertight)
print("faces", len(m.faces), "->", len(out.faces), "volume change %", round(100 * (out.volume - m.volume) / m.volume, 3),
      "bounds", np.round(out.bounds, 2).tolist())
out.export(dst)   # binary STL
