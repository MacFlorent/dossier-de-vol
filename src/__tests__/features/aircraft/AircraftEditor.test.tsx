import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { EditAircraftRoute, NewAircraftRoute } from '@/features/aircraft/AircraftEditorRoutes'
import { aircraftRepository } from '@/lib/database'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

beforeEach(resetDatabase)

function renderAt(entry: string) {
  const router = createMemoryRouter(
    [
      { path: '/aircraft/new', element: <NewAircraftRoute /> },
      { path: '/aircraft/:id', element: <EditAircraftRoute /> },
      { path: '/aircraft', element: <p>Liste</p> },
    ],
    { initialEntries: [entry] },
  )
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

describe('AircraftEditor — creation', () => {
  it('creates an aircraft from a template and saves it', async () => {
    const router = renderAt('/aircraft/new')
    expect(screen.getByRole('heading', { name: 'Nouvel avion' })).toBeInTheDocument()
    await userEvent.click(await screen.findByText('Depuis modèle : DR221'))
    await userEvent.type(screen.getByLabelText('Immatriculation'), 'f-gabc')
    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/aircraft'))
    const saved = await aircraftRepository.list()
    expect(saved).toHaveLength(1)
    expect(saved[0].registration).toBe('F-GABC')
    expect(saved[0].type).toBe('DR221')
    expect(saved[0].wb?.emptyWeightPoint.weightKg).toBe(521)
  })

  it('shows an error and saves nothing when the empty weight is cleared on an aircraft with stations', async () => {
    const router = renderAt('/aircraft/new')
    await userEvent.click(await screen.findByText('Depuis modèle : DR221'))
    await userEvent.type(screen.getByLabelText('Immatriculation'), 'F-GABC')
    await userEvent.clear(screen.getByLabelText('Masse à vide (kg)'))
    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))

    expect(await screen.findByText('Masse à vide obligatoire')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/aircraft/new')
    expect(await aircraftRepository.list()).toEqual([])
  })

  it('refuses a registration used by another aircraft', async () => {
    await aircraftRepository.save(makeAircraft({ registration: 'F-BPCT' }))
    renderAt('/aircraft/new')
    await userEvent.click(await screen.findByText('Depuis modèle : DR221'))
    await userEvent.type(screen.getByLabelText('Immatriculation'), 'f-bpct')
    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))

    expect(await screen.findByText('Immatriculation déjà utilisée par un autre avion')).toBeInTheDocument()
    expect(await aircraftRepository.list()).toHaveLength(1)
  })

  it('starts with an empty form: no invented defaults', async () => {
    renderAt('/aircraft/new')
    expect(await screen.findByLabelText('Masse à vide (kg)')).toHaveValue('')
    expect(screen.getByLabelText('Bras à vide (mm)')).toHaveValue('')
    expect(screen.queryByLabelText('Nom')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/SkyDemon/)).not.toBeInTheDocument()
  })

  it('shows a capacity input only for fuel stations', async () => {
    renderAt('/aircraft/new')
    await userEvent.click(await screen.findByText('+ Ajouter station'))
    await userEvent.type(screen.getByPlaceholderText('Pilote'), 'Avant')
    expect(screen.queryByLabelText('Avant (L)')).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getByRole('combobox'), 'fuel')
    expect(screen.getByLabelText('Avant (L)')).toHaveValue('')
  })

  it('gives each fuel station its own capacity label', async () => {
    renderAt('/aircraft/new')
    await userEvent.click(await screen.findByText('Depuis modèle : DR48'))
    expect(screen.getByLabelText('Essence Avant (80L max) (L)')).toBeInTheDocument()
    expect(screen.getByLabelText('Essence Arrière (110L max) (L)')).toBeInTheDocument()
  })

  it('removes a regime row and a station row', async () => {
    renderAt('/aircraft/new')
    await userEvent.click(await screen.findByText('+ Ajouter régime'))
    await userEvent.click(screen.getByText('+ Ajouter régime'))
    const removeRegime = screen.getAllByRole('button', { name: /supprimer ce régime/i })
    expect(removeRegime).toHaveLength(2)
    await userEvent.click(removeRegime[0])
    expect(screen.getAllByRole('button', { name: /supprimer ce régime/i })).toHaveLength(1)

    await userEvent.click(screen.getByText('+ Ajouter station'))
    await userEvent.click(screen.getByRole('button', { name: /supprimer station 1/i }))
    expect(screen.queryByPlaceholderText('Pilote')).not.toBeInTheDocument()
  })

  it('validates a pasted performance table live', async () => {
    renderAt('/aircraft/new')
    const box = await screen.findByLabelText(/Table décollage/)
    await userEvent.click(box)
    await userEvent.paste('{"weightsKg":[900,800]}')
    expect(await screen.findAllByText(/doit être trié croissant/)).not.toHaveLength(0)
  })
})

