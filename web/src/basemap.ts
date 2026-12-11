import type { StyleSpecification } from 'maplibre-gl'

// Pechea, Galați County (PRD decision D-01), as [lon, lat].
export const PILOT_CENTER: [number, number] = [27.8, 45.63]
export const PILOT_ZOOM = 11
// Where address search flies to (#112): about 4 km across, so the map shows the area around the
// address with its mapped zones, as the evidence panel says. The 200 m cells are still visible.
export const SEARCH_ZOOM = 13

export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'

// Basemap: OpenStreetMap standard raster tiles (PRD decision D-12).
// The OSM tile usage policy allows light use like development and the demo, not heavy
// production traffic. Revisit D-12 before the app gets real traffic.
export const BASEMAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: OSM_ATTRIBUTION,
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
}
