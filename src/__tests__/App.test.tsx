import { StrictMode } from 'react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { QueryClientProvider } from '@tanstack/react-query'
import { aircraftRepository } from '@/lib/database'
import { createTestQueryClient } from './renderWithRouter'
import { resetDatabase } from './fixtures/database'
import { makeAircraft as makeAircraftV2 } from './fixtures/aircraft'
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

// Records every router App creates, with a spy on dispose(), to check the router lifecycle.
const createdRouters = vi.hoisted(() => [] as { dispose: () => void }[])
vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>()
  return {
    ...actual,
    createHashRouter: (...args: Parameters<typeof actual.createHashRouter>) => {
      const router = actual.createHashRouter(...args)
      vi.spyOn(router, 'dispose')
      createdRouters.push(router)
      return router
    },
  }
})

beforeEach(() => {
  window.location.hash = ''
  createdRouters.length = 0
})
afterEach(() => localStorage.clear())

describe('App — dossier autosave', () => {
  it('persists a dossier to localStorage as soon as it is created', async () => {
    saveAircraft(makeAircraft())
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    await userEvent.click(screen.getByText('DR400'))
    const stored = listDossiers()
    expect(stored).toHaveLength(1)
    expect(stored[0].aircraft.registration).toBe('F-GABC')
  })

  it('persists updates when the dossier is edited', async () => {
    saveAircraft(makeAircraft())
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    await userEvent.click(screen.getByText('DR400'))
    const [created] = listDossiers()

    await userEvent.click(screen.getByTitle('Cliquer pour renommer'))
    const input = screen.getByDisplayValue(created.name)
    await userEvent.clear(input)
    await userEvent.type(input, 'Nouveau nom{Enter}')

    const updated = getDossier(created.id)
    expect(updated?.name).toBe('Nouveau nom')
  })

  it('keeps the dossier in localStorage when going back to the home screen', async () => {
    saveAircraft(makeAircraft())
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    await userEvent.click(screen.getByText('DR400'))
    const [created] = listDossiers()
    expect(created).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: /accueil/i }))

    expect(getDossier(created.id)).not.toBeNull()
    expect(listDossiers()).toHaveLength(1)
  })

  it('saves a dossier loaded from a JSON file on the home screen', async () => {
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

    // HomeScreen's "↑ Charger un json" button clicks a permanently-rendered, hidden
    // <input type="file" ref={...}> to open the native file picker. In jsdom we can't
    // drive the real picker, so we upload directly to that input, simulating the user
    // having picked `file` from the dialog.
    const { container } = render(<App />)
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(input, file)

    await waitFor(() => expect(getDossier('file-dossier-1')).not.toBeNull())
  })
})

describe('App — navigation', () => {
  it('navigates to the fleet screen when the "Avions" link is clicked', async () => {
    render(<QueryClientProvider client={createTestQueryClient()}><App /></QueryClientProvider>)
    await userEvent.click(screen.getByRole('button', { name: 'Avions' }))
    expect(screen.getByRole('heading', { name: 'Flotte' })).toBeInTheDocument()
  })

  it('returns to the fleet screen (not home) after cancelling out of "+ Nouvel avion"', async () => {
    render(<QueryClientProvider client={createTestQueryClient()}><App /></QueryClientProvider>)
    await userEvent.click(screen.getByRole('button', { name: 'Avions' }))
    expect(screen.getByRole('heading', { name: 'Flotte' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '+ Nouvel avion' }))
    expect(screen.getByRole('heading', { name: 'Nouvel avion' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(screen.getByRole('heading', { name: 'Flotte' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Nouveau dossier' })).not.toBeInTheDocument()
  })

  it('returns to the fleet screen with the aircraft still listed after editing and saving', async () => {
    await resetDatabase()
    await aircraftRepository.save(makeAircraftV2({ id: 'ac-1' }))
    render(<QueryClientProvider client={createTestQueryClient()}><App /></QueryClientProvider>)
    await userEvent.click(screen.getByRole('button', { name: 'Avions' }))
    expect(await screen.findByText('F-BPCT · DR400-120')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Modifier' }))
    expect(await screen.findByRole('heading', { name: "Modifier l'avion" })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))

    expect(await screen.findByRole('heading', { name: 'Flotte' })).toBeInTheDocument()
    expect(await screen.findByText('F-BPCT · DR400-120')).toBeInTheDocument()
  })
})

describe('App — router lifecycle', () => {
  it('keeps the router in use alive under StrictMode (back button still works)', async () => {
    render(<StrictMode><QueryClientProvider client={createTestQueryClient()}><App /></QueryClientProvider></StrictMode>)
    await userEvent.click(screen.getByRole('button', { name: 'Avions' }))
    expect(screen.getByRole('heading', { name: 'Flotte' })).toBeInTheDocument()

    window.history.back()

    await waitFor(() => expect(screen.getByRole('button', { name: '+ Nouveau dossier' })).toBeInTheDocument())
  })

  it('disposes every router it created once unmounted', () => {
    const { unmount } = render(<StrictMode><App /></StrictMode>)
    expect(createdRouters.length).toBeGreaterThan(0)
    unmount()
    for (const router of createdRouters) expect(router.dispose).toHaveBeenCalled()
  })
})