describe('AircraftEditor — edition', () => {
  it('shows Chargement then the filled form', async () => {
    const aircraft = makeAircraft()
    await aircraftRepository.save(aircraft)
    renderAt(`/aircraft/${aircraft.id}`)
    expect(screen.getByText('Chargement…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: "Modifier l'avion" })).toBeInTheDocument()
    expect(screen.getByText('F-BPCT · DR400-120')).toBeInTheDocument()
    expect(screen.getByLabelText('Immatriculation')).toHaveValue('F-BPCT')
    expect(screen.getByLabelText('Masse à vide (kg)')).toHaveValue('615')
    expect(screen.queryByText('Depuis modèle : DR221')).not.toBeInTheDocument()
  })

  it('saves an edit under the same id', async () => {
    const aircraft = makeAircraft()
    await aircraftRepository.save(aircraft)
    const router = renderAt(`/aircraft/${aircraft.id}`)
    const type = await screen.findByLabelText('Type')
    await userEvent.clear(type)
    await userEvent.type(type, 'DR401')
    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/aircraft'))
    const saved = await aircraftRepository.list()
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ id: aircraft.id, type: 'DR401' })
  })

  it('shows Avion introuvable with a link back to the fleet', async () => {
    renderAt('/aircraft/inconnu')
    expect(await screen.findByText('Avion introuvable')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à la flotte' })).toHaveAttribute('href', '/aircraft')
  })
})

describe('AircraftEditor — duplication', () => {
  it('copies everything but the id and the registration', async () => {
    const source = makeAircraft()
    await aircraftRepository.save(source)
    const router = renderAt(`/aircraft/new?duplicate=${source.id}`)
    expect(await screen.findByRole('heading', { name: 'Dupliquer : F-BPCT · DR400-120' })).toBeInTheDocument()
    expect(screen.getByLabelText('Immatriculation')).toHaveValue('')
    expect(screen.getByLabelText('Type')).toHaveValue('DR400-120')
    expect(screen.queryByText(/Depuis modèle/)).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Immatriculation'), 'F-GZZZ')
    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/aircraft'))
    const saved = await aircraftRepository.list()
    expect(saved).toHaveLength(2)
    expect(saved.find((a) => a.registration === 'F-GZZZ')?.id).not.toBe(source.id)
  })

  it('shows Avion introuvable when the source does not exist', async () => {
    renderAt('/aircraft/new?duplicate=inconnu')
    expect(await screen.findByText('Avion introuvable')).toBeInTheDocument()
  })
})

describe('AircraftEditor — loading error', () => {
  it('shows a neutral message (not "introuvable") when the query fails, on edit and on duplicate', async () => {
    vi.spyOn(aircraftRepository, 'get').mockRejectedValue(new Error('IndexedDB down'))
    try {
      renderAt('/aircraft/ac-1')
      expect(await screen.findByText("Impossible de charger l'avion")).toBeInTheDocument()
      expect(screen.queryByText('Avion introuvable')).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Retour à la flotte' })).toBeInTheDocument()
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('shows the same neutral message for a duplicate source that fails to load', async () => {
    vi.spyOn(aircraftRepository, 'get').mockRejectedValue(new Error('IndexedDB down'))
    try {
      renderAt('/aircraft/new?duplicate=ac-1')
      expect(await screen.findByText("Impossible de charger l'avion")).toBeInTheDocument()
    } finally {
      vi.restoreAllMocks()
    }
  })
})
