import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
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

  it('does not delete the dossier from localStorage when navigating back to Accueil (GO_HOME)', async () => {
    saveAircraft(makeAircraft())
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau dossier' }))
    const [created] = listDossiers()
    expect(created).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: /accueil/i }))

    expect(getDossier(created.id)).not.toBeNull()
    expect(listDossiers()).toHaveLength(1)
  })

  it('autosaves a dossier opened via the file-open path in HomeScreen (handleOpenFile)', async () => {
    saveAircraft(makeAircraft())
    const dossier = {
      id: 'file-dossier-1',
      name: 'Depuis fichier',
      date: '2026-07-20',
      departureTime: '10:00',
      aircraft: makeAircraft(),
      branches: [],
      fuelInputs: {},
      loading: {},
      perfRegulatory: 1,
      perfInputs: {},
      perfExtraAerodromes: [],
      notes: '',
      createdAt: '2026-07-20T00:00:00.000Z',
      updatedAt: '2026-07-20T00:00:00.000Z',
    }
    const file = new File([JSON.stringify(dossier)], 'dossier.json', { type: 'application/json' })

    // HomeScreen's "browse" flow creates a detached <input type="file"> and calls
    // .click() on it (opens the native file picker in a real browser). Intercept
    // document.createElement so we can drive that input's onchange handler directly,
    // simulating the user picking `file` from the dialog.
    const originalCreateElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = originalCreateElement(tagName)
      if (tagName === 'input') {
        Object.defineProperty(el, 'click', {
          configurable: true,
          value: () => {
            Object.defineProperty(el, 'files', { configurable: true, value: [file] })
            el.dispatchEvent(new Event('change'))
          },
        })
      }
      return el
    })

    render(<App />)
    await userEvent.click(screen.getByText('Glisser-déposer un fichier .json'))

    await waitFor(() => expect(getDossier('file-dossier-1')).not.toBeNull())

    vi.restoreAllMocks()
  })
})
