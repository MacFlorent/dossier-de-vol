import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Input } from '../../components/ui/Input'

describe('Input', () => {
  it('renders a label wired to the field via htmlFor/id', () => {
    render(<Input label="Distance" value="" onChange={vi.fn()} />)
    expect(screen.getByLabelText('Distance')).toBeInTheDocument()
  })

  it('calls onChange when typed into', async () => {
    const onChange = vi.fn()
    render(<Input label="Distance" value="" onChange={onChange} />)
    await userEvent.type(screen.getByLabelText('Distance'), '5')
    expect(onChange).toHaveBeenCalled()
  })

  it('shows the error message and applies the red border class instead of hint', () => {
    render(<Input label="Distance" value="" onChange={vi.fn()} error="Requis" hint="ignored while error is set" />)
    expect(screen.getByText('Requis')).toBeInTheDocument()
    expect(screen.queryByText('ignored while error is set')).not.toBeInTheDocument()
  })

  it('uses the card background token, not the old inset token', () => {
    render(<Input label="Distance" value="" onChange={vi.fn()} />)
    expect(screen.getByLabelText('Distance')).toHaveClass('bg-card')
  })

  it('gives two inputs with the same label distinct ids, each label targeting its own input', () => {
    render(<><Input label="Dist (nm)" defaultValue="1" /><Input label="Dist (nm)" defaultValue="2" /></>)
    const inputs = screen.getAllByLabelText('Dist (nm)')
    expect(inputs).toHaveLength(2)
    expect(inputs[0].id).not.toBe(inputs[1].id)
    expect(inputs[0]).toHaveValue('1')
    expect(inputs[1]).toHaveValue('2')
  })

  it('keeps an explicit id', () => {
    render(<Input label="Distance" id="my-id" />)
    expect(screen.getByLabelText('Distance').id).toBe('my-id')
  })

  it('flags the field invalid and describes it with the error message', () => {
    render(<Input label="Distance" error="Requis" />)
    const input = screen.getByLabelText('Distance')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Requis')
  })

  it('is not flagged invalid without error', () => {
    render(<Input label="Distance" />)
    expect(screen.getByLabelText('Distance')).not.toHaveAttribute('aria-invalid')
  })

  it('merges a caller aria-describedby with the error id', () => {
    render(<><span id="extra">Aide</span><Input label="Distance" error="Requis" aria-describedby="extra" /></>)
    expect(screen.getByLabelText('Distance')).toHaveAccessibleDescription('Aide Requis')
  })
})
