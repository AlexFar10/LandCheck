import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BASEMAP_TIMEOUT_MS, drawExportMap } from './exportMap'
import { exportView } from './exportStyle'

// Stands in for MapLibre, which needs WebGL. Each test fires the events the real map would.
const maps = vi.hoisted(() => [] as FakeMap[])
interface FakeMap {
  fire: (event: string, data?: unknown) => void
  removeLayer: ReturnType<typeof vi.fn>
  remove: ReturnType<typeof vi.fn>
}
vi.mock('./maplibre-worker', () => ({}))
vi.mock('maplibre-gl', () => ({
  Map: class {
    handlers: Record<string, (data: unknown) => void> = {}
    removeLayer = vi.fn()
    removeSource = vi.fn()
    remove = vi.fn()
    constructor() {
      maps.push(this)
    }
    on(event: string, handler: (data: unknown) => void) {
      this.handlers[event] = handler
    }
    fire(event: string, data: unknown = {}) {
      this.handlers[event](data)
    }
    getCanvas() {
      return { toDataURL: () => 'data:image/png;base64,AA==' }
    }
  },
}))

const view = exportView({ lng: 27.8, lat: 45.63 }, null)
const draw = (signal = new AbortController().signal) => {
  const result = drawExportMap({ version: 8, sources: {}, layers: [] }, view, signal)
  return { result, map: maps.at(-1)! }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  expect(maps.at(-1)!.remove).toHaveBeenCalledOnce()
  expect(document.body.children).toHaveLength(0)
})

describe('drawExportMap', () => {
  it('returns the drawn map', async () => {
    const { result, map } = draw()
    map.fire('idle')
    expect(await result).toEqual({ image: 'data:image/png;base64,AA==', basemap: true })
    expect(map.removeLayer).not.toHaveBeenCalled()
  })

  it('drops a basemap that fails, once', async () => {
    const { result, map } = draw()
    map.fire('error', { sourceId: 'osm' })
    map.fire('error', { sourceId: 'osm' })
    map.fire('idle')
    expect((await result).basemap).toBe(false)
    expect(map.removeLayer).toHaveBeenCalledExactlyOnceWith('osm')
  })

  it('drops a basemap that is too slow', async () => {
    const { result, map } = draw()
    vi.advanceTimersByTime(BASEMAP_TIMEOUT_MS - 1)
    expect(map.removeLayer).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(map.removeLayer).toHaveBeenCalledWith('osm')
    map.fire('idle')
    expect((await result).basemap).toBe(false)
  })

  it('fails when a layer cannot be drawn', async () => {
    const { result, map } = draw()
    map.fire('error', { sourceId: 'zones-cems', error: { message: 'bad data' } })
    await expect(result).rejects.toThrow('bad data')
  })

  it('stops when the export is cancelled', async () => {
    const controller = new AbortController()
    const { result } = draw(controller.signal)
    controller.abort()
    await expect(result).rejects.toThrow()
  })
})
