import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DISCLAIMER } from './copy'
import { MethodologyDialog } from './Methodology'
import type { Layer } from './types'

const layer: Layer = {
  id: 'test_layer',
  title: 'Test layer (not real)',
  hazard_type: 'flood_history',
  default_visible: true,
  observation_date: '2000-01-01',
  sensor: null,
  source_name: 'Test source (not real)',
  source_url: 'https://example.org/source',
  attribution: 'Test citation (not real)',
  meaning: 'Test meaning.',
  limitations: ['Test limitation.'],
  legend: [],
  feature_count: 0,
  coverage: { type: 'Polygon', coordinates: [] },
  method_version: 'test-0',
  dataset_version: 'v0',
  sample: true,
  tiles: {
    url: '/api/v1/tiles/test_layer/{z}/{x}/{y}.mvt',
    source_layer: 'test_layer',
    minzoom: 8,
    maxzoom: 14,
  },
  grid_id: null,
}

/** A button that opens the dialog, as "Sources and method" in the menu does (AppMenu.tsx). */
function Methodology({ layers }: { layers: Layer[] }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Sources
      </button>
      <MethodologyDialog layers={layers} open={open} onOpenChange={setOpen} />
    </>
  )
}

const openDialog = () => {
  const button = screen.getByRole('button', { name: 'Sources' })
  fireEvent.click(button)
  return button
}

describe('MethodologyDialog', () => {
  it('shows the source, date, method, limitations and citation of each layer', () => {
    render(<Methodology layers={[layer]} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    openDialog()

    const dialog = screen.getByRole('dialog', { name: 'Sources and method' })
    expect(dialog).toHaveTextContent(DISCLAIMER)
    const section = within(dialog).getByRole('region', { name: layer.title })
    for (const text of ['2000-01-01', 'Not available', 'test-0 · dataset v0', layer.attribution, layer.meaning, 'Test limitation.', 'Sample'])
      expect(section).toHaveTextContent(text)
    expect(within(section).getByRole('link', { name: layer.source_name })).toHaveAttribute('href', layer.source_url)
  })

  it('describes the CEMS preparation only when a CEMS layer is served', () => {
    const { rerender } = render(<Methodology layers={[layer]} />)
    openDialog()
    expect(screen.queryByText(/Copernicus EMS layers are prepared/)).not.toBeInTheDocument()
    rerender(<Methodology layers={[{ ...layer, method_version: 'cems-ingest-0.1' }]} />)
    expect(screen.getByText(/Copernicus EMS layers are prepared/)).toBeInTheDocument()
  })

  it('never calls an area safe', () => {
    render(<Methodology layers={[layer]} />)
    openDialog()
    const text = screen.getByRole('dialog').textContent ?? ''
    expect(text.match(/safe/g)).toHaveLength(2)
    expect(text.match(/does not mean the area is safe/g)).toHaveLength(2)
    expect(text).not.toMatch(/low risk/i)
  })

  it('can be closed and reopened', () => {
    render(<Methodology layers={[layer]} />)
    const button = openDialog()
    fireEvent.click(button)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.click(button)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
