import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import { WindDialModal } from '../../components/ui/WindDialModal'

function stubRect(svg: Element) {
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON() { return {} },
  })
}

describe('WindDialModal', () => {
  it('does not render an arrow when value is undefined', () => {
    const { container } = render(<WindDialModal open value={undefined} onChange={vi.fn()} onClose={vi.fn()} />)
    expect(container.querySelector('line[data-testid="wind-arrow"]')).not.toBeInTheDocument()
  })

  it('does not render an arrow when speedKt is 0', () => {
    const { container } = render(
      <WindDialModal open value={{ directionDeg: 90, speedKt: 0 }} onChange={vi.fn()} onClose={vi.fn()} />
    )
    expect(container.querySelector('line[data-testid="wind-arrow"]')).not.toBeInTheDocument()
  })

  it('does not render an arrow when speedKt rounds down to 0', () => {
    const { container } = render(
      <WindDialModal open value={{ directionDeg: 90, speedKt: 0.4 }} onChange={vi.fn()} onClose={vi.fn()} />
    )
    expect(container.querySelector('line[data-testid="wind-arrow"]')).not.toBeInTheDocument()
  })

  it('renders an arrow when speedKt is greater than 0', () => {
    const { container } = render(
      <WindDialModal open value={{ directionDeg: 90, speedKt: 15 }} onChange={vi.fn()} onClose={vi.fn()} />
    )
    expect(container.querySelector('line[data-testid="wind-arrow"]')).toBeInTheDocument()
  })

  it('calls onChange with the wind computed from the pointerdown position', () => {
    const onChange = vi.fn()
    const { container } = render(<WindDialModal open value={undefined} onChange={onChange} onClose={vi.fn()} />)
    const svg = container.querySelector('svg')!
    stubRect(svg)
    fireEvent.pointerDown(svg, { clientX: 180, clientY: 100, buttons: 1 })
    // center (100,100), dx=80, dy=0 → due east, at the 80px radius (max 30kt)
    expect(onChange).toHaveBeenCalledWith({ directionDeg: 90, speedKt: 30 })
  })

  it('keeps calling onChange on pointermove while dragging', () => {
    const onChange = vi.fn()
    const { container } = render(<WindDialModal open value={undefined} onChange={onChange} onClose={vi.fn()} />)
    const svg = container.querySelector('svg')!
    stubRect(svg)
    fireEvent.pointerDown(svg, { clientX: 100, clientY: 100, buttons: 1 })
    fireEvent.pointerMove(svg, { clientX: 100, clientY: 20, buttons: 1 })
    // dx=0, dy=-80 → due north
    expect(onChange).toHaveBeenLastCalledWith({ directionDeg: 0, speedKt: 30 })
  })

  it('ignores pointermove when no button is pressed', () => {
    const onChange = vi.fn()
    const { container } = render(<WindDialModal open value={undefined} onChange={onChange} onClose={vi.fn()} />)
    const svg = container.querySelector('svg')!
    stubRect(svg)
    fireEvent.pointerMove(svg, { clientX: 100, clientY: 20, buttons: 0 })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('ignores pointerdown from a non-primary button (e.g. right-click)', () => {
    const onChange = vi.fn()
    const { container } = render(<WindDialModal open value={undefined} onChange={onChange} onClose={vi.fn()} />)
    const svg = container.querySelector('svg')!
    stubRect(svg)
    fireEvent.pointerDown(svg, { clientX: 180, clientY: 100, button: 2 })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows the title "Vent"', () => {
    const { getByRole } = render(<WindDialModal open value={undefined} onChange={vi.fn()} onClose={vi.fn()} />)
    expect(getByRole('heading', { name: 'Vent' })).toBeInTheDocument()
  })
})
