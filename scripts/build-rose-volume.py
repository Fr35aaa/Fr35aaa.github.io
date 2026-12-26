"""Bake MIT FormFlux rose surfaces into a WebGL2 distance/material volume.

Usage: python scripts/build-rose-volume.py /path/to/formflux
Requires NumPy, SciPy and FormFlux's import dependencies. Original sources are
not modified. Volume order is z/y/x, matching WebGL texImage3D.
"""
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
from episodes.rose import Rose

shape = (128, 192, 128)
low = np.array([-1.3, -2.1, -1.3])
high = np.array([1.3, 1.2, 1.3])
pose = Rose().pose(11.0)
points = np.concatenate([p.reshape(-1, 3) for p in pose.values()])
materials = np.concatenate([
    np.full(p.size // 3, 0 if name == 'petals' else 255, dtype=np.uint8)
    for name, p in pose.items()
])
tree = cKDTree(points)
axes = [np.linspace(a, b, n) for a, b, n in zip(low, high, shape)]
out = np.empty((shape[2], shape[1], shape[0], 2), dtype=np.uint8)
# A thin shell preserves the original petal surfaces, rather than filling the
# bloom with a sphere. Distances are sampled from the original dense surfaces.
for z, value in enumerate(axes[2]):
    y, x = np.meshgrid(axes[1], axes[0], indexing='ij')
    query = np.column_stack([x.ravel(), y.ravel(), np.full(x.size, value)])
    distance, index = tree.query(query, workers=-1)
    signed = distance - 0.018
    out[z, :, :, 0] = np.rint(np.clip((signed + 0.04) / 0.70, 0, 1) * 255).astype(np.uint8).reshape(x.shape)
    out[z, :, :, 1] = materials[index].reshape(x.shape)
target = Path(__file__).resolve().parents[1] / 'deadlyrose' / 'rose-volume.bin'
target.parent.mkdir(parents=True, exist_ok=True)
target.write_bytes(out.tobytes())
print(f'{target}: {out.nbytes:,} bytes, {len(points):,} original surface samples')