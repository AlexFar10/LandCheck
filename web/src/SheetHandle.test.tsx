import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SheetHandle } from './SheetHandle'

describe('SheetHandle', () => {
  it('names what a tap does and changes the size on a tap', () => {
    const onSheet = vi.fn()
    render(<SheetHandle sheet="half" onSheet={onSheet} />)
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge the panel' }))
    expect(onSheet).toHaveBeenCalledWith('full')
  })

  it('grows on a drag up and shrinks on a drag down, without also counting a tap', () => {
    const onSheet = vi.fn()
    const { rerender } = render(<SheetHandle sheet="half" onSheet={onSheet} />)
    const handle = screen.getByRole('button', { name: 'Enlarge the panel' })
    fireEvent.pointerDown(handle, { clientY: 500, pointerId: 1 })
    fireEvent.pointerUp(handle, { clientY: 420, pointerId: 1 })
    fireEvent.click(handle)
    expect(onSheet).toHaveBeenCalledTimes(1)
    expect(onSheet).toHaveBeenLastCalledWith('full')

    rerender(<SheetHandle sheet="full" onSheet={onSheet} />)
    fireEvent.pointerDown(handle, { clientY: 300, pointerId: 1 })
    fireEvent.pointerUp(handle, { clientY: 380, pointerId: 1 })
    fireEvent.click(handle)
    expect(onSheet).toHaveBeenCalledTimes(2)
    expect(onSheet).toHaveBeenLastCalledWith('half')
  })

  it('treats a short drag as a tap', () => {
    const onSheet = vi.fn()
    render(<SheetHandle sheet="peek" onSheet={onSheet} />)
    const handle = screen.getByRole('button', { name: 'Open the panel' })
    expect(handle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.pointerDown(handle, { clientY: 500, pointerId: 1 })
    fireEvent.pointerUp(handle, { clientY: 490, pointerId: 1 })
    fireEvent.click(handle)
    expect(onSheet).toHaveBeenCalledTimes(1)
    expect(onSheet).toHaveBeenCalledWith('half')
  })
})
