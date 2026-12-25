"""Dataset and API models (PRD Sections 7.4 and 12). Loading validates every file strictly.

The shared layer format these models define is documented in docs/LAYER_FORMAT.md.
"""

from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    HttpUrl,
    SerializerFunctionWrapHandler,
    field_validator,
    model_serializer,
    model_validator,
)

HazardType = Literal[
    "flood_history",
    "flood_hazard_zone",
    "ground_stability",
    "land_use",
    "surface_water",
    "seismic_hazard",
    "extreme_rainfall",
    "extreme_temperature",
]
# Coverage semantics, PRD Section 8.2. A stored zone is only ever observed or not_observed:
# no_coverage (outside the layer coverage) and not_assessed (layer missing or failed) are
# derived by the API, never written as features.
CoverageStatus = Literal["observed", "not_observed", "no_coverage", "not_assessed"]
StoredCoverageStatus = Literal["observed", "not_observed"]
# Per-query coverage, PRD Section 12.5.
QueryCoverage = Literal["full", "partial", "none"]

Sha256 = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LegendEntry(Strict):
    """One colour on the map (docs/LAYER_FORMAT.md, "Legend").

    An entry without `coverage_status` names a source class: zones whose `classification`
    equals its label take its colour. An entry with `coverage_status` colours the zones that
    have no classification and that status, e.g. "Water mapped in the cell" for observed cells
    of a detection grid layer.
    """

    label: str
    # #rrggbb, checked when the dataset loads, so a map or image never meets a bad colour.
    color: str = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
    coverage_status: StoredCoverageStatus | None = None

    @model_serializer(mode="wrap")
    def _omit_missing_status(self, handler: SerializerFunctionWrapHandler) -> dict[str, Any]:
        # Entries for a source class keep their {label, color} shape in manifests and the API.
        data = handler(self)
        if data.get("coverage_status") is None:
            data.pop("coverage_status", None)
        return data


class RasterClass(Strict):
    """One pixel value of a full-resolution raster (docs/LAYER_FORMAT.md Section 9)."""

    # 0 is nodata, so classes start at 1.
    value: int = Field(ge=1, le=255)
    # What a pixel of this class shows, for the PDF legend.
    label: str = Field(min_length=1)
    # The layer legend entry whose colour the pixel takes. The raster adds no colours.
    legend_label: str = Field(min_length=1)


class RasterMeta(Strict):
    """A grid layer's full-resolution raster, rasters/<layer_id>.tif. Read by the PDF export
    (#71), never by the zone queries."""

    sha256: Sha256
    # The layer grid's CRS, so pixels and cells line up.
    crs: str
    # Pixel size in metres, the source's resolution. Finer than the grid cell.
    resolution_m: float = Field(gt=0)
    # How each pixel got its class, e.g. the thresholds and their config version.
    method: str = Field(min_length=1)
    classes: list[RasterClass] = Field(min_length=1)

    @model_validator(mode="after")
    def _unique_classes(self) -> "RasterMeta":
        values = [c.value for c in self.classes]
        labels = [c.label for c in self.classes]
        if len(set(values)) != len(values) or len(set(labels)) != len(labels):
            raise ValueError("raster class values and labels must be unique")
        return self


class LayerMeta(Strict):
    """One layer entry in manifest.json."""

    # Served by GET /api/v1/layers (PRD 12.4).
    layer_id: str
    title: str
    hazard_type: HazardType
    default_visible: bool
    observation_date: date
    sensor: str | None
    source_name: str
    source_url: HttpUrl
    attribution: str
    meaning: str
    limitations: list[str]
    legend: list[LegendEntry]
    # Overrides the manifest's method_version, for datasets that mix modules.
    method_version: str | None = None
    # Grid layers name their grid (config/grid.yaml). Null for source polygon layers.
    grid_id: str | None = None

    @field_validator("legend")
    @classmethod
    def _one_entry_per_status(cls, legend: list[LegendEntry]) -> list[LegendEntry]:
        statuses = [entry.coverage_status for entry in legend if entry.coverage_status]
        if len(statuses) != len(set(statuses)):
            raise ValueError("a legend has at most one entry per coverage_status")
        return legend

    # Integrity, checked on load (PRD 7.5 step 8, 12.7 checksum failure).
    feature_count: int = Field(ge=0)
    output_sha256: Sha256
    # Optional full-resolution raster of a grid layer, for the PDF map (Section 9). Not served.
    raster: RasterMeta | None = None

    # Provenance from PRD 7.4. Not served by the API. The source_* fields describe a
    # downloaded package, so layers built from other inputs leave them null.
    acquired_at_as_published: str | None = None
    source_package: str | None = None
    source_package_sha256: Sha256 | None = None
    source_layer: str | None = None
    invalid_geometries_repaired: int | None = Field(default=None, ge=0)
    area_ha_before_repair: float | None = None
    area_ha_after_repair: float | None = None
    # Anything else an ingest needs to record (input checksums, counts, parameters).
    provenance: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def _raster_matches_layer(self) -> "LayerMeta":
        if self.raster is None:
            return self
        if self.grid_id is None:
            raise ValueError(
                "only grid layers have a raster; source polygon layers are already at full "
                "resolution"
            )
        legend = {entry.label for entry in self.legend}
        missing = [c.legend_label for c in self.raster.classes if c.legend_label not in legend]
        if missing:
            raise ValueError(f"raster classes name legend entries that do not exist: {missing}")
        return self


