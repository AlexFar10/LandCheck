import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  ScaleControl,
} from "maplibre-gl";
import type { PointLike } from "maplibre-gl";
import "./maplibre-worker";
import { BASEMAP_STYLE, PILOT_CENTER, PILOT_ZOOM, SEARCH_ZOOM } from "./basemap";
import { escapeHtml } from "./format";
import { isNarrow, mapCredits, NARROW_QUERY } from "./credits";
import {
  COVERAGE_COLOR,
  COVERAGE_DASH,
  OUTLINE_WIDTH,
  RASTER_OPACITY,
  SELECTED_COLOR,
  drawsRaster,
  isGridLayer,
  outlineDashes,
  registerHatch,
  zoneColor,
  zoneFillPaint,
  zoneLineOpacity,
} from "./legendStyle";
import { FLIGHT, flightDuration } from "./motion";
import { cameraOf, type Camera } from "./camera";
import { MapLoading } from "./MapLoading";
import { ZONES_PREFIX, reportUnclassified } from "./reportUnclassified";
import { tileUrl } from "./tiles";
import type { Layer, Place } from "./types";
import { HIDDEN_LEFT_PX, steadyPan } from "./mapShift";

/** Raster tile sources and layers, for layers drawn from their full-resolution raster. */
const RASTER_PREFIX = "raster-";

interface Props {
  layers: Layer[];
  visible: Record<string, boolean>;
  selectedId: string | null;
  /** A clicked place that has no zone. */
  point?: { lng: number; lat: number } | null;
  /** A place found by address search. The map moves there each time this object changes. */
  flyTo?: { lng: number; lat: number } | null;
  /** `place` is where in the zone the user clicked. */
  onSelect: (zoneId: string, layerId: string, place: Place) => void;
  onSelectPoint: (lng: number, lat: number) => void;
  /** A layer's tiles could not be loaded. `status` is the HTTP status when the server answered. */
  onLayerError: (layerId: string, status?: number) => void;
  /** A visible layer started or finished loading the tiles for the area on screen. */
  onLayerLoading?: (layerId: string, loading: boolean) => void;
  /** Titles of the visible layers whose tiles are still arriving. */
  loadingTitles?: string[];
  /** Whether the loaded tiles of a visible layer hold a zone it draws grey (isUnclassified). */
  onUnclassified?: (layerId: string, present: boolean) => void;
  /** Where the map starts, asked once when the map is created. Null: the pilot. */
  startCamera?: () => Camera | null;
  /** Called after each move, so another map can start where this one stopped. */
  onCamera?: (camera: Camera) => void;
  /** The MapLibre map once it exists, and null when it is removed. Used to sync two maps. */
  onReady?: (instance: MapLibreMap | null) => void;
  /** false: no attribution control (another map on top shows it). A string: credits added to
   * the layers' own, for a map that also shows another map's layer. Read once. */
  attribution?: false | string;
  /** false: no zoom buttons or scale. Read once. */
  controls?: boolean;
  /** The map keeps still on screen when a panel opens or closes on its left (#153). For the main
   * map only: the two maps of a comparison follow each other instead. */
  steady?: boolean;
}


/**
 * Reports each layer whose loading state changed. A layer is loading while it is visible and the
 * tiles for the area on screen have not all arrived. `reported` keeps the last state sent.
 */
function reportLayerLoading(
  instance: MapLibreMap,
  visible: Record<string, boolean>,
  reported: Record<string, boolean>,
  onChange: (layerId: string, loading: boolean) => void,
) {
  for (const id of Object.keys(instance.getStyle()?.sources ?? {})) {
    if (!id.startsWith(ZONES_PREFIX)) continue;
    const layerId = id.slice(ZONES_PREFIX.length);
    // A layer drawn from its raster is loading until both its cells and its raster tiles are in.
    const raster = `${RASTER_PREFIX}${layerId}`;
    const loaded =
      instance.isSourceLoaded(id) &&
      (!instance.getSource(raster) || instance.isSourceLoaded(raster));
    const loading = Boolean(visible[layerId]) && !loaded;
    if (Boolean(reported[layerId]) === loading) continue;
    reported[layerId] = loading;
    onChange(layerId, loading);
  }
}

/**
 * MapLibre map centred on the pilot. Draws each layer's coverage boundary and its zones, which
 * come from the layer's vector tiles (PRD 12.9): only the tiles on screen are loaded.
 */
