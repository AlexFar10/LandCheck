import type { Geometry, Position } from 'geojson'
import type { BBox } from './api'

function positions(geometry: Geometry): Position[] {
  switch (geometry.type) {
    case 'Point':
      return [geometry.coordinates]
    case 'MultiPoint':
    case 'LineString':
      return geometry.coordinates
    case 'MultiLineString':
    case 'Polygon':
      return geometry.coordinates.flat()
    case 'MultiPolygon':
      return geometry.coordinates.flat(2)
    case 'GeometryCollection':
      return geometry.geometries.flatMap(positions)
  }
}

/** Smallest west,south,east,north box that contains the geometry. */
export function bboxOf(geometry: Geometry): BBox {
  const points = positions(geometry)
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** Whether a ring (first point repeated last, or not) contains the point, by ray casting. */
function ringContains(ring: Position[], lng: number, lat: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function polygonContains(rings: Position[][], lng: number, lat: number): boolean {
  const [outer, ...holes] = rings
  return Boolean(outer) && ringContains(outer, lng, lat) && !holes.some((hole) => ringContains(hole, lng, lat))
}

/** Whether a coverage area contains the point. Polygons only: a point or line covers no area.
 * Like the API's has_data check, used to say a pasted place is outside the data. */
export function covers(geometry: Geometry, lng: number, lat: number): boolean {
  switch (geometry.type) {
    case 'Polygon':
      return polygonContains(geometry.coordinates, lng, lat)
    case 'MultiPolygon':
      return geometry.coordinates.some((rings) => polygonContains(rings, lng, lat))
    case 'GeometryCollection':
      return geometry.geometries.some((g) => covers(g, lng, lat))
    default:
      return false
  }
}
