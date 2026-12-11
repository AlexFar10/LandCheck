"""Figures for the Overview and section pages (PRD Section 12.14, #146).

Everything here is counted or measured from the served dataset's zones when the API starts. No
figure is typed in: a page shows what this returns, or nothing. Areas are measured in the UTM
zone of each layer's coverage, never in degrees. Measured values are summarised as the layer stores them
(for EGMS, Land Check's median per cell): no class, threshold or score is applied to them.
"""

from __future__ import annotations

import math
from collections import Counter

import numpy as np
import shapely
from pyproj import Transformer

from landcheck.core.parcel import utm_epsg

from .dataset import Dataset, LoadedLayer
from .models import (
    HistogramBin,
    LayerSummary,
    MeasurementSummary,
    SummaryClass,
    SummaryResponse,
)

SQUARE_METRES_PER_HECTARE = 10_000
# About this many bins, with edges on round numbers (1, 2, 2.5 or 5 times a power of ten).
HISTOGRAM_TARGET_BINS = 12
ROUND_DIGITS = 4


class SummaryError(Exception):
    """The dataset cannot be summarised. The map keeps working; the summary route says so."""


def build_summary(dataset: Dataset) -> SummaryResponse:
    manifest = dataset.manifest
    return SummaryResponse(
        dataset_id=manifest.dataset_id,
        dataset_version=manifest.dataset_version,
        sample=manifest.sample,
        layers=[_layer_summary(dataset, layer) for layer in dataset.layers.values()],
    )


def _layer_summary(dataset: Dataset, layer: LoadedLayer) -> LayerSummary:
    manifest = dataset.manifest
    meta = layer.meta
    statuses = Counter(zone.properties.coverage_status for zone in layer.zones)
    centre = layer.coverage_shape.centroid
    if centre.is_empty:
        raise SummaryError(f"Layer {meta.layer_id} has an empty coverage")
    epsg = utm_epsg(centre.x, centre.y)
    to_utm = Transformer.from_crs(4326, epsg, always_xy=True)

    observed = np.array(
        [zone.properties.coverage_status == "observed" for zone in layer.zones], dtype=bool
    )
    observed_shapes = _project(layer.shapes[observed] if len(layer.shapes) else layer.shapes, to_utm)
    if meta.grid_id is not None:
        # Grid cells never overlap (docs/LAYER_FORMAT.md Section 6), so their areas add up.
        observed_m2 = float(shapely.area(observed_shapes).sum()) if len(observed_shapes) else 0.0
    else:
        # Source polygons may overlap; count shared ground once.
        observed_m2 = float(shapely.union_all(observed_shapes).area) if len(observed_shapes) else 0.0
    coverage_m2 = float(_project(np.array([layer.coverage_shape], dtype=object), to_utm)[0].area)

    return LayerSummary(
        layer_id=meta.layer_id,
        title=meta.title,
        hazard_type=meta.hazard_type,
        observation_date=meta.observation_date,
        source_name=meta.source_name,
        method_version=manifest.method_version_of(meta),
        dataset_version=manifest.dataset_version,
        sample=manifest.sample,
        zones=len(layer.zones),
        observed_zones=statuses.get("observed", 0),
        not_observed_zones=statuses.get("not_observed", 0),
        observed_area_ha=round(observed_m2 / SQUARE_METRES_PER_HECTARE, 1),
        coverage_area_ha=round(coverage_m2 / SQUARE_METRES_PER_HECTARE, 1),
        area_crs=f"EPSG:{epsg}",
        classes=_classes(layer),
        measurement=_measurement(layer),
    )


def _project(shapes: np.ndarray, transformer: Transformer) -> np.ndarray:
    if not len(shapes):
        return shapes

    def move(xy: np.ndarray) -> np.ndarray:
        x, y = transformer.transform(xy[:, 0], xy[:, 1])
        return np.column_stack([x, y])

    projected: np.ndarray = shapely.transform(shapes, move)
    return projected


def _classes(layer: LoadedLayer) -> list[SummaryClass]:
    counts = Counter(
        zone.properties.classification
        for zone in layer.zones
        if zone.properties.classification is not None
    )
    if not counts:
        return []
    # The legend's order first, so a page lists the classes as the map's legend does.
    legend = [entry.label for entry in layer.meta.legend if entry.coverage_status is None]
    order = [label for label in legend if label in counts]
    order += sorted(label for label in counts if label not in legend)
    total = len(layer.zones)
    return [
        SummaryClass(label=label, zones=counts[label], share=round(counts[label] / total, ROUND_DIGITS))
        for label in order
    ]


def _measurement(layer: LoadedLayer) -> MeasurementSummary | None:
    measured = [
        (zone.properties.measurement, zone.properties.unit)
        for zone in layer.zones
        if zone.properties.measurement is not None
    ]
    if not measured:
        return None
    units = {unit for _, unit in measured}
    if len(units) != 1:
        raise SummaryError(f"Layer {layer.meta.layer_id} mixes units: {sorted(map(str, units))}")
    unit = units.pop()
    if unit is None:  # the zone model already refuses a measurement without a unit
        raise SummaryError(f"Layer {layer.meta.layer_id} has a measurement without a unit")
    values = np.array([value for value, _ in measured], dtype=float)
    if not np.isfinite(values).all():
        raise SummaryError(f"Layer {layer.meta.layer_id} has a measurement that is not a number")
    return MeasurementSummary(
        unit=unit,
        zones=len(values),
        median=round(float(np.median(values)), ROUND_DIGITS),
        min=round(float(values.min()), ROUND_DIGITS),
        max=round(float(values.max()), ROUND_DIGITS),
        histogram=_histogram(values),
    )


def _histogram(values: np.ndarray) -> list[HistogramBin]:
    low, high = float(values.min()), float(values.max())
    if low == high:
        return [HistogramBin(lower=low, upper=high, zones=len(values))]
    step = _round_step((high - low) / HISTOGRAM_TARGET_BINS)
    first = math.floor(low / step) * step
    count = max(1, math.ceil(high / step) - math.floor(low / step))
    edges = first + step * np.arange(count + 1)
    # numpy puts a value on the last edge in the last bin, so every value is counted once.
    zones, _ = np.histogram(values, bins=edges)
    if int(zones.sum()) != len(values):
        raise SummaryError("A measurement fell outside the histogram")
    return [
        HistogramBin(
            lower=round(float(edges[i]), ROUND_DIGITS),
            upper=round(float(edges[i + 1]), ROUND_DIGITS),
            zones=int(zones[i]),
        )
        for i in range(count)
    ]


def _round_step(raw: float) -> float:
    """The smallest of 1, 2, 2.5 and 5 times a power of ten that is at least `raw`."""
    power = 10.0 ** math.floor(math.log10(raw))
    for factor in (1.0, 2.0, 2.5, 5.0, 10.0):
        if factor * power >= raw:
            return factor * power
    return 10.0 * power