export function MapView({
  layers,
  visible,
  selectedId,
  point = null,
  flyTo = null,
  onSelect,
  onSelectPoint,
  onLayerError,
  onLayerLoading = () => {},
  loadingTitles = [],
  onUnclassified = () => {},
  startCamera,
  onCamera,
  onReady,
  attribution = "",
  controls = true,
  steady = false,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  // Where the user last clicked, so a panel that opens over it can move it back into view.
  const lastClick = useRef<{ lng: number; lat: number } | null>(null);
  // The click handler is registered once, so it reads the latest callbacks from here.
  const onSelectRef = useRef(onSelect);
  const onSelectPointRef = useRef(onSelectPoint);
  const onLayerErrorRef = useRef(onLayerError);
  const onLayerLoadingRef = useRef(onLayerLoading);
  const onUnclassifiedRef = useRef(onUnclassified);
  const onCameraRef = useRef(onCamera);
  const onReadyRef = useRef(onReady);
  // Read once, when the map is created.
  const startRef = useRef({ startCamera, attribution, controls });
  // A map that takes over another map's view starts there. It must not fly again to the place
  // the other map already flew to. Set when the map is created.
  const skipFirstFlight = useRef(false);
  // The layers, the visible ones, and what was last reported about them, for the event handlers.
  const layersRef = useRef(layers);
  const visibleRef = useRef(visible);
  const loadingRef = useRef<Record<string, boolean>>({});
  const unclassifiedRef = useRef<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onSelectPointRef.current = onSelectPoint;
    onLayerErrorRef.current = onLayerError;
    onLayerLoadingRef.current = onLayerLoading;
    onUnclassifiedRef.current = onUnclassified;
    onCameraRef.current = onCamera;
    onReadyRef.current = onReady;
  }, [onSelect, onSelectPoint, onLayerError, onLayerLoading, onUnclassified, onCamera, onReady]);

  const reportLoading = (instance: MapLibreMap) =>
    reportLayerLoading(
      instance,
      visibleRef.current,
      loadingRef.current,
      onLayerLoadingRef.current,
    );

  useEffect(() => {
    if (!container.current) return;
    const start = startRef.current;
    const camera = start.startCamera?.() ?? null;
    skipFirstFlight.current = camera !== null;
    const instance = new MapLibreMap({
      container: container.current,
      style: BASEMAP_STYLE,
      center: camera?.center ?? PILOT_CENTER,
      zoom: camera?.zoom ?? PILOT_ZOOM,
      bearing: camera?.bearing ?? 0,
      pitch: camera?.pitch ?? 0,
      // The credits are added below, folded on a narrow screen (#144).
      attributionControl: false,
    });
    // Written out on a wide screen, so the basemap attribution stays visible. On a narrow one they
    // start folded behind the "i" button, and they change over when the window crosses 900 px.
    const credits = start.attribution === false ? null : start.attribution || undefined;
    let creditsControl = credits === null ? null : mapCredits(isNarrow(), credits);
    if (creditsControl) instance.addControl(creditsControl);
    const narrowQuery = window.matchMedia?.(NARROW_QUERY);
    const onNarrowChange = (event: MediaQueryListEvent) => {
      if (!creditsControl) return;
      instance.removeControl(creditsControl);
      creditsControl = mapCredits(event.matches, credits ?? undefined);
      instance.addControl(creditsControl);
    };
    narrowQuery?.addEventListener?.("change", onNarrowChange);
    if (start.controls) {
      // Top right, clear of the sample label at the top centre.
      instance.addControl(new NavigationControl(), "top-right");
      // Under the zoom buttons. At the bottom the attribution line can run under it.
      instance.addControl(new ScaleControl(), "top-right");
    }
    instance.on("moveend", () => onCameraRef.current?.(cameraOf(instance)));
    // Zone fill layers currently on the map. Only these are clickable.
    const zoneFillIds = () =>
      instance
        .getStyle()
        .layers.map((l) => l.id)
        .filter((id) => id.startsWith(ZONES_PREFIX) && id.endsWith("-fill"));

    const zoneAt = (point: PointLike) => {
      const ids = zoneFillIds();
      if (ids.length === 0) return undefined;
      return instance.queryRenderedFeatures(point, { layers: ids })[0];
    };

    instance.on("click", (e) => {
      const hit = zoneAt(e.point);
      const { lng, lat } = e.lngLat.wrap();
      lastClick.current = { lng, lat };
      if (hit && hit.sourceLayer) {
        // Each tile layer is named after its dataset layer.
        onSelectRef.current(String(hit.properties.zone_id), hit.sourceLayer, {
          lng,
          lat,
        });
      } else {
        // No zone here. The API says whether the layers looked at this place.
        onSelectPointRef.current(lng, lat);
      }
    });

    // Double-clicking a zone selects it like a single click. Without this the map also zooms, and
    // the next click at the same place can hit something else.
    instance.on("dblclick", (e) => {
      if (zoneAt(e.point)) e.preventDefault();
    });

    // Pointer cursor over zones, so it is clear they can be clicked.
    instance.on("mousemove", (e) => {
      // A crosshair elsewhere: any place can be clicked, not only a zone.
      instance.getCanvas().style.cursor = zoneAt(e.point) ? "pointer" : "crosshair";
    });
    // A tile that fails to load marks its layer as not assessed, never as empty.
    instance.on("error", (e) => {
      const { sourceId, error } = e as {
        sourceId?: string;
        error?: { status?: number };
      };
      if (sourceId?.startsWith(ZONES_PREFIX)) {
        onLayerErrorRef.current(
          sourceId.slice(ZONES_PREFIX.length),
          error?.status,
        );
      }
      if (sourceId?.startsWith(RASTER_PREFIX)) {
        onLayerErrorRef.current(
          sourceId.slice(RASTER_PREFIX.length),
          error?.status,
        );
      }
    });
    // Tiles start loading when a layer is switched on and whenever the view moves.
    for (const event of [
      "sourcedataloading",
      "sourcedata",
      "idle",
      "error",
    ] as const) {
      instance.on(event, () => reportLoading(instance));
    }
    // Once the tiles on screen have arrived, check what they hold for the legend.
    instance.on("idle", () =>
      reportUnclassified(
        instance,
        layersRef.current,
        visibleRef.current,
        unclassifiedRef.current,
        onUnclassifiedRef.current,
      ),
    );
    registerHatch(instance);
    instance.once("load", () => setReady(true));
    map.current = instance;
    onReadyRef.current?.(instance);
    return () => {
      narrowQuery?.removeEventListener?.("change", onNarrowChange);
      onReadyRef.current?.(null);
      instance.remove();
      map.current = null;
    };
  }, []);

  // When the evidence panel opens or closes beside the map, the map's box moves. Panning by the
  // difference keeps every place where it was on screen (#153). A flight, from a search or a
  // recent place, already ends at its place, so it is left alone.
  useEffect(() => {
    const instance = map.current;
    const box = container.current;
    if (!steady || !instance || !box) return;
    let before = box.getBoundingClientRect();
    const onResize = () => {
      const after = box.getBoundingClientRect();
      const pan = steadyPan(before, after);
      const opened = after.left > before.left;
      before = after;
      if (!pan || instance.isMoving()) return;
      instance.panBy(pan, { animate: false });
      // A click near the map's left edge is now under the panel: bring it back into view.
      const clicked = lastClick.current;
      if (opened && clicked && instance.project(clicked).x < HIDDEN_LEFT_PX)
        instance.easeTo({ center: clicked, duration: 400 });
    };
    instance.on("resize", onResize);
    return () => {
      instance.off("resize", onResize);
    };
  }, [steady]);

  useEffect(() => {
    visibleRef.current = visible;
    layersRef.current = layers;
    const instance = map.current;
    if (!instance || !ready) return;
    const draw = () => {
      // The legend shows the same outlines, so a line on the map can be matched to its layer.
      const dashes = outlineDashes(layers);
      for (const layer of layers) {
        const coverageId = `coverage-${layer.id}`;
        const zonesId = `zones-${layer.id}`;

        if (!instance.getSource(coverageId)) {
          instance.addSource(coverageId, {
            type: "geojson",
            data: layer.coverage,
          });
          instance.addLayer({
            id: coverageId,
            type: "line",
            source: coverageId,
            paint: {
              "line-color": COVERAGE_COLOR,
              "line-width": OUTLINE_WIDTH,
              "line-dasharray": COVERAGE_DASH,
            },
          });
        }

        if (!instance.getSource(zonesId)) {
          // One colour per legend class, from the classification each tile feature carries.
          // The legend names each of them.
          const color = zoneColor(layer);
          const dash = dashes[layer.id];
          // Shown on the map while the layer is visible (FR-20).
          const attribution = escapeHtml(layer.attribution);
          instance.addSource(zonesId, {
            type: "vector",
            tiles: [tileUrl(layer.tiles.url)],
            minzoom: layer.tiles.minzoom,
            maxzoom: layer.tiles.maxzoom,
            attribution,
          });
          const sourceLayer = layer.tiles.source_layer;
          // A grid layer with a raster is drawn from its source pixels (PRD 12.11). Its cells stay
          // above it, invisible, so a click still selects the cell the evidence quotes.
          if (drawsRaster(layer) && layer.raster) {
            const rasterId = `${RASTER_PREFIX}${layer.id}`;
            instance.addSource(rasterId, {
              type: "raster",
              tiles: [tileUrl(layer.raster.tiles)],
              tileSize: 256,
              minzoom: layer.tiles.minzoom,
              maxzoom: layer.tiles.maxzoom,
            });
            instance.addLayer({
              id: rasterId,
              type: "raster",
              source: rasterId,
              // Nearest neighbour keeps each source pixel square when zoomed past the tiles.
              paint: {
                "raster-opacity": RASTER_OPACITY,
                "raster-resampling": "nearest",
              },
            });
          }
          instance.addLayer({
            id: `${zonesId}-fill`,
            type: "fill",
            source: zonesId,
            "source-layer": sourceLayer,
            // No antialiasing, so neighbouring grid cells leave no seams. Outlines are a separate layer.
            paint: zoneFillPaint(layer),
          });
          // Polygon layers get an outline per zone. Grid layers get none: at the start zoom an
          // outline round every 200 m cell would cover the map in lines. The selected cell
          // still gets its outline below.
          if (!isGridLayer(layer)) {
            instance.addLayer({
              id: `${zonesId}-line`,
              type: "line",
              source: zonesId,
              "source-layer": sourceLayer,
              paint: {
                "line-color": color,
                "line-width": OUTLINE_WIDTH,
                "line-opacity": zoneLineOpacity,
                ...(dash ? { "line-dasharray": dash } : {}),
              },
            });
          }
          instance.addLayer({
            id: `${zonesId}-selected`,
            type: "line",
            source: zonesId,
            "source-layer": sourceLayer,
            filter: ["==", ["get", "zone_id"], ""],
            paint: { "line-color": SELECTED_COLOR, "line-width": 4 },
          });
        }

        // Hiding changes how a layer is drawn, not its data, so a layout property is enough.
        const visibility = visible[layer.id] ? "visible" : "none";
        const rasterId = `${RASTER_PREFIX}${layer.id}`;
        for (const id of [
          coverageId,
          rasterId,
          `${zonesId}-fill`,
          `${zonesId}-line`,
          `${zonesId}-selected`,
        ]) {
          // A grid layer has no -line layer, and only a layer with a raster has a raster layer.
          if (instance.getLayer(id))
            instance.setLayoutProperty(id, "visibility", visibility);
        }
        // Only the selected zone passes this filter. '' matches nothing.
        instance.setFilter(`${zonesId}-selected`, [
          "==",
          ["get", "zone_id"],
          selectedId ?? "",
        ]);
      }
    };
    draw();
    // A layer switched off stops loading at once; one switched on reports when its tiles start.
    reportLoading(instance);
  }, [ready, layers, visible, selectedId]);

  // Marks a clicked place that has no zone. It lets clicks through to the map.
  useEffect(() => {
    const instance = map.current;
    if (!instance || !point) return;
    const marker = new Marker({ color: SELECTED_COLOR }).setLngLat([
      point.lng,
      point.lat,
    ]);
    marker.getElement().style.pointerEvents = "none";
    marker.addTo(instance);
    return () => {
      marker.remove();
    };
  }, [point]);

  // Flies to a searched address or a shared place: a slow start, a soft landing, and a length
  // set by the distance (motion.ts). MapLibre jumps there when the user prefers reduced motion.
  useEffect(() => {
    const instance = map.current;
    const skip = skipFirstFlight.current;
    skipFirstFlight.current = false;
    if (!instance || !flyTo || skip) return;
    // The evidence panel may have just opened beside the map (#153). MapLibre only learns its new
    // size on the next frame, and a flight that starts before that lands off centre.
    instance.resize();
    const from = instance.getCenter();
    instance.flyTo({
      center: [flyTo.lng, flyTo.lat],
      zoom: SEARCH_ZOOM,
      ...FLIGHT,
      duration: flightDuration(
        { lng: from.lng, lat: from.lat, zoom: instance.getZoom() },
        { lng: flyTo.lng, lat: flyTo.lat, zoom: SEARCH_ZOOM },
      ),
    });
  }, [flyTo]);

  // The parent holds the map and the overlays drawn on it, such as the sample label.
  return (
    <>
      <div ref={container} className="map h-full w-full" data-testid="map" />
      <MapLoading titles={loadingTitles} />
    </>
  );
}
