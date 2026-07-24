import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Select } from '../../components/ui/Select'

const options = [{ value: 'a', label: 'Option A' }, { value: 'b', label: 'Option B' }]

describe('Select', () => {
  it('renders a label wired to the field and lists all options', () => {
    render(<Select label="Choix" options={options} onChange={vi.fn()} />)
    const select = screen.getByLabelText('Choix')
    expect(select).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Option A' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Option B' })).toBeInTheDocument()
  })

  it('calls onChange when a different option is selected', async () => {
    const onChange = vi.fn()
    render(<Select label="Choix" options={options} onChange={onChange} />)
    await userEvent.selectOptions(screen.getByLabelText('Choix'), 'b')
    expect(onChange).toHaveBeenCalled()
  })

  it('does not use the dead Tailwind theme classes from the old dark theme', () => {
    render(<Select label="Choix" options={options} onChange={vi.fn()} />)
    const select = screen.getByLabelText('Choix')
    expect(select).not.toHaveClass('bg-elevated')
    expect(select).not.toHaveClass('border-border')
    expect(select).not.toHaveClass('text-text')
  })

  it('shows the error message and applies the red border token', () => {
    render(<Select label="Choix" options={options} onChange={vi.fn()} error="Requis" />)
    expect(screen.getByText('Requis')).toBeInTheDocument()
    expect(screen.getByLabelText('Choix')).toHaveClass('border-[var(--red)]')
  })
})
