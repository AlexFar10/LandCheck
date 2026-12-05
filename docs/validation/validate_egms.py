"""Check the ground stability layer (EGMS Ortho vertical, Galați city) against its sources.

Issue #51 (LC-22), PRD Section 18.3, applied to the ground layer in datasets/pilot-pechea/v2.

Checks without any download (run from the repository root):
  A. Internal: each zone's measurement equals the median in the layer's cells file, every zone
     has at least min_points points, and the counts in the manifest add up.
  B. Second source: the Pechea EGMS extract in datasets/pilot-pechea/ground/ was cut from the
     same EGMS tiles by a different ingest (landcheck/ingest/egms.py). Where it overlaps the
     Galați layer, the per-cell point count and median are recomputed from it and compared.
     That extract rounds velocities to 0.1 mm/year, so medians may differ by up to 0.05.
  C. API: the API returns the dataset values for 10 random zones (seed below).

With --raw (the original EGMS_L3_*_U_2020_2025_1.csv tiles from egms.land.copernicus.eu):
  D. The SHA-256 of each tile equals the one recorded in the layer provenance.
  E. For 10 random zones plus the demo cell E580800_N5031800, the point count, median, min
     and max are recomputed from the original tiles, with this script's own reader, and must
     match exactly (to 0.01 mm/year). The demo point 40WKPSGf2W must have the velocity and
     cell recorded in the layer provenance. The tiles can be the .csv files or the .zip
     downloads; the SHA-256 is that of the .csv, as recorded at ingest.

    python docs/validation/validate_egms.py --out docs/validation/egms_v2.json
    python docs/validation/validate_egms.py --raw data/egms/galati --out docs/validation/egms_v2.json

Exit code 1 if any check fails.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import sys
import zipfile
from contextlib import contextmanager
from pathlib import Path

import numpy as np
import pandas as pd
from pyproj import Transformer

DS = Path("datasets/pilot-pechea/v2")
LAYER = "ground_egms_ortho_vertical_2020_2025"
PECHEA_CSV = Path("datasets/pilot-pechea/ground/egms_ortho_pechea_2020_2025.csv")
SEED = 20261205
SAMPLE = 10
# Quoted in docs/DEMO_WALKTHROUGH.md step 8 and PRD Section 7: always checked with --raw.
DEMO_CELLS = ("E580800_N5031800",)
DEMO_PID = "40WKPSGf2W"  # the fast-sinking point in that cell, -17.4 mm/year
CELL = 200
ROUNDING_TOL = 0.05 + 1e-9  # the Pechea extract has 0.1 mm/year velocities
EXACT_TOL = 0.005 + 1e-9  # the layer rounds medians to 0.01 mm/year
TO_UTM = Transformer.from_crs("EPSG:3035", "EPSG:32635", always_xy=True)


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def find_tile(folder: Path, csv_name: str) -> Path | None:
    """The tile as the unpacked .csv, or as the .zip download that holds it."""
    for p in (folder / csv_name, folder / (Path(csv_name).stem + ".zip")):
        if p.exists():
            return p
    return None


@contextmanager
def open_tile(path: Path, csv_name: str):
    if path.suffix == ".zip":
        with zipfile.ZipFile(path) as zf, zf.open(csv_name) as f:
            yield f
    else:
        with path.open("rb") as f:
            yield f


def cell_ids(easting: np.ndarray, northing: np.ndarray) -> list[str]:
    x, y = TO_UTM.transform(easting, northing)
    cx = (np.floor(np.asarray(x) / CELL) * CELL).astype(np.int64)
    cy = (np.floor(np.asarray(y) / CELL) * CELL).astype(np.int64)
    return [f"E{a}_N{b}" for a, b in zip(cx, cy)]


def per_cell(points: pd.DataFrame, velocity: str) -> pd.DataFrame:
    g = points.groupby("cell_id")[velocity]
    return pd.DataFrame(
        {"points": g.size(), "median": g.median(), "min": g.min(), "max": g.max()}
    )


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "--raw", type=Path, help="folder with the original EGMS U tiles (.csv)"
    )
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()

    manifest = json.loads((DS / "manifest.json").read_text())
    info = next(x for x in manifest["layers"] if x["layer_id"] == LAYER)
    prov = info["provenance"]
    min_points = prov.get("min_points") or 2
    zones = json.loads((DS / "layers" / f"{LAYER}.geojson").read_text())["features"]
    layer = {f["id"].split("-", 1)[1]: f["properties"] for f in zones}
    cells = pd.read_csv(DS / prov["cells_file"]).set_index("cell_id")
    report: dict = {"dataset": str(DS), "layer_id": LAYER, "seed": SEED}
    ok = True

    # A. Internal consistency
    in_layer = cells[cells["in_layer"] == 1]
    a_bad = [
        c
        for c, p in layer.items()
        if c not in in_layer.index
        or abs(p["measurement"] - in_layer.at[c, "median_mean_velocity_mm_yr"])
        > EXACT_TOL
        or in_layer.at[c, "points"] < min_points
    ]
    a = {
        "zones": len(layer),
        "manifest_feature_count": info["feature_count"],
        "cells_with_points": len(cells),
        "cells_below_min_points": int((cells["in_layer"] == 0).sum()),
        "manifest_cells_below_min_points": prov["cells_below_min_points"],
        "cells_file_sha256_ok": sha256(DS / prov["cells_file"])
        == prov["cells_file_sha256"],
        "mismatches": a_bad[:20],
        "all_observed": all(p["coverage_status"] == "observed" for p in layer.values()),
        "classification_all_null": all(
            p["classification"] is None for p in layer.values()
        ),
    }
    a["pass"] = (
        not a_bad
        and a["zones"] == a["manifest_feature_count"] == len(in_layer)
        and a["cells_below_min_points"] == a["manifest_cells_below_min_points"]
        and a["cells_file_sha256_ok"]
        and a["all_observed"]
        and a["classification_all_null"]
    )
    report["A_internal"] = a
    ok &= a["pass"]

    # B. Second source: the Pechea extract, on cells it covers completely
    pe = pd.read_csv(PECHEA_CSV, dtype={"pid": str})
    pe["cell_id"] = cell_ids(
        pe["easting"].to_numpy(float), pe["northing"].to_numpy(float)
    )
    pstats = per_cell(pe, "up_mm_yr")
    common = sorted(set(pstats.index) & set(cells.index))
    # Cells cut by the Pechea extract's edge have fewer points there: keep only complete ones.
    full = [c for c in common if pstats.at[c, "points"] == cells.at[c, "points"]]
    rows, b_bad = [], []
    for c in full:
        d = pstats.at[c, "median"] - cells.at[c, "median_mean_velocity_mm_yr"]
        rows.append(abs(d))
        if abs(d) > ROUNDING_TOL:
            b_bad.append(
                {
                    "cell": c,
                    "pechea_median": float(pstats.at[c, "median"]),
                    "layer_median": float(cells.at[c, "median_mean_velocity_mm_yr"]),
                }
            )
    rng = random.Random(SEED)
    shown = rng.sample(
        [c for c in full if c in layer],
        min(SAMPLE, len([c for c in full if c in layer])),
    )
    b = {
        "cells_in_both": len(common),
        "cells_compared_complete": len(full),
        "cells_cut_by_extract_edge": len(common) - len(full),
        "max_abs_difference_mm_yr": round(max(rows), 3) if rows else None,
        "tolerance_mm_yr": 0.05,
        "mismatches": b_bad[:20],
        "sample": [
            {
                "cell": c,
                "points": int(cells.at[c, "points"]),
                "layer_mm_yr": float(layer[c]["measurement"]),
                "pechea_extract_mm_yr": round(float(pstats.at[c, "median"]), 3),
            }
            for c in shown
        ],
    }
    b["pass"] = bool(full) and not b_bad
    report["B_second_source"] = b
    ok &= b["pass"]

    # C. API returns the dataset values
    os.environ["LANDCHECK_DATASET_DIR"] = str(DS.resolve())
    from fastapi.testclient import TestClient

    from landcheck.api.main import create_app

    api = TestClient(create_app())
    picks = random.Random(SEED + 1).sample(sorted(layer), SAMPLE)
    c_bad = []
    for c in picks:
        r = api.get(f"/api/v1/zones/{LAYER}-{c}")
        body = r.json() if r.status_code == 200 else {}
        props = body.get("properties", body)
        for k in (
            "measurement",
            "unit",
            "classification",
            "observation_date",
            "coverage_status",
            "method_version",
            "source_name",
            "source_url",
        ):
            if k not in props or props[k] != layer[c][k]:
                c_bad.append({"cell": c, "field": k, "status": r.status_code})
    report["C_api"] = {"zones": picks, "mismatches": c_bad, "pass": not c_bad}
    ok &= not c_bad

    # D and E. Original tiles
    if args.raw:
        d, frames = {}, []
        for inp in prov["inputs"]:
            name, want = inp["file"], inp["file_sha256"]
            src = find_tile(args.raw, name)
            got = None
            if src is not None:
                h = hashlib.sha256()
                with open_tile(src, name) as f:
                    for chunk in iter(lambda: f.read(1 << 20), b""):
                        h.update(chunk)
                got = h.hexdigest()
                with open_tile(src, name) as f:
                    frames.append(
                        pd.read_csv(
                            f,
                            usecols=["pid", "easting", "northing", "mean_velocity"],
                            dtype={"pid": str},
                        )
                    )
            d[name] = {
                "found": str(src.name) if src else None,
                "expected": want,
                "actual": got,
                "pass": got == want,
            }
        report["D_tile_sha256"] = d
        ok &= all(v["pass"] for v in d.values())
        if frames:
            raw = pd.concat(frames, ignore_index=True).drop_duplicates("pid")
            raw["cell_id"] = cell_ids(
                raw["easting"].to_numpy(float), raw["northing"].to_numpy(float)
            )
            pid_rows = raw[raw["pid"] == DEMO_PID]
            want_pid = prov.get("pid_check", {})
            pid = {
                "pid": DEMO_PID,
                "found": len(pid_rows) == 1,
                "cell_raw": pid_rows["cell_id"].iloc[0] if len(pid_rows) else None,
                "mean_velocity_raw": float(pid_rows["mean_velocity"].iloc[0])
                if len(pid_rows)
                else None,
                "cell_recorded": want_pid.get("cell_id"),
                "mean_velocity_recorded": want_pid.get("mean_velocity_mm_yr"),
            }
            pid["pass"] = (
                pid["found"]
                and pid["cell_raw"] == pid["cell_recorded"]
                and abs(pid["mean_velocity_raw"] - pid["mean_velocity_recorded"])
                <= EXACT_TOL
            )
            report["E_demo_point"] = pid
            ok &= pid["pass"]
            raw = raw[raw["cell_id"].isin(set(cells.index))]
            rstats = per_cell(raw, "mean_velocity")
            picks = random.Random(SEED + 2).sample(sorted(layer), SAMPLE)
            picks += [c for c in DEMO_CELLS if c not in picks]
            e_rows, e_bad = [], []
            for c in picks:
                row = {
                    "cell": c,
                    "demo": c in DEMO_CELLS,
                    "points_layer": int(cells.at[c, "points"]),
                    "points_raw": int(rstats.at[c, "points"])
                    if c in rstats.index
                    else 0,
                    "median_layer": float(layer[c]["measurement"]),
                    "median_raw": round(float(rstats.at[c, "median"]), 3)
                    if c in rstats.index
                    else None,
                }
                good = (
                    c in rstats.index
                    and row["points_raw"] == row["points_layer"]
                    and abs(rstats.at[c, "median"] - row["median_layer"]) <= EXACT_TOL
                    and abs(
                        rstats.at[c, "min"] - cells.at[c, "min_mean_velocity_mm_yr"]
                    )
                    <= EXACT_TOL
                    and abs(
                        rstats.at[c, "max"] - cells.at[c, "max_mean_velocity_mm_yr"]
                    )
                    <= EXACT_TOL
                )
                row["pass"] = bool(good)
                e_rows.append(row)
                if not good:
                    e_bad.append(c)
            report["E_raw_sample"] = {"rows": e_rows, "pass": not e_bad}
            ok &= not e_bad
    else:
        report["D_tile_sha256"] = report["E_raw_sample"] = "not run (no --raw)"
        report["E_demo_point"] = "not run (no --raw)"

    report["pass"] = bool(ok)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    for k, v in report.items():
        if isinstance(v, dict) and "pass" in v:
            print(f"{k}: {'PASS' if v['pass'] else 'FAIL'}")
        elif isinstance(v, dict) and k == "D_tile_sha256":
            for name, r in v.items():
                print(f"D {name}: {'PASS' if r['pass'] else 'FAIL'}")
    print("OVERALL:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
