import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from '../../components/ui/Button'

describe('Button', () => {
  it('renders children and responds to clicks', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Imprimer</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Imprimer' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('does not use the old hardcoded dark text color on the primary variant', () => {
    render(<Button variant="primary">Nouveau dossier</Button>)
    expect(screen.getByRole('button')).not.toHaveClass('text-[#0e1217]')
  })

  it('is disabled when the disabled prop is set', () => {
    render(<Button disabled>Nouveau dossier</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
  })
})
