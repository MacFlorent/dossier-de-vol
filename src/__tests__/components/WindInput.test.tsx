import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WindInput } from '../../components/ui/WindInput'

describe('WindInput', () => {
  it('shows empty fields when value is undefined', () => {
    render(<WindInput value={undefined} onChange={vi.fn()} />)
    expect(screen.getByLabelText(/direction du vent/i)).toHaveValue(null)
    expect(screen.getByLabelText(/force du vent/i)).toHaveValue(null)
  })

  it('shows the current direction and speed', () => {
    render(<WindInput value={{ directionDeg: 270, speedKt: 15 }} onChange={vi.fn()} />)
    expect(screen.getByLabelText(/direction du vent/i)).toHaveValue(270)
    expect(screen.getByLabelText(/force du vent/i)).toHaveValue(15)
  })

  it('does not call onChange while only one of the two fields has a value', () => {
    const onChange = vi.fn()
    render(<WindInput value={undefined} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '270' } })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('calls onChange with a complete Wind once both fields have a value', () => {
    const onChange = vi.fn()
    render(<WindInput value={undefined} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '270' } })
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '15' } })
    expect(onChange).toHaveBeenCalledWith({ directionDeg: 270, speedKt: 15 })
  })

  it('calls onChange(undefined) once both fields are cleared', () => {
    const onChange = vi.fn()
    render(<WindInput value={{ directionDeg: 270, speedKt: 15 }} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '' } })
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })

  it('updates the drafts when the value prop changes', () => {
    const { rerender } = render(<WindInput value={{ directionDeg: 270, speedKt: 15 }} onChange={vi.fn()} />)
    rerender(<WindInput value={{ directionDeg: 90, speedKt: 5 }} onChange={vi.fn()} />)
    expect(screen.getByLabelText(/direction du vent/i)).toHaveValue(90)
    expect(screen.getByLabelText(/force du vent/i)).toHaveValue(5)
  })

  it('opens the wind dial modal when the icon button is clicked', async () => {
    render(<WindInput value={undefined} onChange={vi.fn()} />)
    await userEvent.click(screen.getByLabelText(/régler le vent avec le cadran/i))
    expect(screen.getByRole('heading', { name: 'Vent' })).toBeInTheDocument()
  })

  it('uses a custom label when provided', () => {
    render(<WindInput label="Vent réel" value={undefined} onChange={vi.fn()} />)
    expect(screen.getByText('Vent réel')).toBeInTheDocument()
  })

  it('never calls onChange with a non-finite value (1e400 overflows to Infinity)', () => {
    const onChange = vi.fn()
    render(<WindInput value={undefined} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '1e400' } })
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '15' } })
    expect(onChange).not.toHaveBeenCalled()
  })
})
