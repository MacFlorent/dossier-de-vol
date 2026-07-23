import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Modal } from '../../components/ui/Modal'

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(<Modal open={false} onClose={vi.fn()} title="Titre">contenu</Modal>)
    expect(screen.queryByText('Titre')).not.toBeInTheDocument()
  })

  it('renders the title and children when open', () => {
    render(<Modal open onClose={vi.fn()} title="Titre">contenu</Modal>)
    expect(screen.getByText('Titre')).toBeInTheDocument()
    expect(screen.getByText('contenu')).toBeInTheDocument()
  })

  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn()
    render(<Modal open onClose={onClose} title="Titre">contenu</Modal>)
    fireEvent.click(screen.getByText('×'))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('calls onClose on Escape', () => {
    const onClose = vi.fn()
    render(<Modal open onClose={onClose} title="Titre">contenu</Modal>)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('does not use the dead theme classes from the old dark theme', () => {
    render(<Modal open onClose={vi.fn()} title="Titre">contenu</Modal>)
    expect(screen.getByText('Titre').closest('div[class*="rounded-lg"]')).not.toHaveClass('bg-surface')
  })
})
