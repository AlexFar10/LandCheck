"""Compare the summer-vegetation classes with ESA WorldCover 2021 (issue #28, criterion 3).

    python docs/landuse/worldcover_compare.py \
        --worldcover data/worldcover/ESA_WorldCover_10m_2021_v200_N45E027_Map.tif \
        --dataset datasets/pilot-pechea-landuse/v1 --year 2021 \
        --out docs/landuse/worldcover_2021_comparison.md

WorldCover 2021 v200: https://esa-worldcover.org (CC BY 4.0). Tile N45E027 covers Pechea.
data/ is gitignored, so the tile is not committed.

For each zone of the year's layer, the WorldCover class that covers most of the cell (by pixel
centre, 10 m) is taken. The report gives, for each WorldCover class, how its cells split over our
classes. It is an agreement check between two products, not a validation against ground truth.
"""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import pandas as pd
import rasterio
from pyproj import Transformer

from landcheck.grid import load_grid

WORLDCOVER = {10: "Tree cover", 20: "Shrubland", 30: "Grassland", 40: "Cropland",
              50: "Built-up", 60: "Bare / sparse vegetation", 70: "Snow and ice",
              80: "Permanent water", 90: "Herbaceous wetland", 95: "Mangroves",
              100: "Moss and lichen"}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--worldcover", type=Path, required=True)
    ap.add_argument("--dataset", type=Path, required=True)
    ap.add_argument("--year", type=int, default=2021)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()

    grid = load_grid()
    layer_id = f"landuse_ndvi_summer_{a.year}_v1"
    zones = json.loads((a.dataset / "layers" / f"{layer_id}.geojson").read_text())["features"]
    ours = {z["id"].removeprefix(layer_id + "-"): z["properties"]["classification"] for z in zones}

    with rasterio.open(a.worldcover) as src:
        if src.crs.to_epsg() != 4326:
            raise SystemExit(f"expected WorldCover in EPSG:4326, got {src.crs}")
        to_wgs = Transformer.from_crs(grid.crs, "EPSG:4326", always_xy=True)
        xs, ys = zip(*(grid.cell_origin(c) for c in ours))
        lon0, lat0 = to_wgs.transform(min(xs), min(ys))
        lon1, lat1 = to_wgs.transform(max(xs) + grid.cell_size_m, max(ys) + grid.cell_size_m)
        win = rasterio.windows.from_bounds(lon0 - 0.01, lat0 - 0.01, lon1 + 0.01, lat1 + 0.01,
                                           src.transform).round_offsets().round_lengths()
        wc = src.read(1, window=win)
        t = src.window_transform(win)
    rows, cols = np.indices(wc.shape)
    lon = t.c + (cols + 0.5) * t.a
    lat = t.f + (rows + 0.5) * t.e
    to_utm = Transformer.from_crs("EPSG:4326", grid.crs, always_xy=True)
    x, y = to_utm.transform(lon.ravel(), lat.ravel())
    size = grid.cell_size_m
    cx = (np.floor(np.asarray(x) / size) * size).astype(np.int64)
    cy = (np.floor(np.asarray(y) / size) * size).astype(np.int64)
    df = pd.DataFrame({"cx": cx, "cy": cy, "wc": wc.ravel().astype(int)})
    df = df[df["wc"] > 0]
    counts = df.groupby(["cx", "cy", "wc"]).size().reset_index(name="n")
    top = counts.sort_values("n", ascending=False).drop_duplicates(["cx", "cy"])
    votes = {f"E{i}_N{j}": int(v) for i, j, v in zip(top["cx"], top["cy"], top["wc"])}
    votes = {cid: v for cid, v in votes.items() if cid in ours}

    table: dict[str, Counter] = defaultdict(Counter)
    for cid, v in votes.items():
        table[WORLDCOVER.get(v, "Other")][ours[cid]] += 1
    our_classes = sorted({c for c in ours.values()})
    lines = [f"# Summer vegetation {a.year} vs ESA WorldCover 2021", "",
             f"Cells compared: {len(votes)} of {len(ours)} in `{layer_id}`. Each cell gets the "
             "WorldCover class that covers most of it. Shares are per row.", "",
             "| WorldCover class | Cells | " + " | ".join(our_classes) + " |",
             "|---|---:|" + "---:|" * len(our_classes)]
    for wc_class, cnt in sorted(table.items(), key=lambda kv: -sum(kv[1].values())):
        n = sum(cnt.values())
        shares = " | ".join(f"{100 * cnt[c] / n:.0f}%" for c in our_classes)
        lines.append(f"| {wc_class} | {n} | {shares} |")
    lines += ["", "Agreement between two products, not a validation against ground truth. "
              "WorldCover 2021 is a year-round classification at 10 m; ours is one summer value."]
    a.out.write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
