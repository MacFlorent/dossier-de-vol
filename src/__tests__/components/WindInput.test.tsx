import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WindInput } from '../../components/ui/WindInput'

describe('WindInput', () => {
  it('shows empty fields when value is null', () => {
    render(<WindInput value={null} onChange={vi.fn()} />)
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
    render(<WindInput value={null} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '270' } })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('calls onChange with a complete Wind once both fields have a value', () => {
    const onChange = vi.fn()
    render(<WindInput value={null} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '270' } })
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '15' } })
    expect(onChange).toHaveBeenCalledWith({ directionDeg: 270, speedKt: 15 })
  })

  it('calls onChange(null) once both fields are cleared', () => {
    const onChange = vi.fn()
    render(<WindInput value={{ directionDeg: 270, speedKt: 15 }} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '' } })
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('opens the wind dial modal when the icon button is clicked', async () => {
    render(<WindInput value={null} onChange={vi.fn()} />)
    await userEvent.click(screen.getByLabelText(/régler le vent avec le cadran/i))
    expect(screen.getByRole('heading', { name: 'Vent' })).toBeInTheDocument()
  })

  it('uses a custom label when provided', () => {
    render(<WindInput label="Vent réel" value={null} onChange={vi.fn()} />)
    expect(screen.getByText('Vent réel')).toBeInTheDocument()
  })
})
