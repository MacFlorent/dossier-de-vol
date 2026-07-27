import { describe, it, expect, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { saveAircraft, getDossier, listDossiers } from '../lib/storage'
import type { Aircraft } from '../types'

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 'ac-1', name: 'DR400', registration: 'F-GABC',
    characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
    massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
    performance: {
      toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
    },
    ...overrides,
  }
}

afterEach(() => localStorage.clear())

describe('App — dossier autosave', () => {
  it('persists a dossier to localStorage as soon as it is created', async () => {
    saveAircraft(makeAircraft())
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau dossier' }))
    const stored = listDossiers()
    expect(stored).toHaveLength(1)
    expect(stored[0].aircraft.registration).toBe('F-GABC')
  })

  it('persists updates when the dossier is edited', async () => {
    saveAircraft(makeAircraft())
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau dossier' }))
    const [created] = listDossiers()

    await userEvent.click(screen.getByTitle('Cliquer pour renommer'))
    const input = screen.getByDisplayValue(created.name)
    await userEvent.clear(input)
    await userEvent.type(input, 'Nouveau nom{Enter}')

    const updated = getDossier(created.id)
    expect(updated?.name).toBe('Nouveau nom')
  })
})
