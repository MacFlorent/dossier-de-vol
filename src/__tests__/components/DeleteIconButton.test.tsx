import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'

describe('DeleteIconButton', () => {
  afterEach(() => vi.restoreAllMocks())

  it('renders a button with the given aria-label', () => {
    render(<DeleteIconButton ariaLabel="Supprimer segment" onDelete={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Supprimer segment' })).toBeInTheDocument()
  })

  it('renders a trash icon svg instead of text', () => {
    render(<DeleteIconButton ariaLabel="Supprimer segment" onDelete={vi.fn()} />)
    const button = screen.getByRole('button', { name: 'Supprimer segment' })
    expect(button.querySelector('svg')).toBeInTheDocument()
    expect(button).not.toHaveTextContent('✕')
  })

  it('calls onDelete when clicked and no confirmMessage is set', async () => {
    const onDelete = vi.fn()
    render(<DeleteIconButton ariaLabel="Supprimer segment" onDelete={onDelete} />)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer segment' }))
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('calls onDelete when confirmMessage is set and window.confirm returns true', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onDelete = vi.fn()
    render(<DeleteIconButton ariaLabel="Supprimer avion" onDelete={onDelete} confirmMessage="Supprimer cet avion ?" />)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer avion' }))
    expect(window.confirm).toHaveBeenCalledWith('Supprimer cet avion ?')
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('does not call onDelete when confirmMessage is set and window.confirm returns false', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const onDelete = vi.fn()
    render(<DeleteIconButton ariaLabel="Supprimer avion" onDelete={onDelete} confirmMessage="Supprimer cet avion ?" />)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer avion' }))
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('is disabled when disabled is true', () => {
    render(<DeleteIconButton ariaLabel="Supprimer segment" onDelete={vi.fn()} disabled />)
    expect(screen.getByRole('button', { name: 'Supprimer segment' })).toBeDisabled()
  })

  it('stops propagation so a clickable parent is not also triggered', async () => {
    const onDelete = vi.fn()
    const onParentClick = vi.fn()
    render(
      <div onClick={onParentClick}>
        <DeleteIconButton ariaLabel="Supprimer segment" onDelete={onDelete} />
      </div>
    )
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer segment' }))
    expect(onDelete).toHaveBeenCalledOnce()
    expect(onParentClick).not.toHaveBeenCalled()
  })
})
