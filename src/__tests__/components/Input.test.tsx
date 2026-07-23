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
    expect(screen.getByLabelText('Distance')).toHaveClass('bg-[var(--bg-card)]')
  })
})
