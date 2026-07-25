import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AerodromeScreen } from '../../features/aerodromes/AerodromeScreen'
import { upsertAerodrome } from '../../lib/icao/aerodromeDb'

function seedAerodrome() {
  upsertAerodrome({ icao: 'LFPN', name: 'Toussus', lat: 48.75, lng: 2.11, elevationFt: 538, runways: [], updatedAt: '' })
}

describe('AerodromeScreen — delete aerodrome', () => {
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

  it('renders the delete button as a trash icon and does not delete when cancelled', async () => {
    seedAerodrome()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<AerodromeScreen />)
    const deleteButton = screen.getByRole('button', { name: /supprimer lfpn/i })
    expect(deleteButton.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(deleteButton)
    expect(window.confirm).toHaveBeenCalledWith('Supprimer LFPN de la base ?')
    expect(screen.getByText('LFPN')).toBeInTheDocument()
  })

  it('deletes the aerodrome when the confirmation is accepted', async () => {
    seedAerodrome()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<AerodromeScreen />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer lfpn/i }))
    expect(screen.queryByText('LFPN')).not.toBeInTheDocument()
  })
})
