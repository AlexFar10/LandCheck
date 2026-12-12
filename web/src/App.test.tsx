import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import {
  AREA_NOTE,
  COVERAGE_LEGEND,
  DISCLAIMER,
  SEARCH_MESSAGES,
} from "./copy";
import { RECENT_STORAGE_KEY } from "./recentPlaces";

// MapLibre needs WebGL, which jsdom lacks. This stand-in offers a way to select a zone, to
// click a place without one, and to fail a layer's tiles as the real map reports it.
vi.mock("./MapView", () => ({
  MapView: ({
    onSelect,
    onSelectPoint,
    onLayerError,
    onLayerLoading,
  }: {
    onSelect: (
      zoneId: string,
      layerId: string,
      at?: { lng: number; lat: number },
    ) => void;
    onSelectPoint: (lng: number, lat: number) => void;
    onLayerError: (layerId: string) => void;
    onLayerLoading: (layerId: string, loading: boolean) => void;
  }) => (
    <div data-testid="map">
      <button
        type="button"
        onClick={() =>
          onSelect("sample_flood_history_v0-0001", "sample_flood_history_v0")
        }
      >
        Select test zone
      </button>
      <button
        type="button"
        onClick={() =>
          onSelect("sample_flood_history_v0-0001", "sample_flood_history_v0", {
            lng: 27.8,
            lat: 45.6,
          })
        }
      >
        Select test zone at a place
      </button>
      <button type="button" onClick={() => onSelectPoint(27.8, 45.6)}>
        Click empty map
      </button>
      <button
        type="button"
        onClick={() => onLayerError("sample_flood_history_v0")}
      >
        Fail layer tiles
      </button>
      <button
        type="button"
        onClick={() => onLayerLoading("sample_flood_history_v0", true)}
      >
        Start loading tiles
      </button>
      <button
        type="button"
        onClick={() => onLayerLoading("sample_flood_history_v0", false)}
      >
        Finish loading tiles
      </button>
    </div>
  ),
}));

const layersBody = {
  layers: [
    {
      id: "sample_flood_history_v0",
      title: "SAMPLE DATA: flood extent placeholder (not real)",
      hazard_type: "flood_history",
      default_visible: true,
      observation_date: "2000-01-01",
      sensor: null,
      source_name: "Land Check sample fixture (not real data)",
      source_url: "https://example.org/fixture",
      attribution: "Sample fixture",
      meaning: "Placeholder polygons.",
      limitations: ["Sample data."],
      legend: [],
      feature_count: 2,
      coverage: {
        type: "Polygon",
        coordinates: [
          [
            [27.72, 45.58],
            [27.88, 45.58],
            [27.88, 45.68],
            [27.72, 45.58],
          ],
        ],
      },
      method_version: "fixture-0",
      dataset_version: "fixture-0",
      sample: true,
      tiles: {
        url: "/api/v1/tiles/sample_flood_history_v0/{z}/{x}/{y}.mvt",
        source_layer: "sample_flood_history_v0",
        minzoom: 8,
        maxzoom: 14,
      },
      grid_id: null,
    },
  ],
};

