"""Merge published datasets into one new dataset version. Issue #65.

The API serves exactly one dataset folder (LANDCHECK_DATASET_DIR). Each ingest writes its own
dataset, so this command copies their layers into a new version that the container can serve,
for example the CEMS flood layers from pilot-pechea/v1 plus the EGMS ground layer:

    python -m landcheck.ingest.merge_datasets \
        --input datasets/pilot-pechea/v1 datasets/galati-ground/v1 \
        --out datasets/pilot-pechea/v2

Every input is loaded with the API loader first, so a broken input stops the run. Layer
metadata, coverage and features are copied unchanged, except that each zone gets the new
dataset_version and each layer keeps its own method_version, which was implied by its old
manifest. Each layer's provenance records the dataset it was copied from, with that manifest's
SHA-256. A layer that was itself copied keeps that earlier record inside the new one, so its
lineage goes back to the dataset that built it. Side files in cells/ are copied as they are, and
so is each layer's full-resolution raster in rasters/ (docs/LAYER_FORMAT.md Section 9), which the
writer checks again. The output must not exist yet: published versions are immutable.

`--replace LAYER_ID` takes a layer that several inputs have from the last of them, and leaves
out the earlier copies with their cells/ side files. Use it when a later input has a newer
version of the layer, for example the Sentinel-1 flood layer with its raster and the #76 legend
(pechea-s1-flood/v3 from #107; the writer refuses v2's raster since #105):

    python -m landcheck.ingest.merge_datasets \
        --input datasets/pilot-pechea/v2 datasets/pechea-s1-flood/v3 \
        --replace flood_s1_pechea_20240914 \
        --out datasets/pilot-pechea/v3
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from landcheck.api.dataset import load_dataset
from landcheck.dataset_files import DatasetWriteError, LayerFiles, write_dataset
from landcheck.ingest.egms_cells import git_commit

COMPUTED = ("feature_count", "output_sha256")


class MergeError(ValueError):
    """The inputs cannot be merged into one dataset."""


def _read(path: Path) -> Any:
    return json.loads(path.read_bytes().decode("utf-8"))


def _layers(root: Path, new_version: str) -> list[LayerFiles]:
    load_dataset(root)  # raises if the input is not a valid dataset
    manifest_bytes = (root / "manifest.json").read_bytes()
    manifest = json.loads(manifest_bytes.decode("utf-8"))
    coverage = {
        f["properties"]["layer_id"]: f["geometry"]
        for f in _read(root / "coverage.geojson")["features"]
    }
    source = {
        "dataset_id": manifest["dataset_id"],
        "dataset_version": manifest["dataset_version"],
        "manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(),
    }
    out = []
    for entry in manifest["layers"]:
        layer_id = entry["layer_id"]
        meta = {k: v for k, v in entry.items() if k not in COMPUTED}
        meta["method_version"] = entry.get("method_version") or manifest["method_version"]
        provenance = entry.get("provenance") or {}
        copied = (
            {**source, "copied_from": provenance["copied_from"]}
            if "copied_from" in provenance
            else source
        )
        meta["provenance"] = {**provenance, "copied_from": copied}
        raster = None
        if "raster" in entry:
            # load_dataset checked the file against this checksum. The writer computes it again.
            raster = (root / "rasters" / f"{layer_id}.tif").read_bytes()
            meta["raster"] = {k: v for k, v in entry["raster"].items() if k != "sha256"}
        features = _read(root / "layers" / f"{layer_id}.geojson")["features"]
        for feature in features:
            feature["properties"]["dataset_version"] = new_version
        out.append(
            LayerFiles(meta=meta, coverage=coverage[layer_id], features=features, raster=raster)
        )
    return out


def merge(
    inputs: list[Path],
    out: Path,
    *,
    created_at: datetime | None = None,
    code_commit: str | None = None,
    replace: list[str] | None = None,
) -> list[str]:
    """Write the merged dataset to out and return its layer ids. A layer in replace comes from
    the last input that has it, and its earlier copies are left out with their cells/ files."""
    replace = set(replace or [])
    if len(inputs) < 2:
        raise MergeError("give at least two input datasets")
    if out.exists():
        raise MergeError(f"{out} already exists. Write a new dataset version instead.")
    manifests = [_read(root / "manifest.json") for root in inputs]
    if any(m["sample"] for m in manifests):
        raise MergeError("sample datasets cannot be merged into a real one")
    crs = {m["pilot_crs_metric"] for m in manifests}
    if len(crs) != 1:
        raise MergeError(f"inputs use different metric CRSs: {sorted(crs)}")

    per_input = [_layers(root, out.name) for root in inputs]
    # For each replaced layer, the inputs whose copy is left out: all but the last that has it.
    dropped: dict[str, set[int]] = {}
    for layer_id in sorted(replace):
        having = [
            i for i, ls in enumerate(per_input) if any(x.meta["layer_id"] == layer_id for x in ls)
        ]
        if len(having) < 2:
            raise MergeError(
                f"{layer_id} is in {len(having)} input(s); --replace needs at least two"
            )
        dropped[layer_id] = set(having[:-1])
    layers = [
        layer
        for i, ls in enumerate(per_input)
        for layer in ls
        if i not in dropped.get(layer.meta["layer_id"], ())
    ]
    ids = [layer.meta["layer_id"] for layer in layers]
    dupes = sorted({i for i in ids if ids.count(i) > 1})
    if dupes:
        raise MergeError(f"layer ids appear in more than one input: {dupes}")
    # A layer's per-cell table is exactly cells/<layer_id>.csv (LAYER_FORMAT Section 1). It is
    # left out of the inputs whose copy of the layer is.
    dropped_files = {(i, f"{lid}.csv") for lid, idx in dropped.items() for i in idx}
    sidecars = [
        p
        for i, root in enumerate(inputs)
        for p in sorted((root / "cells").glob("*"))
        if (i, p.name) not in dropped_files
    ]
    names = [p.name for p in sidecars]
    if len(set(names)) != len(names):
        raise MergeError("two inputs have a cells/ file with the same name")

    manifest = {
        "dataset_id": out.parent.name,
        "dataset_version": out.name,
        "method_version": manifests[0]["method_version"],
        "sample": False,
        "created_at": (created_at or datetime.now(timezone.utc)).isoformat(timespec="seconds"),
        "code_commit": code_commit or git_commit(),
        "pilot_crs_metric": crs.pop(),
    }
    try:
        write_dataset(out, manifest, layers)
        for path in sidecars:
            (out / "cells").mkdir(exist_ok=True)
            shutil.copyfile(path, out / "cells" / path.name)
        load_dataset(out)  # the API must accept what we wrote
    except Exception:
        shutil.rmtree(out, ignore_errors=True)
        raise
    return ids


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--input", nargs="+", type=Path, required=True, help="dataset folders")
    p.add_argument("--out", type=Path, required=True, help="new folder, e.g. datasets/x/v2")
    p.add_argument("--code-commit", help="override the git commit recorded in the manifest")
    p.add_argument(
        "--replace",
        nargs="+",
        default=[],
        metavar="LAYER_ID",
        help="layers to take from the last input that has them",
    )
    args = p.parse_args(argv)
    try:
        ids = merge(args.input, args.out, code_commit=args.code_commit, replace=args.replace)
    except (MergeError, DatasetWriteError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    print(f"wrote {args.out} with {len(ids)} layers:")
    for layer_id in ids:
        print(f"  {layer_id}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
