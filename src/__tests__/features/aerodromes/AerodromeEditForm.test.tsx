import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AerodromeEditForm } from '@/features/aerodromes/AerodromeEditForm'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'

describe('AerodromeEditForm', () => {
  it('shows the current values', () => {
    render(<AerodromeEditForm initial={makeAerodrome()} onSave={vi.fn()} onCancel={vi.fn()} />)
    expect(screen.getByDisplayValue('Toussus-le-Noble')).toBeInTheDocument()
    expect(screen.getByDisplayValue('538')).toBeInTheDocument()
    expect(screen.getByDisplayValue('3608')).toBeInTheDocument()
  })

  it('saves the edited aerodrome', async () => {
    const onSave = vi.fn()
    render(<AerodromeEditForm initial={makeAerodrome()} onSave={onSave} onCancel={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nom'), ' X')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ icao: 'LFPN', name: 'Toussus-le-Noble X' }))
  })

  it('shows the errors and saves nothing for a runway without QFU', async () => {
    const onSave = vi.fn()
    render(<AerodromeEditForm initial={makeAerodrome({ runways: [] })} onSave={onSave} onCancel={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: '+ Piste' }))
    await userEvent.type(screen.getByLabelText('Piste'), '07')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Piste 1 : identifiant et QFU obligatoires')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('removes a runway', async () => {
    const onSave = vi.fn()
    render(<AerodromeEditForm initial={makeAerodrome()} onSave={onSave} onCancel={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer piste 1/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ runways: [] }))
  })

  it('calls onCancel', async () => {
    const onCancel = vi.fn()
    render(<AerodromeEditForm initial={makeAerodrome()} onSave={vi.fn()} onCancel={onCancel} />)
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