const zoneBody = {
  type: "Feature",
  id: "sample_flood_history_v0-0001",
  geometry: { type: "Polygon", coordinates: [] },
  properties: {
    layer_id: "sample_flood_history_v0",
    hazard_type: "flood_history",
    classification: null,
    measurement: null,
    unit: null,
    observation_date: "2000-01-01",
    source_name: "Land Check sample fixture (not real data)",
    source_url: "https://example.org/fixture",
    coverage_status: "observed",
    method_version: "fixture-0",
    dataset_version: "fixture-0",
    sample: true,
    meaning: "Placeholder polygons.",
    limitations: ["Sample data."],
    attribution: "Sample fixture",
  },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("loads layers from GET /api/v1/layers and labels them as sample data", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/v1/layers")) return json(layersBody);
      if (url.includes("/api/v1/zones?"))
        return json({ type: "FeatureCollection", coverage: [], features: [] });
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    expect(
      await screen.findByRole("checkbox", { name: layersBody.layers[0].title }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("SAMPLE DATA");
    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls).toContain("/api/v1/layers");
    // The map draws zones from vector tiles, so no zones are downloaded up front (PRD 12.9).
    expect(urls.some((url) => url.includes("/api/v1/zones"))).toBe(false);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps API and dataset versions out of the header (#110)", async () => {
    const health = {
      status: "ok",
      version: "0.1.0",
      git_commit: "abc",
      dataset_id: "pilot-pechea",
      dataset_version: "v2",
      sample: false,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/v1/layers")) return json(layersBody);
        if (url.endsWith("/health")) return json(health);
        return json({}, 404);
      }),
    );
    render(<App />);
    await screen.findByRole("checkbox", { name: layersBody.layers[0].title });
    const header = screen
      .getByRole("heading", { level: 1, name: "Land Check" })
      .closest("header")!;
    expect(header).toHaveTextContent("Land Check");
    expect(header).not.toHaveTextContent(/API ok|0\.1\.0|pilot-pechea/);
  });

  it("shows the legend for the visible layers and updates it with the checkboxes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/v1/layers")) return json(layersBody);
        if (url.includes("/api/v1/zones?"))
          return json({
            type: "FeatureCollection",
            coverage: [],
            features: [],
          });
        return json({}, 404);
      }),
    );
    render(<App />);
    const title = layersBody.layers[0].title;
    // Each switched-on layer shows its legend in its card, and the coverage line under the cards.
    expect(
      await screen.findByRole("list", { name: `Legend: ${title}` }),
    ).toBeInTheDocument();
    expect(screen.getByText(COVERAGE_LEGEND)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: title }));
    expect(
      screen.queryByRole("list", { name: `Legend: ${title}` }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(COVERAGE_LEGEND)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: title }));
    expect(
      screen.getByRole("list", { name: `Legend: ${title}` }),
    ).toBeInTheDocument();
  });

  it("shows a clear error when the API is not reachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );

    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Cannot reach the Land Check API.*Check that the API is running/,
    );
    expect(screen.queryByText("Loading layers…")).not.toBeInTheDocument();
    expect(screen.getByTestId("map")).toBeInTheDocument();
    // The disclaimer does not depend on the API (FR-21).
    expect(screen.getByRole("contentinfo")).toHaveTextContent(DISCLAIMER);
  });

  it("shows the evidence of a zone selected on the map", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/v1/layers")) return json(layersBody);
        if (url.includes("/api/v1/zones?"))
          return json({
            type: "FeatureCollection",
            coverage: [],
            features: [],
          });
        if (url.endsWith("/api/v1/zones/sample_flood_history_v0-0001"))
          return json(zoneBody);
        return json({}, 404);
      }),
    );

    render(<App />);
    expect(
      await screen.findByText("Select a mapped area to see its evidence."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Select test zone" }));

    expect(
      await screen.findByText("Flooding observed on 2000-01-01."),
    ).toBeInTheDocument();
  });

  it("keeps the evidence when the selected zone is clicked again", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/v1/layers")) return json(layersBody);
      if (url.includes("/api/v1/zones?"))
        return json({ type: "FeatureCollection", coverage: [], features: [] });
      if (url.endsWith("/api/v1/zones/sample_flood_history_v0-0001"))
        return json(zoneBody);
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    const zoneButton = await screen.findByRole("button", {
      name: "Select test zone",
    });

    fireEvent.click(zoneButton);
    expect(
      await screen.findByText("Flooding observed on 2000-01-01."),
    ).toBeInTheDocument();

    fireEvent.click(zoneButton);

    expect(
      screen.getByText("Flooding observed on 2000-01-01."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Loading evidence/)).not.toBeInTheDocument();
    const zoneCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith("/api/v1/zones/sample_flood_history_v0-0001"),
    );
    expect(zoneCalls).toHaveLength(1);
  });

  it("asks for the evidence once however often Try again is clicked", async () => {
    let fail = true;
    let zoneCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/v1/layers")) return json(layersBody);
        if (url.includes("/api/v1/zones?"))
          return json({
            type: "FeatureCollection",
            coverage: [],
            features: [],
          });
        if (!url.includes("/api/v1/zones/")) return json({}, 404);
        zoneCalls += 1;
        return fail ? json({}, 500) : json(zoneBody);
      }),
    );

    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Select test zone" }),
    );
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(zoneCalls).toBe(1);

    fail = false;
    fireEvent.click(retry);
    fireEvent.click(retry);

    expect(
      await screen.findByText("Flooding observed on 2000-01-01."),
    ).toBeInTheDocument();
    expect(zoneCalls).toBe(2);
  });

  it("keeps the selection when its layer is switched on again, and clears it when it is hidden", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/v1/layers")) return json(layersBody);
        if (url.includes("/api/v1/zones?"))
          return json({
            type: "FeatureCollection",
            coverage: [],
            features: [zoneBody],
          });
        return json(zoneBody);
      }),
    );

    render(<App />);
    const box = await screen.findByRole("checkbox");
    expect(box).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Select test zone" }));
    expect(
      await screen.findByText("Flooding observed on 2000-01-01."),
    ).toBeInTheDocument();

    fireEvent.click(box);
    expect(box).not.toBeChecked();
    expect(
      screen.getByText("Select a mapped area to see its evidence."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Select test zone" }));
    expect(
      await screen.findByText("Flooding observed on 2000-01-01."),
    ).toBeInTheDocument();
    fireEvent.click(box);
    expect(box).toBeChecked();
    expect(
      screen.getByText("Flooding observed on 2000-01-01."),
    ).toBeInTheDocument();
  });

  // Answers the point request and the zone detail.
  function api(point: unknown) {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/v1/layers")) return json(layersBody);
      if (url.includes("/api/v1/zones?"))
        return point === null ? json({}, 500) : json(point);
      if (url.includes("/api/v1/zones/")) return json(zoneBody);
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);
    const pointCalls = () =>
      fetchMock.mock.calls.filter(([u]) => /zones\?/.test(String(u)));
    return { pointCalls };
  }
  const coverage = (status: string) => ({
    type: "FeatureCollection",
    coverage: [{ layer_id: "sample_flood_history_v0", status }],
    features: [],
  });
  const NOT_OBSERVED =
    "No flooding mapped in this acquisition. This does not mean the area is safe.";
  const NO_COVERAGE =
    "No data for this area. This does not mean the area is safe.";

  it("gives different messages inside and outside coverage (FR-10, FR-11)", async () => {
    api(coverage("full"));
    const { unmount } = render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(await screen.findByText(NOT_OBSERVED)).toBeInTheDocument();
    expect(screen.queryByText(NO_COVERAGE)).not.toBeInTheDocument();
    unmount();

    api(coverage("none"));
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(await screen.findByText(NO_COVERAGE)).toBeInTheDocument();
    expect(screen.queryByText(NOT_OBSERVED)).not.toBeInTheDocument();
  });

  it("asks once for the same place, says which modules are not assessed, and can be cleared", async () => {
    const { pointCalls } = api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const empty = screen.getByRole("button", { name: "Click empty map" });
    fireEvent.click(empty);
    await screen.findByText(NOT_OBSERVED);
    fireEvent.click(empty);
    expect(screen.getByText(NOT_OBSERVED)).toBeInTheDocument();
    expect(pointCalls()).toHaveLength(1);

    for (const module of ["Ground stability", "Land use"]) {
      const card = screen.getByRole("region", { name: module });
      expect(card).toHaveTextContent("This module has not been assessed here.");
      expect(card).not.toHaveTextContent("This layer");
    }

    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(
      screen.getByText("Select a mapped area to see its evidence."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Clear selection" }),
    ).not.toBeInTheDocument();
  });

  it("lists a switched-off layer's answer for a clicked place and can switch it on", async () => {
    api(coverage("full"));
    render(<App />);
    const box = await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    await screen.findByText(NOT_OBSERVED);
    fireEvent.click(box);
    // The full card goes, and a short row still gives the layer's status at this place.
    expect(screen.queryByText(NOT_OBSERVED)).not.toBeInTheDocument();
    expect(
      screen.getByText("Switch on a layer to see its evidence here."),
    ).toBeInTheDocument();
    // The off layers are summed up first: one line with a tally, opened on request.
    const more = screen.getByRole("button", { name: "1 more flood layer" });
    expect(more.parentElement).toHaveTextContent("Not observed1");
    fireEvent.click(more);
    const off = screen.getByRole("list", {
      name: "Flood: layers off on the map",
    });
    expect(off).toHaveTextContent(layersBody.layers[0].title);
    expect(off).toHaveTextContent("Not observed");
    fireEvent.click(
      within(off).getByRole("button", {
        name: `Show on map: ${layersBody.layers[0].title}`,
      }),
    );
    expect(box).toBeChecked();
    expect(screen.getByText(NOT_OBSERVED)).toBeInTheDocument();
  });

  it("shows the other layers at the place clicked inside a zone", async () => {
    const { pointCalls } = api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(
      screen.getByRole("button", { name: "Select test zone at a place" }),
    );
    await screen.findByText("Flooding observed on 2000-01-01.");
    const other = await screen.findByRole("region", {
      name: "Other layers at this place",
    });
    // The selected zone's own layer is not repeated. The modules without a layer say so.
    expect(other).not.toHaveTextContent(layersBody.layers[0].title);
    expect(within(other).getByRole("region", { name: "Land use" })).toHaveTextContent(
      "This module has not been assessed here.",
    );
    expect(pointCalls()).toHaveLength(1);
  });

  it("says so when the other layers at a zone's place cannot be loaded", async () => {
    api(null);
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(
      screen.getByRole("button", { name: "Select test zone at a place" }),
    );
    await screen.findByText("Flooding observed on 2000-01-01.");
    expect(
      await screen.findByText(
        "Could not load the other layers for this place.",
      ),
    ).toBeInTheDocument();
  });

  it("asks nothing more for a zone selected without a place", async () => {
    const { pointCalls } = api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Select test zone" }));
    await screen.findByText("Flooding observed on 2000-01-01.");
    expect(
      screen.queryByRole("region", { name: "Other layers at this place" }),
    ).not.toBeInTheDocument();
    expect(pointCalls()).toHaveLength(0);
  });

  it("keeps the place and the layers in the address, and opens them again from it", async () => {
    api(coverage("full"));
    const { unmount } = render(<App />);
    const box = await screen.findByRole("checkbox");
    expect(window.location.hash).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    await screen.findByText(NOT_OBSERVED);
    expect(window.location.hash).toBe("#at=27.8,45.6");
    fireEvent.click(box);
    expect(window.location.hash).toBe("#at=27.8,45.6&layers=");
    unmount();

    // A reload: the same place opens, with the layer still off.
    const { pointCalls } = api(coverage("full"));
    render(<App />);
    expect(await screen.findByRole("checkbox")).not.toBeChecked();
    expect(
      await screen.findByRole("button", { name: "1 more flood layer" }),
    ).toBeInTheDocument();
    expect(String(pointCalls()[0][0])).toContain("27.79");
  });

  it("opens a link pasted into the open tab", async () => {
    const { pointCalls } = api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    expect(pointCalls()).toHaveLength(0);
    // Only the fragment changes, so the page does not reload (#130 review).
    window.location.hash = "#at=27.75,45.64";
    expect(
      await screen.findByText("45.6400° N, 27.7500° E"),
    ).toBeInTheDocument();
    expect(String(pointCalls().at(-1)?.[0])).toContain("27.74");
  });

  it("shows the year picked in the layer panel in the evidence, and switches on that year", async () => {
    const ndvi = (year: string) => ({
      ...layersBody.layers[0],
      id: `ndvi_${year}`,
      title: `Summer vegetation (NDVI), ${year}`,
      hazard_type: "land_use",
      default_visible: false,
      observation_date: `${year}-08-31`,
      sample: false,
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/v1/layers"))
        return json({ layers: [...layersBody.layers, ndvi("2018"), ndvi("2025")] });
      if (url.includes("/api/v1/zones?")) return json(coverage("full"));
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);
    await screen.findAllByRole("checkbox");
    fireEvent.click(screen.getByRole("radio", { name: "2018" }));
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    fireEvent.click(await screen.findByRole("button", { name: "1 more land use layer" }));
    const row = await screen.findByRole("list", { name: "Land use: layers off on the map" });
    expect(row).toHaveTextContent("Summer vegetation (NDVI), 2018");
    expect(row).not.toHaveTextContent("2025");
    fireEvent.click(
      within(row).getByRole("button", { name: "Show on map: Summer vegetation (NDVI), 2018" }),
    );
    expect(
      screen.getByRole("checkbox", { name: "Summer vegetation (NDVI)" }),
    ).toBeChecked();
    expect(screen.getByRole("radio", { name: "2018" })).toHaveAttribute("aria-checked", "true");
  });

  it("clears the selection with Esc", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    await screen.findByText(NOT_OBSERVED);
    // Esc in the search box belongs to the search box.
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(screen.getByText(NOT_OBSERVED)).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(
      screen.getByText("Select a mapped area to see its evidence."),
    ).toBeInTheDocument();
  });

  it("keeps a module's list of switched-off layers open from place to place", async () => {
    api(coverage("full"));
    render(<App />);
    const box = await screen.findByRole("checkbox");
    fireEvent.click(box);
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "1 more flood layer" }),
    );
    expect(
      screen.getByRole("list", { name: "Flood: layers off on the map" }),
    ).toBeVisible();
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(
      await screen.findByRole("list", { name: "Flood: layers off on the map" }),
    ).toBeVisible();
  });

  it("copies the link to the view for a colleague, and says so", async () => {
    api(coverage("full"));
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<App />);
    await screen.findByRole("checkbox");
    expect(
      screen.queryByRole("button", { name: "Copy link to this view" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    await screen.findByText(NOT_OBSERVED);
    fireEvent.click(
      screen.getByRole("button", { name: "Copy link to this view" }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(/#at=27\.8,45\.6$/),
    );
    expect(await screen.findByText("Link copied")).toBeInTheDocument();
    // The link carries the view, never the account.
    expect(String(writeText.mock.calls[0])).not.toMatch(/@|token|session/i);
  });

  it("says when the link cannot be copied", async () => {
    api(coverage("full"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn(async () => Promise.reject(new Error("denied"))) },
      configurable: true,
    });
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    await screen.findByText(NOT_OBSERVED);
    fireEvent.click(
      screen.getByRole("button", { name: "Copy link to this view" }),
    );
    expect(
      await screen.findByText("Could not copy the link"),
    ).toBeInTheDocument();
  });

  it("jumps to the address search with /", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const search = screen.getByRole("searchbox");
    expect(search).toHaveAttribute("aria-keyshortcuts", "/");
    fireEvent.keyDown(document.body, { key: "/" });
    expect(search).toHaveFocus();
  });

  it("hints where to click until a place is selected", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const HINT = /Click any place on the map, or search an address/;
    expect(screen.getByText(HINT)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
  });

  it("lists the places checked under Recent places, keeping only the point (#145)", async () => {
    const { pointCalls } = api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const recent = screen.getByRole("region", { name: "Recent places" });
    expect(recent).toHaveTextContent("Places you check appear here.");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    const PLACE = "45.6000° N, 27.8000° E";
    expect(within(recent).getByRole("button", { name: PLACE })).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(RECENT_STORAGE_KEY)!)).toEqual([
      { lng: 27.8, lat: 45.6 },
    ]);
    await screen.findByText(/Selected place/);

    // Going back to it selects the point again and asks what each layer says there.
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByText(/Selected place/)).not.toBeInTheDocument();
    const before = pointCalls().length;
    fireEvent.click(within(recent).getByRole("button", { name: PLACE }));
    expect(await screen.findByText(/Selected place/)).toBeInTheDocument();
    expect(pointCalls().length).toBe(before + 1);
    // The request is a small box around the point.
    const box = new URL(String(pointCalls().at(-1)![0]), "http://x").searchParams.get("bbox")!;
    const [west, south, east, north] = box.split(",").map(Number);
    expect((west + east) / 2).toBeCloseTo(27.8, 6);
    expect((south + north) / 2).toBeCloseTo(45.6, 6);

    fireEvent.click(within(recent).getByRole("button", { name: "Clear recent places" }));
    expect(recent).toHaveTextContent("Places you check appear here.");
    expect(window.localStorage.getItem(RECENT_STORAGE_KEY)).toBeNull();
  });

  it("keeps a searched address's text out of Recent places (#70)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/v1/layers")) return json(layersBody);
        if (url.endsWith("/api/v1/geocode"))
          return json({ lng: 27.8, lat: 45.6, label: "Strada Test 1, Pechea", in_pilot: true });
        if (url.includes("/api/v1/zones?")) return json(coverage("full"));
        return json({}, 404);
      }),
    );
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Strada Test 1, Pechea" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    const recent = screen.getByRole("region", { name: "Recent places" });
    expect(await within(recent).findByRole("button", { name: "45.6000° N, 27.8000° E" })).toBeInTheDocument();
    expect(recent).not.toHaveTextContent("Strada");
    expect(window.localStorage.getItem(RECENT_STORAGE_KEY)).not.toContain("Strada");
  });

  it("keeps the evidence panel closed on a wide screen until a place is selected (#153)", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const panel = document.querySelector('[data-tour="evidence"]')!;
    const area = document.querySelector(".sheet-area")!;
    const map = screen.getByRole("main", { name: "Map" });
    const disclaimer = document.querySelector('[data-tour="limits"]')!;
    const toggle = screen.getByRole("button", { name: "Evidence panel" });
    const closed = () => {
      expect(panel).toHaveClass("min-[901px]:hidden");
      expect(area).toHaveAttribute("data-evidence", "closed");
      expect(toggle).toHaveAttribute("aria-pressed", "false");
      // The map takes the whole width, and the disclaimer stays in view under it (FR-21).
      expect(map).toHaveClass("col-start-1");
      expect(disclaimer).toHaveTextContent(DISCLAIMER);
      expect(disclaimer).not.toHaveClass("border-r");
    };
    const open = () => {
      expect(panel).not.toHaveClass("min-[901px]:hidden");
      expect(panel).toHaveClass("evidence-enter");
      expect(area).toHaveAttribute("data-evidence", "open");
      expect(toggle).toHaveAttribute("aria-pressed", "true");
      expect(map).toHaveClass("col-start-2");
      expect(disclaimer).toHaveTextContent(DISCLAIMER);
    };
    // It slides out, inert, while the map keeps its size, then the map takes its place.
    const closes = async () => {
      expect(area).toHaveAttribute("data-evidence", "closing");
      expect(panel).toHaveClass("evidence-leave");
      expect(panel).not.toHaveClass("min-[901px]:hidden");
      expect(panel).toHaveAttribute("inert");
      expect(map).toHaveClass("col-start-2");
      await waitFor(closed);
    };
    closed();
    // The phone keeps its sheet: the Evidence tab still shows the panel there.
    expect(panel).not.toHaveClass("max-[900px]:hidden");

    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    open();
    // Its own button closes it.
    fireEvent.click(await screen.findByRole("button", { name: "Clear selection" }));
    await closes();

    fireEvent.click(screen.getByRole("button", { name: "Select test zone at a place" }));
    open();
    // So does Esc.
    fireEvent.keyDown(document.body, { key: "Escape" });
    await closes();
  });

  it("hides the evidence panel and opens it again with the same place (#153)", async () => {
    // The focus moves to the Evidence button, whose tooltip measures itself; jsdom has no
    // ResizeObserver.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const area = document.querySelector(".sheet-area")!;
    const toggle = screen.getByRole("button", { name: "Evidence panel" });
    const panel = screen.getByRole("complementary", { name: "Evidence" });

    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    await within(panel).findByText(NOT_OBSERVED);
    // From the keyboard (a click with no count), the focus goes to the button that opens it again.
    fireEvent.click(within(panel).getByRole("button", { name: "Hide evidence" }), { detail: 0 });
    expect(area).toHaveAttribute("data-evidence", "closing");
    expect(toggle).toHaveFocus();
    await waitFor(() => expect(area).toHaveAttribute("data-evidence", "closed"));
    // The place stays selected: the link keeps it, and the panel comes back with its evidence.
    expect(window.location.hash).toBe("#at=27.8,45.6");
    fireEvent.click(toggle);
    expect(area).toHaveAttribute("data-evidence", "open");
    expect(within(panel).getByText(NOT_OBSERVED)).toBeInTheDocument();

    // A mouse click (a count of 1) leaves the focus alone, so no tooltip pops up over the map.
    const hide = within(panel).getByRole("button", { name: "Hide evidence" });
    hide.focus();
    fireEvent.click(hide, { detail: 1 });
    expect(toggle).not.toHaveFocus();
    await waitFor(() => expect(area).toHaveAttribute("data-evidence", "closed"));
    fireEvent.click(toggle);
    expect(area).toHaveAttribute("data-evidence", "open");

    // The button hides it too, and selecting the same place again opens it.
    fireEvent.click(toggle);
    await waitFor(() => expect(area).toHaveAttribute("data-evidence", "closed"));
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(area).toHaveAttribute("data-evidence", "open");

    // With nothing selected, the button opens the steps and "How to read the evidence".
    fireEvent.click(within(panel).getByRole("button", { name: "Clear selection" }));
    await waitFor(() => expect(area).toHaveAttribute("data-evidence", "closed"));
    fireEvent.click(toggle);
    expect(area).toHaveAttribute("data-evidence", "open");
    expect(panel).toHaveTextContent("Select a mapped area to see its evidence.");
  });

  it("closes the evidence panel at once when the system asks for reduced motion (#153)", async () => {
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: query === "(prefers-reduced-motion: reduce)",
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const area = document.querySelector(".sheet-area")!;
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(area).toHaveAttribute("data-evidence", "open");
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(area).toHaveAttribute("data-evidence", "closed");
  });

  it("opens the evidence panel for a place in a shared link (#153)", async () => {
    window.location.hash = "#at=27.8,45.6";
    try {
      api(coverage("full"));
      render(<App />);
      await screen.findByRole("checkbox");
      expect(document.querySelector('[data-tour="evidence"]')).not.toHaveClass("min-[901px]:hidden");
    } finally {
      window.location.hash = "";
    }
  });

  it("folds the layers card on the map and opens it again (#145)", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const card = document.getElementById("layers-card")!;
    const toggle = screen
      .getAllByRole("button", { name: "Layers" })
      .find((button) => button.getAttribute("aria-controls") === "layers-card")!;
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(card).not.toHaveClass("min-[901px]:hidden");
    fireEvent.click(screen.getByRole("button", { name: "Hide layers" }));
    expect(card).toHaveClass("min-[901px]:hidden");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    // A switched-on layer stays on the map while its card is folded.
    expect(screen.getByRole("checkbox", { name: layersBody.layers[0].title })).toBeChecked();
    fireEvent.click(toggle);
    expect(card).not.toHaveClass("min-[901px]:hidden");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the legend of the switched-on layers on the map while the card is folded (#147 review)", async () => {
    const flooded = {
      ...layersBody.layers[0],
      id: "flood_delineation",
      title: "Flood extent, delineation (15 Sep 2024)",
      legend: [{ label: "Mapped as flooded", color: "#1d4ed8" }],
      sample: false,
      tiles: { ...layersBody.layers[0].tiles, source_layer: "flood_delineation" },
    };
    const off = {
      ...layersBody.layers[0],
      id: "flood_zone",
      title: "Official flood-hazard zone, 1% probability",
      hazard_type: "flood_hazard_zone",
      default_visible: false,
      legend: [{ label: "Modelled 1% flood zone", color: "#1d4ed8" }],
      sample: false,
      tiles: { ...layersBody.layers[0].tiles, source_layer: "flood_zone" },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/v1/layers")) return json({ layers: [flooded, off] });
        if (url.includes("/api/v1/zones?")) return json(coverage("full"));
        return json({}, 404);
      }),
    );
    render(<App />);
    await screen.findAllByRole("checkbox");
    // While the card is open, its rows hold the legends, so the map shows no second one.
    expect(screen.queryByRole("region", { name: "Map legend" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hide layers" }));
    const legend = screen.getByRole("region", { name: "Map legend" });
    // Wide screens only: below 900 px the sheet holds the layers and their legends.
    expect(legend).toHaveClass("hidden", "min-[901px]:flex");
    expect(
      within(legend).getByRole("list", { name: `Legend: ${flooded.title}` }),
    ).toHaveTextContent("Mapped as flooded");
    expect(within(legend).getByText(COVERAGE_LEGEND)).toBeInTheDocument();
    // A switched-off layer draws nothing, so its legend stays out.
    expect(within(legend).queryByText(off.title)).not.toBeInTheDocument();
    expect(within(legend).queryByText("Modelled 1% flood zone")).not.toBeInTheDocument();

    // Opening the card again leaves one legend, in the card.
    const toggle = screen
      .getAllByRole("button", { name: "Layers" })
      .find((button) => button.getAttribute("aria-controls") === "layers-card")!;
    fireEvent.click(toggle);
    expect(screen.queryByRole("region", { name: "Map legend" })).not.toBeInTheDocument();

    // With no layer on, the folded card leaves nothing on the map.
    fireEvent.click(screen.getByRole("checkbox", { name: flooded.title }));
    fireEvent.click(toggle);
    expect(screen.queryByRole("region", { name: "Map legend" })).not.toBeInTheDocument();
  });

  it("puts the cursor in the address search from Check a place (#145)", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Check a place" }));
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });

  it("switches between evidence and layers on a narrow screen, and opens the evidence on a click", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    const panel = screen.getByRole("group", { name: "Panel" });
    const evidenceTab = within(panel).getByRole("button", { name: "Evidence" });
    const layersTab = within(panel).getByRole("button", { name: "Layers" });
    const evidence = screen.getByRole("complementary", { name: "Evidence" });
    const layers = screen.getByRole("complementary", { name: "Layers" });
    expect(evidenceTab).toHaveAttribute("aria-pressed", "true");
    expect(layers.parentElement).toHaveClass("max-[900px]:hidden");
    fireEvent.click(layersTab);
    expect(layersTab).toHaveAttribute("aria-pressed", "true");
    expect(evidence.parentElement).toHaveClass("max-[900px]:hidden");
    expect(layers.parentElement).not.toHaveClass("max-[900px]:hidden");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(evidenceTab).toHaveAttribute("aria-pressed", "true");
  });

  it("resizes the phone sheet with its handle, and opens it when a place is selected", async () => {
    api(coverage("full"));
    const { container } = render(<App />);
    await screen.findByRole("checkbox");
    const area = container.querySelector(".sheet-area");
    expect(area).toHaveAttribute("data-sheet", "half");
    fireEvent.click(screen.getByRole("button", { name: "Enlarge the panel" }));
    expect(area).toHaveAttribute("data-sheet", "full");
    fireEvent.click(screen.getByRole("button", { name: "Show the map" }));
    expect(area).toHaveAttribute("data-sheet", "peek");
    expect(screen.getByRole("button", { name: "Open the panel" })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(area).toHaveAttribute("data-sheet", "half");
    // A tab tapped while the sheet is down also opens it.
    fireEvent.click(screen.getByRole("button", { name: "Enlarge the panel" }));
    fireEvent.click(screen.getByRole("button", { name: "Show the map" }));
    expect(area).toHaveAttribute("data-sheet", "peek");
    fireEvent.click(within(screen.getByRole("group", { name: "Panel" })).getByRole("button", { name: "Layers" }));
    expect(area).toHaveAttribute("data-sheet", "half");
  });

  it("offers no comparison while no two layers share a hazard", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    expect(screen.queryByRole("button", { name: "Compare" })).not.toBeInTheDocument();
  });

  describe("side-by-side comparison", () => {
    const second = {
      ...layersBody.layers[0],
      id: "sample_flood_history_v1",
      title: "SAMPLE DATA: second flood placeholder (not real)",
      attribution: "Second sample fixture",
      default_visible: false,
      tiles: { ...layersBody.layers[0].tiles, source_layer: "sample_flood_history_v1" },
    };
    function twoLayers() {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url.endsWith("/api/v1/layers")) return json({ layers: [layersBody.layers[0], second] });
          if (url.includes("/api/v1/zones?")) return json(coverage("full"));
          return json({}, 404);
        }),
      );
    }

    it("leaves the comparison's map taller when the phone sheet is full (#159)", async () => {
      twoLayers();
      const { container } = render(<App />);
      await screen.findAllByRole("checkbox");
      const area = container.querySelector(".sheet-area")!;
      fireEvent.click(screen.getByRole("button", { name: "Enlarge the panel" }));
      expect(area).toHaveAttribute("data-sheet", "full");
      expect(area).toHaveClass("max-[900px]:grid-rows-[minmax(0,1fr)_auto_calc(100%-10rem)_auto]");
      fireEvent.click(screen.getByRole("button", { name: "Compare" }));
      expect(area).toHaveClass("max-[900px]:grid-rows-[minmax(0,1fr)_auto_max(42%,calc(100%-26rem))_auto]");
      expect(area).not.toHaveClass("max-[900px]:grid-rows-[minmax(0,1fr)_auto_calc(100%-10rem)_auto]");
      // Closing the comparison gives the sheet its usual full height back.
      fireEvent.click(screen.getByRole("button", { name: "Close comparison" }));
      expect(area).toHaveClass("max-[900px]:grid-rows-[minmax(0,1fr)_auto_calc(100%-10rem)_auto]");
    });

    it("opens two layers side by side, keeps them in the link and closes", async () => {
      twoLayers();
      render(<App />);
      await screen.findAllByRole("checkbox");
      const compare = screen.getByRole("button", { name: "Compare" });
      expect(compare).toHaveAttribute("aria-pressed", "false");
      fireEvent.click(compare);
      expect(compare).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByTestId("compare")).toBeInTheDocument();
      expect(screen.getAllByTestId("map")).toHaveLength(2);
      expect(window.location.hash).toBe("#compare=sample_flood_history_v0,sample_flood_history_v1");
      expect(screen.getByText(/The map shows two layers side by side/)).toBeInTheDocument();
      // The credits of both layers stay on screen.
      expect(screen.getByText(/Left: Sample fixture \| Right: Second sample fixture/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Close comparison" }));
      expect(screen.queryByTestId("compare")).not.toBeInTheDocument();
      expect(screen.getAllByTestId("map")).toHaveLength(1);
      expect(window.location.hash).toBe("");
    });

    it("folds the layers card when a comparison opens, so it does not cover the pickers (#145)", async () => {
      twoLayers();
      render(<App />);
      await screen.findAllByRole("checkbox");
      const card = document.getElementById("layers-card")!;
      expect(card).not.toHaveClass("min-[901px]:hidden");
      fireEvent.click(screen.getByRole("button", { name: "Compare" }));
      expect(card).toHaveClass("min-[901px]:hidden");
      // Each picker shows its layer's legend, so the folded card leaves no legend of its own.
      expect(screen.queryByRole("region", { name: "Map legend" })).not.toBeInTheDocument();
      // Closing the comparison from the card leaves the card as the user set it.
      const toggle = screen
        .getAllByRole("button", { name: "Layers" })
        .find((button) => button.getAttribute("aria-controls") === "layers-card")!;
      fireEvent.click(toggle);
      expect(card).not.toHaveClass("min-[901px]:hidden");
      fireEvent.click(screen.getByRole("button", { name: "Compare" }));
      expect(screen.queryByTestId("compare")).not.toBeInTheDocument();
      expect(card).not.toHaveClass("min-[901px]:hidden");
    });

    it("opens a comparison from a shared link, and ignores one with an unknown layer", async () => {
      twoLayers();
      window.history.replaceState(null, "", "/#compare=sample_flood_history_v1,sample_flood_history_v0");
      const { unmount } = render(<App />);
      expect(await screen.findByTestId("compare")).toBeInTheDocument();
      expect(screen.getByLabelText("Left")).toHaveValue("sample_flood_history_v1");
      expect(screen.getByLabelText("Right")).toHaveValue("sample_flood_history_v0");
      unmount();
      window.history.replaceState(null, "", "/#compare=sample_flood_history_v1,gone");
      render(<App />);
      await screen.findAllByRole("checkbox");
      expect(screen.queryByTestId("compare")).not.toBeInTheDocument();
    });

    it("opens the evidence for a place clicked on either side", async () => {
      twoLayers();
      render(<App />);
      await screen.findAllByRole("checkbox");
      fireEvent.click(screen.getByRole("button", { name: "Compare" }));
      fireEvent.click(screen.getAllByRole("button", { name: "Click empty map" })[1]);
      expect(await screen.findByText(AREA_NOTE)).toBeInTheDocument();
      expect(screen.getByTestId("compare")).toBeInTheDocument();
    });

    it("gives the evidence of the two compared layers, not of the sidebar's", async () => {
      twoLayers();
      render(<App />);
      await screen.findAllByRole("checkbox");
      // Only the first layer is ticked in the sidebar; the comparison also shows the second.
      fireEvent.click(screen.getByRole("button", { name: "Compare" }));
      fireEvent.click(screen.getAllByRole("button", { name: "Click empty map" })[0]);
      expect(await screen.findByRole("region", { name: second.title })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: layersBody.layers[0].title })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /more flood layer/ })).not.toBeInTheDocument();
    });

    it("leaves the comparison when a row's Show on map is used, so that layer is on the map", async () => {
      const third = { ...second, id: "sample_flood_history_v2", title: "SAMPLE DATA: third flood placeholder (not real)" };
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url.endsWith("/api/v1/layers")) return json({ layers: [layersBody.layers[0], second, third] });
          if (url.includes("/api/v1/zones?")) return json(coverage("full"));
          return json({}, 404);
        }),
      );
      render(<App />);
      await screen.findAllByRole("checkbox");
      fireEvent.click(screen.getByRole("button", { name: "Compare" }));
      fireEvent.click(screen.getAllByRole("button", { name: "Click empty map" })[0]);
      fireEvent.click(await screen.findByRole("button", { name: "1 more flood layer" }));
      fireEvent.click(screen.getByRole("button", { name: `Show on map: ${third.title}` }));
      expect(screen.queryByTestId("compare")).not.toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: third.title })).toBeChecked();
    });
  });

  it("shows the error for a clicked place when the request fails", async () => {
    api(null);
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(
      await screen.findByText("Evidence could not be loaded. Try again."),
    ).toBeInTheDocument();
  });

  it("shows that a layer is loading until the map has its tiles", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    expect(screen.queryByText("Loading map data…")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Start loading tiles" }),
    );
    expect(screen.getByText("Loading map data…")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Finish loading tiles" }),
    );
    expect(screen.queryByText("Loading map data…")).not.toBeInTheDocument();
  });

  it("marks a layer whose tiles fail to load as not assessed and keeps the app usable", async () => {
    api(coverage("full"));
    render(<App />);
    await screen.findByRole("checkbox");
    expect(
      screen.queryByText("This layer could not be loaded."),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fail layer tiles" }));
    expect(
      await screen.findByText("This layer could not be loaded."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    const section = await screen.findByRole("region", {
      name: layersBody.layers[0].title,
    });
    expect(section).toHaveTextContent("This layer has not been assessed here.");
  });

  it("does not ask to switch on a layer when the layer list could not be loaded", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("/api/v1/zones?")
          ? json({ type: "FeatureCollection", coverage: [], features: [] })
          : json({}, 500),
      ),
    );
    render(<App />);
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    const flood = await screen.findByRole("region", { name: "Flood" });
    expect(flood).toHaveTextContent("This module has not been assessed here.");
    expect(screen.queryByText(/Switch on a layer/)).not.toBeInTheDocument();
  });
});