class Manifest(Strict):
    dataset_id: str
    dataset_version: str
    # Default for every layer that does not set its own.
    method_version: str
    # True for fixtures. Every response carries it so sample data is never shown as real.
    sample: bool
    # PRD 7.4 provenance.
    created_at: datetime
    code_commit: str
    pilot_crs_metric: str
    coverage_sha256: Sha256
    layers: list[LayerMeta]

    def method_version_of(self, layer: LayerMeta) -> str:
        return layer.method_version or self.method_version


class ZoneProperties(Strict):
    """Section 12.2 zone fields, plus layer_id, dataset_version and sample."""

    layer_id: str
    hazard_type: HazardType
    classification: str | None
    measurement: float | None
    unit: str | None
    observation_date: date
    source_name: str
    source_url: HttpUrl
    coverage_status: StoredCoverageStatus
    method_version: str
    dataset_version: str
    sample: bool

    @model_validator(mode="after")
    def _value_rules(self) -> "ZoneProperties":
        if self.measurement is not None and not self.unit:
            raise ValueError("unit is required when measurement exists")
        if self.measurement is None and self.unit is not None:
            raise ValueError("unit without a measurement")
        if self.coverage_status == "not_observed" and (
            self.classification is not None or self.measurement is not None
        ):
            # Section 8.2: "no flooding mapped" must never carry a value that reads as a result.
            raise ValueError("not_observed zones carry no classification or measurement")
        return self


class Health(BaseModel):
    status: Literal["ok", "error"]
    version: str
    git_commit: str
    dataset_id: str | None
    dataset_version: str | None
    sample: bool | None



class GeocodeResult(BaseModel):
    """POST /api/v1/geocode: where an address is (issue #70)."""

    lng: float
    lat: float
    # The address as the geocoder understood it.
    label: str
    # Whether the point is inside the coverage of at least one layer.
    in_pilot: bool

class TileSource(BaseModel):
    """Where the map gets a layer's vector tiles (PRD 12.9)."""

    url: str  # template with {z}, {x} and {y}
    source_layer: str
    minzoom: int
    maxzoom: int


class RasterSourceClass(BaseModel):
    """What one pixel class shows, for the PDF legend (PRD 12.10). It takes the colour of the
    layer legend entry named by legend_label."""

    label: str
    legend_label: str


class RasterSource(BaseModel):
    """Where the PDF export gets a layer's full-resolution image (PRD 12.10, LC-34)."""

    url: str  # takes ?bbox=west,south,east,north&width=&height=
    resolution_m: float
    # Raster tiles for the live map (PRD 12.11), with {z}, {x} and {y}. Same zooms as `tiles`.
    tiles: str
    classes: list[RasterSourceClass]


class Layer(BaseModel):
    """Section 12.4 layer object, plus sample."""

    id: str
    title: str
    hazard_type: HazardType
    default_visible: bool
    observation_date: date
    sensor: str | None
    source_name: str
    source_url: str
    attribution: str
    meaning: str
    limitations: list[str]
    legend: list[LegendEntry]
    feature_count: int
    coverage: dict[str, Any]
    method_version: str
    dataset_version: str
    sample: bool
    tiles: TileSource
    # The analysis grid a grid layer's zones are cells of (docs/LAYER_FORMAT.md Section 6).
    # Null for layers that keep the source polygons. The map draws cells without outlines.
    grid_id: str | None
    raster: RasterSource | None  # null: the layer has no raster, draw its cells


class LayersResponse(BaseModel):
    layers: list[Layer]


class SummaryClass(BaseModel):
    """One source class of a layer and how many of its zones carry it (PRD 12.14)."""

    label: str
    zones: int
    share: float  # of the layer's zones, 0 to 1


class HistogramBin(BaseModel):
    lower: float
    upper: float  # the last bin includes its upper edge
    zones: int


class MeasurementSummary(BaseModel):
    """The zones' measured values, as the layer stores them: no class or threshold is applied."""

    unit: str
    zones: int  # zones with a value
    median: float
    min: float
    max: float
    histogram: list[HistogramBin]


class LayerSummary(BaseModel):
    """Figures for one layer, computed from its zones when the API starts (PRD 12.14)."""

    layer_id: str
    title: str
    hazard_type: HazardType
    observation_date: date
    source_name: str
    method_version: str
    dataset_version: str
    sample: bool
    zones: int
    observed_zones: int
    not_observed_zones: int
    # Areas in hectares, measured in area_crs (the UTM zone of the coverage), never in degrees.
    observed_area_ha: float
    coverage_area_ha: float
    area_crs: str
    classes: list[SummaryClass]  # empty when no zone has a classification
    measurement: MeasurementSummary | None


class SummaryResponse(BaseModel):
    dataset_id: str
    dataset_version: str
    sample: bool
    layers: list[LayerSummary]
