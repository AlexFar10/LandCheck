"""PRD 18.3 check 6: draw 3 features per layer over the original CEMS polygon (issue #51).

Run from the repo root after validate_cems.py:
    pip install matplotlib
    python visual_check.py --raw data/raw/cems
Writes docs/validation/visual/<layer>_<n>.png. Blue fill = Land Check, red line = CEMS original.
"""
from __future__ import annotations

import argparse, json, random
from pathlib import Path

import geopandas as gpd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import shapely

from validate_cems import DS, PINS, source_events

SEED_VISUAL = 3


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=Path("docs/validation/visual"))
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    rng = random.Random(SEED_VISUAL)
    chosen = {}
    for lid, (pkg, *_rest) in PINS.items():
        fc = json.loads((DS / "layers" / f"{lid}.geojson").read_text())
        # the 3 largest-but-one features are easier to see; pick from the top half by area
        feats = sorted(fc["features"], key=lambda f: shapely.geometry.shape(f["geometry"]).area,
                       reverse=True)[: len(fc["features"]) // 2]
        picks = rng.sample(feats, 3)
        chosen[lid] = [f["id"] for f in picks]
        src = source_events(a.raw / pkg).to_crs(32635)
        for n, f in enumerate(picks, 1):
            ours = gpd.GeoSeries([shapely.geometry.shape(f["geometry"])], crs=4326).to_crs(32635)
            box = ours.buffer(150).total_bounds
            fig, ax = plt.subplots(figsize=(6, 6))
            ours.plot(ax=ax, color="#3b82f6", alpha=0.5)
            src.cx[box[0]:box[2], box[1]:box[3]].boundary.plot(ax=ax, color="red", linewidth=1)
            ax.set_xlim(box[0], box[2]); ax.set_ylim(box[1], box[3])
            ax.set_title(f"{f['id']}\nblue = Land Check, red = CEMS original", fontsize=8)
            ax.set_axis_off()
            p = a.out / f"{lid}_{n}.png"
            fig.savefig(p, dpi=120, bbox_inches="tight"); plt.close(fig)
            print("written", p)
    (a.out / "chosen.json").write_text(json.dumps({"seed": SEED_VISUAL, "features": chosen}, indent=2))


if __name__ == "__main__":
    main()
