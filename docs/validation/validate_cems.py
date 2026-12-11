"""PRD 18.3 checks 1-5 and 7 for datasets/pilot-pechea/v1 (issue #51, LC-22).

Run from the repo root (dev branch), with the three CEMS ZIPs in data/raw/cems/:
    pip install -e ".[dev,ingest]"
    python validate_cems.py --raw data/raw/cems --out docs/validation/cems_v1.json

Checks 1-4 and 7 need nothing but the repo; check 5 needs the original ZIPs.
Fails loudly: any mismatch makes the exit code 1.
"""
from __future__ import annotations

import argparse, hashlib, json, random, sys, tempfile, zipfile
from pathlib import Path

import geopandas as gpd
import shapely

DS = Path("datasets/pilot-pechea/v1")
SEED = 20261202
# Ingest snaps coordinates to 1e-6 deg (~0.1 m, landcheck/ingest/cems.py GRID), so small
# polygons cannot match the source exactly. 0.99 = at most 1% of a polygon moved by rounding.
IOU_MIN = 0.99
PINS = {  # PRD 7.2 / 7.3
    "flood_emsr758_aoi03_fep_v1": ("EMSR758_AOI03_FEP_PRODUCT_v1.zip",
        "95e81d5839d3fd8b24ebb68651bc7f3b349168ac04847204a8e3dadc36df133b", 108, 1078.6),
    "flood_emsr758_aoi03_del_v1": ("EMSR758_AOI03_DEL_PRODUCT_v1.zip",
        "8cb85940a59291147b11dbe9dfd5be75c37d37e1c061c1832a531cb543d7642e", 131, 866.7),
    "flood_emsr758_aoi03_monit01_v1": ("EMSR758_AOI03_DEL_MONIT01_v1.zip",
        "c5f662293b7cfb977504bf84335c25218e65b4786e78baed4bd1444a3b6e1eb5", 237, 427.4),
}


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def source_events(zip_path: Path) -> gpd.GeoDataFrame:
    with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(zip_path) as z:
        z.extractall(tmp)
        shp = sorted(Path(tmp).rglob("*_observedEventA_*.shp"))
        if len(shp) != 1:
            raise SystemExit(f"{zip_path.name}: expected 1 observedEventA shapefile, got {len(shp)}")
        return gpd.read_file(shp[0]).to_crs(4326)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", type=Path, help="folder with the three CEMS ZIPs (for checks 1 and 5)")
    ap.add_argument("--out", type=Path, default=Path("docs/validation/cems_v1.json"))
    a = ap.parse_args()

    manifest = json.loads((DS / "manifest.json").read_text())
    by_id = {l["layer_id"]: l for l in manifest["layers"]}
    rng = random.Random(SEED)
    report: dict = {"seed": SEED, "dataset_version": manifest["dataset_version"],
                    "code_commit": manifest.get("code_commit"), "layers": {}}
    failures: list[str] = []

    from fastapi.testclient import TestClient  # check 7
    import os
    os.environ["LANDCHECK_DATASET_DIR"] = str(DS.resolve())
    from landcheck.api.main import create_app
    api = TestClient(create_app())

    for lid, (pkg, pin_sha, n_expected, ha_expected) in PINS.items():
        r: dict = {}
        g = gpd.read_file(DS / "layers" / f"{lid}.geojson")
        fc = json.loads((DS / "layers" / f"{lid}.geojson").read_text())
        m = by_id[lid]

        # 1. checksums (manifest pin, and the real file if --raw is given)
        r["1_manifest_sha_matches_prd"] = m["source_package_sha256"] == pin_sha
        if a.raw:
            r["1_zip_sha_matches_prd"] = sha256(a.raw / pkg) == pin_sha
        # 2. feature counts
        r["2_feature_count"] = [len(g), n_expected]
        # 3. areas in EPSG:32635 and repair change
        ha = g.to_crs(32635).area.sum() / 1e4
        before, after = m["area_ha_before_repair"], m["area_ha_after_repair"]
        r["3_area_ha"] = round(ha, 1)
        r["3_repair_change_pct"] = round(abs(after - before) / before * 100, 4)
        # 4. validity and WGS84 bounds
        x0, y0, x1, y1 = g.total_bounds
        r["4_all_valid"] = bool(g.is_valid.all())
        r["4_in_wgs84_bounds"] = bool(-180 <= x0 <= x1 <= 180 and -90 <= y0 <= y1 <= 90)

        sample = rng.sample(fc["features"], 10)
        r["sample_ids"] = [f["id"] for f in sample]
        # 7. API returns the same values as the dataset for the sample
        api_bad = []
        for f in sample:
            resp = api.get(f"/api/v1/zones/{f['id']}")
            props = resp.json().get("properties", {}) if resp.status_code == 200 else None
            # every dataset property must be present in the API response, with the same value
            if props is None or any(k not in props or props[k] != v for k, v in f["properties"].items()):
                api_bad.append(f["id"])
        r["7_api_mismatches"] = api_bad

        # 5. sample vs the original product: best-overlap source polygon, IoU and area difference
        if a.raw:
            src = source_events(a.raw / pkg)
            rows = []
            for f in sample:
                geom = shapely.geometry.shape(f["geometry"])
                cand = src[src.intersects(geom)]
                if cand.empty:
                    rows.append({"id": f["id"], "iou": 0.0}); continue
                best = max(cand.geometry, key=lambda s: shapely.make_valid(s).intersection(geom).area)
                best = shapely.make_valid(best)
                iou = best.intersection(geom).area / best.union(geom).area
                rows.append({"id": f["id"], "iou": round(iou, 4)})
            r["5_sample_vs_source"] = rows

        ok = (r["1_manifest_sha_matches_prd"] and r.get("1_zip_sha_matches_prd", True)
              and r["2_feature_count"][0] == n_expected and abs(ha - ha_expected) < 0.1
              and r["3_repair_change_pct"] <= 0.1 and r["4_all_valid"] and r["4_in_wgs84_bounds"]
              and not api_bad and all(x["iou"] >= IOU_MIN for x in r.get("5_sample_vs_source", [])))
        r["pass"] = bool(ok)
        if not ok:
            failures.append(lid)
        report["layers"][lid] = r
        print(lid, "PASS" if ok else "FAIL")

    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(report, indent=2) + "\n")
    print("written", a.out)
    if not a.raw:
        print("Checks 1 (ZIP) and 5 were skipped: pass --raw with the CEMS ZIPs.")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
