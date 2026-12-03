import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PerfTablePreview } from '@/features/aircraft/PerfTablePreview'

const table = (patch: object) =>
  JSON.stringify({
    weightsKg: [800],
    pressureAltitudesFt: [0, 2000],
    oatsC: [15],
    valuesM: [[[250], [300]]],
    ...patch,
  })

describe('PerfTablePreview', () => {
  it('draws the values of a table', () => {
    render(<PerfTablePreview json={table({})} />)
    expect(screen.getByText('250')).toBeInTheDocument()
    expect(screen.getByText('300')).toBeInTheDocument()
  })

  it('renders a dash instead of crashing on a non-number cell', () => {
    render(<PerfTablePreview json={table({ valuesM: [[[{ x: 1 }], ['abc']]] })} />)
    expect(screen.getAllByText('—')).toHaveLength(2)
  })

  it('does not warn about duplicate keys when pressure altitudes repeat while typing', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      render(<PerfTablePreview json={table({ pressureAltitudesFt: [0, 0], valuesM: [[[250], [300]]] })} />)
      expect(error).not.toHaveBeenCalled()
    } finally {
      error.mockRestore()
    }
  })
})