describe("address search (#70)", () => {
  const LABEL = "Strada Principală 12, Pechea, România";

  function api(geocode: () => Response) {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/v1/layers")) return json(layersBody);
      if (url.endsWith("/api/v1/geocode")) return geocode();
      if (url.includes("/api/v1/zones?"))
        return json({
          type: "FeatureCollection",
          coverage: [{ layer_id: "sample_flood_history_v0", status: "full" }],
          features: [],
        });
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  function searchFor(text: string) {
    fireEvent.change(screen.getByLabelText("Search an address"), {
      target: { value: text },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
  }

  it("opens a place pasted from Google Maps inside the data, and says when one is outside", async () => {
    const fetchMock = api(() => json({}, 500));
    render(<App />);
    await screen.findByRole("checkbox");
    searchFor("https://www.google.com/maps/@45.60,27.85,15z");
    const evidence = screen.getByRole("complementary", { name: "Evidence" });
    expect(
      await within(evidence).findByText(AREA_NOTE, { exact: false }),
    ).toHaveTextContent("Area around 45.6000° N, 27.8500° E.");
    expect(window.location.hash).toBe("#at=27.85,45.6");
    // The link itself never leaves the browser: only the point is asked about.
    const sent = fetchMock.mock.calls.map(([u]) => String(u));
    expect(sent.some((u) => u.includes("geocode") || u.includes("google"))).toBe(false);
    searchFor("44.43, 26.10");
    expect(
      await screen.findByText(SEARCH_MESSAGES.outside("44.4300° N, 26.1000° E")),
    ).toBeInTheDocument();
  });

  it("opens the evidence of the area around a found address", async () => {
    const fetchMock = api(() =>
      json({ lng: 27.77, lat: 45.62, label: LABEL, in_pilot: true }),
    );
    render(<App />);
    await screen.findByRole("checkbox");
    searchFor("Strada Principala 12, Pechea");

    const evidence = screen.getByRole("complementary", { name: "Evidence" });
    expect(
      await within(evidence).findByText(AREA_NOTE, { exact: false }),
    ).toHaveTextContent(`Area around ${LABEL}.`);
    // The point is looked up like a click on the map.
    const pointUrl = fetchMock.mock.calls
      .map(([u]) => String(u))
      .find((u) => u.includes("zones?"));
    expect(pointUrl).toContain("27.77");
  });

  it("clears the evidence of an earlier search when a new one finds nothing", async () => {
    let answer = () =>
      json({ lng: 27.77, lat: 45.62, label: LABEL, in_pilot: true });
    api(() => answer());
    render(<App />);
    await screen.findByRole("checkbox");
    searchFor("Strada Principala 12, Pechea");
    await screen.findByText(AREA_NOTE, { exact: false });

    answer = () =>
      json({
        lng: 21.23,
        lat: 45.75,
        label: "Timișoara, România",
        in_pilot: false,
      });
    searchFor("Timisoara");
    await screen.findByText(SEARCH_MESSAGES.outside("Timișoara, România"));
    expect(
      screen.queryByText(AREA_NOTE, { exact: false }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Select a mapped area to see its evidence."),
    ).toBeInTheDocument();
  });

  it("keeps a place clicked on the map when a search finds nothing", async () => {
    api(() =>
      json(
        { error: { code: "ADDRESS_NOT_FOUND", message: "No.", details: {} } },
        404,
      ),
    );
    render(<App />);
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    await screen.findByText(AREA_NOTE);
    searchFor("xqzw nowhere");
    await screen.findByText(SEARCH_MESSAGES.notFound);
    expect(screen.getByText(AREA_NOTE)).toBeInTheDocument();
  });

  it("keeps the rest of the app working when the geocoder is down", async () => {
    api(() =>
      json(
        {
          error: {
            code: "GEOCODER_UNAVAILABLE",
            message: "Down.",
            details: {},
          },
        },
        503,
      ),
    );
    render(<App />);
    await screen.findByRole("checkbox");
    searchFor("Strada Principala 12, Pechea");
    expect(
      await screen.findByText(SEARCH_MESSAGES.unavailable),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Click empty map" }));
    expect(await screen.findByText(AREA_NOTE)).toBeInTheDocument();
  });
});

describe("pages (#146)", () => {
  const summaryBody = {
    dataset_id: "fixture",
    dataset_version: "fixture-0",
    sample: true,
    layers: [
      {
        layer_id: "sample_flood_history_v0",
        title: layersBody.layers[0].title,
        hazard_type: "flood_history",
        observation_date: "2000-01-01",
        source_name: layersBody.layers[0].source_name,
        method_version: "fixture-0",
        dataset_version: "fixture-0",
        sample: true,
        zones: 2,
        observed_zones: 2,
        not_observed_zones: 0,
        observed_area_ha: 12.3,
        coverage_area_ha: 45.6,
        area_crs: "EPSG:32635",
        classes: [],
        measurement: null,
      },
    ],
  };

  function serve(summary: () => Response = () => json(summaryBody)) {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/v1/layers")) return json(layersBody);
      if (url.endsWith("/api/v1/summary")) return summary();
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);
    return () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/api/v1/summary")).length;
  }

  it("opens the page a link names, over the map, with the figures from GET /api/v1/summary", async () => {
    const summaryCalls = serve();
    window.history.replaceState(null, "", "/#page=flood");
    render(<App />);
    const page = await screen.findByRole("main", { name: "Flood" });
    expect(await within(page).findByLabelText(`${layersBody.layers[0].title}: 12.3 ha`)).toBeInTheDocument();
    expect(within(page).getByRole("status")).toHaveTextContent("SAMPLE DATA");
    // The map stays loaded underneath, hidden from the keyboard and screen readers.
    const map = document.querySelector(".sheet-area")!;
    expect(map).toHaveAttribute("inert");
    expect(map).toHaveClass("invisible");
    expect(summaryCalls()).toBe(1);
    expect(window.location.hash).toBe("#page=flood");
  });

  it("moves between pages from the menu, asks for the figures once and comes back to the map", async () => {
    const summaryCalls = serve();
    render(<App />);
    await screen.findByRole("checkbox", { name: layersBody.layers[0].title });
    // The map alone needs no figures.
    expect(summaryCalls()).toBe(0);
    const nav = screen.getByRole("navigation", { name: "Main" });
    fireEvent.click(within(nav).getByRole("button", { name: "Overview" }));
    expect(await screen.findByRole("main", { name: "Overview" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#page=overview");
    fireEvent.click(within(nav).getByRole("button", { name: "Ground stability" }));
    expect(await screen.findByText("No ground stability layer is served, so it is not assessed.")).toBeInTheDocument();
    expect(summaryCalls()).toBe(1);
    fireEvent.click(within(nav).getByRole("button", { name: "Map" }));
    expect(screen.queryByRole("main", { name: "Ground stability" })).not.toBeInTheDocument();
    expect(document.querySelector(".sheet-area")).not.toHaveAttribute("inert");
    expect(within(nav).getByRole("button", { name: "Map" })).toHaveAttribute("aria-current", "page");
    expect(window.location.hash).toBe("");
  });

  it("keeps the map working when the summary fails, and tries again on request", async () => {
    let fail = true;
    const summaryCalls = serve(() =>
      fail
        ? json({ error: { code: "SUMMARY_UNAVAILABLE", message: "The summary of the dataset is not available." } }, 503)
        : json(summaryBody),
    );
    window.history.replaceState(null, "", "/#page=overview");
    render(<App />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The summary of the dataset is not available.");
    fail = false;
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("2 mapped areas · 12.3 ha")).toBeInTheDocument();
    expect(summaryCalls()).toBe(2);
    fireEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Map" }));
    expect(screen.getByRole("checkbox", { name: layersBody.layers[0].title })).toBeInTheDocument();
  });

  it("goes back to the map for Check a place, a recent place and the guide", async () => {
    serve();
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([{ lng: 27.8, lat: 45.6 }]));
    window.history.replaceState(null, "", "/#page=sources");
    render(<App />);
    await screen.findByRole("main", { name: "Sources and method" });
    fireEvent.click(screen.getAllByRole("button", { name: "Check a place" })[0]);
    expect(screen.queryByRole("main", { name: "Sources and method" })).not.toBeInTheDocument();

    fireEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Flood" }));
    await screen.findByRole("main", { name: "Flood" });
    const recent = screen.getAllByRole("region", { name: "Recent places" })[0];
    fireEvent.click(within(recent).getByRole("button", { name: "45.6000° N, 27.8000° E" }));
    expect(screen.queryByRole("main", { name: "Flood" })).not.toBeInTheDocument();
    expect(window.location.hash).toBe("#at=27.8,45.6");
  });
});
