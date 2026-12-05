import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MapLoading } from './MapLoading'

describe('MapLoading', () => {
  it('shows nothing when no layer is loading', () => {
    render(<MapLoading titles={[]} />)
    expect(screen.queryByTestId('map-loading')).not.toBeInTheDocument()
  })

  it('names the one layer that is loading', () => {
    render(<MapLoading titles={['Summer vegetation (NDVI), 2019']} />)
    expect(screen.getByTestId('map-loading')).toHaveTextContent('Loading Summer vegetation (NDVI), 2019…')
  })

  it('counts several layers', () => {
    render(<MapLoading titles={['A', 'B', 'C']} />)
    expect(screen.getByTestId('map-loading')).toHaveTextContent('Loading 3 layers…')
  })
})
