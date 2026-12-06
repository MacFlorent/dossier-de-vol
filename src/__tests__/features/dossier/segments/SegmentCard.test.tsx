import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SegmentCard } from '@/features/dossier/segments/SegmentCard'
import type { FlightSegment } from '@/types/dossier'

function makeSegment(overrides: Partial<FlightSegment> = {}): FlightSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270, ...overrides }
}

describe('SegmentCard', () => {
  it('renders the segment name as an editable input', () => {
    render(<SegmentCard segment={makeSegment({ name: 'Toussus-Granville' })} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByDisplayValue('Toussus-Granville')).toBeInTheDocument()
  })

  it('renders distance, heading and wind inputs', () => {
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByLabelText(/Dist \(nm\)/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Cap°M/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/direction du vent/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/force du vent/i)).toBeInTheDocument()
  })

  it('does not render a notes field', () => {
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.queryByPlaceholderText(/Notes/i)).not.toBeInTheDocument()
  })

  it('shows computed GS and duration with no wind', () => {
    render(<SegmentCard segment={makeSegment({ distanceNm: 120 })} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByText('120 kt')).toBeInTheDocument()
    expect(screen.getByText('1h00')).toBeInTheDocument()
  })

  it('displays zero distance and heading as 0, not blank', () => {
    render(<SegmentCard segment={makeSegment({ distanceNm: 0, headingMagDeg: 0 })} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByLabelText(/Dist \(nm\)/i)).toHaveValue('0')
    expect(screen.getByLabelText(/Cap°M/i)).toHaveValue('0')
  })

  it('calls onChange when distance is edited', async () => {
    const onChange = vi.fn()
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={onChange} />)
    const distInput = screen.getByLabelText(/Dist \(nm\)/i)
    await userEvent.clear(distInput)
    await userEvent.type(distInput, '50')
    expect(onChange).toHaveBeenCalled()
  })

  it('does not call onChange and shows an error when the distance is not a number', async () => {
    const onChange = vi.fn()
    render(<SegmentCard segment={makeSegment({ distanceNm: 45 })} tas={120} isLastEnroute={false} onChange={onChange} />)
    const distInput = screen.getByLabelText(/Dist \(nm\)/i)
    await userEvent.clear(distInput)
    onChange.mockClear()
    await userEvent.type(distInput, 'abc')
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText('Nombre ≥ 0 attendu')).toBeInTheDocument()
  })

  it('calls onChange when the segment name is edited', async () => {
    const onChange = vi.fn()
    render(<SegmentCard segment={makeSegment({ name: 'Vol' })} tas={120} isLastEnroute={false} onChange={onChange} />)
    const nameInput = screen.getByDisplayValue('Vol')
    await userEvent.type(nameInput, 'X')
    expect(onChange).toHaveBeenCalled()
  })

  it('collapses to a one-line summary and hides the input grid', async () => {
    render(<SegmentCard segment={makeSegment({ name: "L'Aigle-Flers", distanceNm: 50 })} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /replier segment/i }))
    expect(screen.queryByLabelText(/Dist \(nm\)/i)).not.toBeInTheDocument()
    expect(screen.getByText(/L'Aigle-Flers · 50 nm · 120 kt · 0h25/)).toBeInTheDocument()
  })

  it('expands again and restores the input grid', async () => {
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /replier segment/i }))
    await userEvent.click(screen.getByRole('button', { name: /déplier segment/i }))
    expect(screen.getByLabelText(/Dist \(nm\)/i)).toBeInTheDocument()
  })

  it('shows an ALT badge and disables remove/move for an ALTERNATE segment', () => {
    render(<SegmentCard segment={makeSegment({ role: 'ALTERNATE' })} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByText('ALT')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /supprimer segment/i })).toBeDisabled()
    expect(screen.queryByRole('button', { name: '↑' })).not.toBeInTheDocument()
  })

  it('renders the alternate label as static text and hides the name input when alternateLabel is provided', () => {
    render(<SegmentCard segment={makeSegment({ role: 'ALTERNATE', name: 'Déroutement' })} tas={120} isLastEnroute={false}
      onChange={vi.fn()} alternateLabel="Déroutement planifié LFPO Paris Orly" />)
    expect(screen.getByText('Déroutement planifié LFPO Paris Orly')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Nom du segment')).not.toBeInTheDocument()
  })

  it('falls back to the raw segment name when no alternateLabel is provided for an ALTERNATE segment', () => {
    render(<SegmentCard segment={makeSegment({ role: 'ALTERNATE', name: 'Déroutement' })} tas={120} isLastEnroute={false}
      onChange={vi.fn()} />)
    expect(screen.getByText('Déroutement')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Nom du segment')).not.toBeInTheDocument()
  })

  it('shows the alternate label in the collapsed summary', async () => {
    render(<SegmentCard segment={makeSegment({ role: 'ALTERNATE', name: 'Déroutement', distanceNm: 20 })} tas={120} isLastEnroute={false}
      onChange={vi.fn()} alternateLabel="Déroutement planifié LFPO Paris Orly" />)
    await userEvent.click(screen.getByRole('button', { name: /replier segment/i }))
    expect(screen.getByText(/Déroutement planifié LFPO Paris Orly · 20 nm/)).toBeInTheDocument()
  })

  it('disables remove when isLastEnroute is true', () => {
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={true} onChange={vi.fn()} onRemove={vi.fn()} />)
    expect(screen.getByRole('button', { name: /supprimer segment/i })).toBeDisabled()
  })

  it('calls onRemove when the remove button is clicked and enabled', async () => {
    const onRemove = vi.fn()
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={vi.fn()} onRemove={onRemove} />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer segment/i }))
    expect(onRemove).toHaveBeenCalledOnce()
  })

  it('renders the remove button as a trash icon, not a text glyph', () => {
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={vi.fn()} onRemove={vi.fn()} />)
    const button = screen.getByRole('button', { name: /supprimer segment/i })
    expect(button.querySelector('svg')).toBeInTheDocument()
    expect(button).not.toHaveTextContent('✕')
  })

  it('calls onMoveUp/onMoveDown when clicked and enabled', async () => {
    const onMoveUp = vi.fn()
    const onMoveDown = vi.fn()
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={vi.fn()}
      onMoveUp={onMoveUp} onMoveDown={onMoveDown} canMoveUp={true} canMoveDown={true} />)
    await userEvent.click(screen.getByRole('button', { name: '↑' }))
    await userEvent.click(screen.getByRole('button', { name: '↓' }))
    expect(onMoveUp).toHaveBeenCalledOnce()
    expect(onMoveDown).toHaveBeenCalledOnce()
  })

  it('shows a warning indicator when GS is zero or negative', () => {
    const seg = makeSegment({ headingMagDeg: 270, wind: { directionDeg: 270, speedKt: 500 } })
    render(<SegmentCard segment={seg} tas={20} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByText(/⚠/)).toBeInTheDocument()
  })

  it('shows "—" for GS, WCA and duration when the TAS is unknown', () => {
    render(<SegmentCard segment={makeSegment({ name: 'Vol', distanceNm: 50 })} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByText('GS:').textContent).toBe('GS: —')
    expect(screen.getByText('WCA:').textContent).toBe('WCA: —')
    expect(screen.getByText('Durée:').textContent).toBe('Durée: —')
  })

  it('shows "—" for GS, WCA and duration when the heading is missing', () => {
    render(<SegmentCard segment={makeSegment({ headingMagDeg: undefined })} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByText('GS:').textContent).toBe('GS: —')
    expect(screen.getByText('Durée:').textContent).toBe('Durée: —')
  })

  it('shows an empty distance field and no "undefined" when the distance is missing', async () => {
    const { container } = render(
      <SegmentCard segment={makeSegment({ name: 'Vol', distanceNm: undefined })} tas={120} isLastEnroute={false} onChange={vi.fn()} />,
    )
    expect(screen.getByLabelText(/Dist \(nm\)/i)).toHaveValue('')
    await userEvent.click(screen.getByRole('button', { name: 'Replier segment' }))
    expect(screen.getByText('Vol · — nm')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })

  it('removes the wind key when the wind is cleared', async () => {
    const onChange = vi.fn()
    const segment = makeSegment({ wind: { directionDeg: 270, speedKt: 10 } })
    render(<SegmentCard segment={segment} tas={120} isLastEnroute={false} onChange={onChange} />)
    await userEvent.clear(screen.getByLabelText(/Direction du vent/i))
    await userEvent.clear(screen.getByLabelText(/Force du vent/i))
    const last = onChange.mock.calls.at(-1)![0] as FlightSegment
    expect('wind' in last).toBe(false)
  })

  it('leaves speed and duration out of the collapsed summary when the TAS is unknown', async () => {
    render(<SegmentCard segment={makeSegment({ name: 'Vol', distanceNm: 50 })} isLastEnroute={false} onChange={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Replier segment' }))
    expect(screen.getByText('Vol · 50 nm')).toBeInTheDocument()
  })

  it.each([
    ['Dist (nm)', 'distanceNm'],
    ['Cap°M', 'headingMagDeg'],
  ] as const)('leaves %s out of the segment when cleared, and shows "Durée: —"', async (label, key) => {
    const onChange = vi.fn()
    const { rerender } = render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={onChange} />)
    await userEvent.clear(screen.getByLabelText(label))
    const last = onChange.mock.calls.at(-1)![0] as FlightSegment
    expect(key in last).toBe(false)
    rerender(<SegmentCard segment={last} tas={120} isLastEnroute={false} onChange={onChange} />)
    expect(screen.getByText('Durée:').textContent).toBe('Durée: —')
  })

  it.each([
    ['Dist (nm)', 'distanceNm'],
    ['Cap°M', 'headingMagDeg'],
  ] as const)('parses a decimal comma in %s', async (label, key) => {
    const onChange = vi.fn()
    render(<SegmentCard segment={makeSegment({ [key]: undefined })} tas={120} isLastEnroute={false} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(label), { target: { value: '12,5' } })
    expect((onChange.mock.calls.at(-1)![0] as FlightSegment)[key]).toBe(12.5)
  })
})
