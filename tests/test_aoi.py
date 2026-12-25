"""The pinned county outline and the cells it keeps (landcheck/ingest/aoi.py)."""

import json

import geopandas as gpd
import pytest
from shapely.geometry import box, mapping

from landcheck.grid import load_grid
from landcheck.ingest.aoi import (
    COUNTY_UATS,
    build,
    cells_in_aoi,
    display_name,
    load_aoi,
    unit_kind,
)
from landcheck.ingest.cems import METRIC_CRS, IngestError

GRID = load_grid()
X0, Y0 = 560000, 5050000  # a cell corner inside the grid extent


def wgs84(geom):
    return gpd.GeoSeries([geom], crs=METRIC_CRS).to_crs("EPSG:4326").iloc[0]


def outline_file(tmp_path, geom, **changes):
    properties = {
        "aoi_id": "test-aoi", "name": "Test", "source_name": "test", "source_version": "v0",
        "source_url": "https://example.org", "licence": "CC BY 4.0", "attribution": "test",
        "raw_sha256": "0" * 64, **changes,
    }
    feature = {"type": "Feature", "geometry": mapping(wgs84(geom)), "properties": properties}
    path = tmp_path / "aoi.geojson"
    path.write_text(json.dumps({"type": "FeatureCollection", "features": [feature]}), "utf-8")
    return path


def test_a_cell_is_kept_when_half_of_it_is_inside(tmp_path):
    # Three cells in a row: fully inside, just over half, just under half.
    outline = box(X0, Y0, X0 + 200, Y0 + 200).union(
        box(X0 + 200, Y0, X0 + 200 + 101, Y0 + 200)
    ).union(box(X0 + 400, Y0, X0 + 400 + 99, Y0 + 200))
    aoi = load_aoi(outline_file(tmp_path, outline))
    assert cells_in_aoi(GRID, aoi) == [f"E{X0}_N{Y0}", f"E{X0 + 200}_N{Y0}"]


def test_cells_keep_the_grid_row_order(tmp_path):
    aoi = load_aoi(outline_file(tmp_path, box(X0, Y0, X0 + 600, Y0 + 400)))
    cells = cells_in_aoi(GRID, aoi)
    assert cells == list(GRID.cells_in_bbox_m((X0, Y0, X0 + 600, Y0 + 400)))
    assert len(cells) == 6


def test_an_outline_outside_the_grid_is_refused(tmp_path):
    min_x, min_y, *_ = GRID.extent_m
    aoi = load_aoi(outline_file(tmp_path, box(min_x - 500, min_y + 1000, min_x + 500, min_y + 2000)))
    with pytest.raises(IngestError, match="outside the grid"):
        cells_in_aoi(GRID, aoi)


def test_a_missing_property_is_refused(tmp_path):
    path = outline_file(tmp_path, box(X0, Y0, X0 + 200, Y0 + 200), attribution="")
    with pytest.raises(IngestError, match="attribution"):
        load_aoi(path)


def test_several_outlines_are_refused(tmp_path):
    path = outline_file(tmp_path, box(X0, Y0, X0 + 200, Y0 + 200))
    data = json.loads(path.read_text("utf-8"))
    data["features"] *= 2
    path.write_text(json.dumps(data), "utf-8")
    with pytest.raises(IngestError, match="exactly one"):
        load_aoi(path)


def test_the_committed_county_outline():
    aoi = load_aoi()
    # The county register gives 4,464.8 km2 in Stereo 70. In UTM 35N it is 4,461.3 km2.
    assert aoi.metric.area / 1e6 == pytest.approx(4461.3, abs=1)
    cells = cells_in_aoi(GRID, aoi)
    assert len(cells) == 111_513
    assert set(cells_in_aoi(GRID, aoi, min_share=1.0)) < set(cells)


def test_the_committed_administrative_units():
    data = json.loads(COUNTY_UATS.read_text("utf-8"))
    kinds = [f["properties"]["kind"] for f in data["features"]]
    assert (len(kinds), kinds.count("municipality"), kinds.count("town")) == (65, 2, 2)
    names = {f["properties"]["name"] for f in data["features"]}
    assert {"Galați", "Tecuci", "Pechea", "Berești-Meria", "Târgu Bujor"} <= names
    units = gpd.GeoDataFrame.from_features(data["features"], crs="EPSG:4326").to_crs(METRIC_CRS)
    assert units.union_all().symmetric_difference(load_aoi().metric).area / 1e6 < 0.1


def test_names_and_kinds():
    assert display_name("MUNICIPIUL GALAŢI") == "Galați"
    assert display_name("ORAŞ BEREŞTI") == "Berești"
    assert display_name("BEREŞTI-MERIA") == "Berești-Meria"
    assert [unit_kind(n) for n in ("MUNICIPIUL TECUCI", "ORAŞ BEREŞTI", "PECHEA")] == [
        "municipality", "town", "commune",
    ]


def raw_inputs(tmp_path, siruta_rows):
    def unit(code, geom, version=None):
        props = {"nationalCode": code, **({"id_versionId": version} if version else {})}
        return {"type": "Feature", "geometry": mapping(wgs84(geom)), "properties": props}

    county = {"features": [unit("172", box(X0, Y0, X0 + 400, Y0 + 200), "20251113145310")]}
    uats = {"features": [unit("1", box(X0, Y0, X0 + 200, Y0 + 200)),
                         unit("2", box(X0 + 200, Y0, X0 + 400, Y0 + 200))]}
    (tmp_path / "county.geojson").write_text(json.dumps(county), "utf-8")
    (tmp_path / "uats.geojson").write_text(json.dumps(uats), "utf-8")
    header = "SIRUTA;DENLOC;CODP;JUD;SIRSUP;TIP;NIV;MED;REGIUNE;FSJ;NUTS;LAU"
    (tmp_path / "siruta.csv").write_text("\r\n".join([header, *siruta_rows]), "utf-8-sig")
    return tmp_path / "county.geojson", tmp_path / "uats.geojson", tmp_path / "siruta.csv"


def test_build_joins_names_and_never_overwrites(tmp_path):
    rows = ["1;MUNICIPIUL GALAŢI;0;17;172;1;2;1;2;18;RO224;RO_1",
            "2;PECHEA;0;17;172;3;2;3;2;18;RO224;RO_2",
            "3;PECHEA SAT;0;17;2;22;3;3;2;18;RO224;"]
    out = tmp_path / "out"
    result = build(*raw_inputs(tmp_path, rows), out)
    assert result["units"] == 2
    aoi = load_aoi(out / "galati-county.geojson")
    assert aoi.aoi_id == "galati-county-ancpi-20251113"
    assert len(cells_in_aoi(GRID, aoi)) == 2
    with pytest.raises(IngestError, match="already exists"):
        build(*raw_inputs(tmp_path, rows), out)


def test_build_refuses_a_unit_that_siruta_does_not_list(tmp_path):
    rows = ["1;MUNICIPIUL GALAŢI;0;17;172;1;2;1;2;18;RO224;RO_1"]
    with pytest.raises(IngestError, match="not in the SIRUTA list"):
        build(*raw_inputs(tmp_path, rows), tmp_path / "out")
