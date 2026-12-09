import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aircraftRepository, dossierRepository } from '@/lib/database'
import { HomeScreen } from '@/features/home/HomeScreen'
import { serializeDossier } from '@/features/dossier/dossierFile'
import * as download from '@/lib/utils/downloadJson'
import { renderWithRouter } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'
import { makeDossier } from '@/__tests__/fixtures/dossier'

beforeEach(resetDatabase)
afterEach(() => vi.restoreAllMocks())

const fileInput = (container: HTMLElement) => container.querySelector('input[type="file"]') as HTMLInputElement
const textFile = (content: string) => new File([content], 'dossier.json', { type: 'application/json' })

describe('HomeScreen', () => {
  it('shows a loading state, then the saved dossiers with name and date', async () => {
    await dossierRepository.save(makeDossier({ id: 'd-1', name: 'Tour Bretagne', date: '2026-07-12' }))
    renderWithRouter(<HomeScreen />)
    expect(screen.getByText('Chargement…')).toBeInTheDocument()
    expect(await screen.findByText('Tour Bretagne')).toBeInTheDocument()
    expect(screen.getByText('2026-07-12')).toBeInTheDocument()
  })

  it('lists the dossiers most recently updated first', async () => {
    await dossierRepository.save(makeDossier({ id: 'd-1', name: 'Ancien', updatedAt: '2026-07-01T00:00:00.000Z' }))
    await dossierRepository.save(makeDossier({ id: 'd-2', name: 'Récent', updatedAt: '2026-08-01T00:00:00.000Z' }))
    await dossierRepository.save(makeDossier({ id: 'd-3', name: 'Milieu', updatedAt: '2026-07-15T00:00:00.000Z' }))
    renderWithRouter(<HomeScreen />)
    await screen.findByText('Récent')
    const names = screen.getAllByText(/^(Ancien|Récent|Milieu)$/).map((el) => el.textContent)
    expect(names).toEqual(['Récent', 'Milieu', 'Ancien'])
  })

  it('says so when there is no dossier', async () => {
    renderWithRouter(<HomeScreen />)
    expect(await screen.findByText("Aucun dossier pour l'instant")).toBeInTheDocument()
  })

  it('filters the list by name and updates the count', async () => {
    await dossierRepository.save(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    await dossierRepository.save(makeDossier({ id: 'd-2', name: 'Local' }))
    renderWithRouter(<HomeScreen />)
    await screen.findByText('Local')
    expect(screen.getByText('Dossiers (2)')).toBeInTheDocument()
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'local')
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
    expect(screen.getByText('Local')).toBeInTheDocument()
    expect(screen.getByText('Dossiers (1)')).toBeInTheDocument()
  })

  it('shows a no-results message when the search matches nothing', async () => {
    await dossierRepository.save(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    renderWithRouter(<HomeScreen />)
    await screen.findByText('Tour Bretagne')
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'xyzzy')
    expect(screen.getByText('Aucun dossier ne correspond à la recherche')).toBeInTheDocument()
    expect(screen.getByText('Dossiers (0)')).toBeInTheDocument()
  })

  it('shows a discreet id fragment only when name and date collide', async () => {
    await dossierRepository.save(makeDossier({ id: 'd-1', name: 'Local', date: '2026-07-12' }))
    await dossierRepository.save(makeDossier({ id: 'd-2', name: 'Local', date: '2026-07-12' }))
    await dossierRepository.save(makeDossier({ id: 'd-3', name: 'Autre vol', date: '2026-07-13' }))
    renderWithRouter(<HomeScreen />)
    expect(await screen.findByTitle('id: d-1')).toBeInTheDocument()
    expect(screen.getByTitle('id: d-2')).toBeInTheDocument()
    expect(screen.queryByTitle('id: d-3')).not.toBeInTheDocument()
  })

  it('opens a dossier when its card is clicked, without saving it again', async () => {
    const dossier = makeDossier({ id: 'd-1', name: 'Tour Bretagne' })
    await dossierRepository.save(dossier)
    const save = vi.spyOn(dossierRepository, 'save')
    const { location } = renderWithRouter(<HomeScreen />)
    await userEvent.click(await screen.findByText('Tour Bretagne'))
    expect(location()).toBe('/dossier/d-1/branches')
    expect(save).not.toHaveBeenCalled()
  })

  it('creates, saves and opens a dossier for the aircraft picked in the modal', async () => {
    const aircraft = makeAircraft()
    await aircraftRepository.save(aircraft)
    const { location } = renderWithRouter(<HomeScreen />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    await userEvent.click(await screen.findByText('F-BPCT · DR400-120'))
    await waitFor(() => expect(location()).toMatch(/^\/dossier\/[^/]+\/branches$/))
    const [created] = await dossierRepository.list()
    expect(created.aircraft).toMatchObject(aircraft)
    expect(created.name).toMatch(/^F-BPCT · DR400-120 \d{4}-\d{2}-\d{2}$/)
    expect(location()).toBe(`/dossier/${created.id}/branches`)
  })

  it('duplicates a dossier, saves the copy and opens it; the original is independent', async () => {
    const original = makeDossier({ id: 'd-1', name: 'Tour Bretagne' })
    await dossierRepository.save(original)
    const { location } = renderWithRouter(<HomeScreen />)
    await userEvent.click(await screen.findByRole('button', { name: 'Dupliquer' }))
    await waitFor(() => expect(location()).not.toBe('/start'))
    const all = await dossierRepository.list()
    expect(all).toHaveLength(2)
    const copy = all.find((d) => d.id !== 'd-1')!
    expect(copy.name).toBe('Tour Bretagne (copie)')
    expect(location()).toBe(`/dossier/${copy.id}/branches`)

    await dossierRepository.save({ ...copy, name: 'Modifié' })
    expect(await dossierRepository.get('d-1')).toEqual(original)
  })

  it('deletes a dossier after confirmation', async () => {
    await dossierRepository.save(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderWithRouter(<HomeScreen />)
    await userEvent.click(await screen.findByRole('button', { name: /supprimer tour bretagne/i }))
    await vi.waitFor(async () => expect(await dossierRepository.get('d-1')).toBeUndefined())
    await waitFor(() => expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument())
  })

  it('keeps the dossier when the delete confirmation is cancelled', async () => {
    await dossierRepository.save(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderWithRouter(<HomeScreen />)
    await userEvent.click(await screen.findByRole('button', { name: /supprimer tour bretagne/i }))
    expect(window.confirm).toHaveBeenCalledOnce()
    expect(await dossierRepository.get('d-1')).toBeDefined()
    expect(screen.getByText('Tour Bretagne')).toBeInTheDocument()
  })

  it('exports a dossier as a version 2 file', async () => {
    const dossier = makeDossier({ id: 'd-1', name: 'Tour Bretagne', date: '2026-07-12' })
    await dossierRepository.save(dossier)
    const downloadJson = vi.spyOn(download, 'downloadJson').mockImplementation(() => {})
    renderWithRouter(<HomeScreen />)
    await userEvent.click(await screen.findByRole('button', { name: '↓ Exporter' }))
    expect(downloadJson).toHaveBeenCalledWith('dossier-de-vol-Tour_Bretagne-2026-07-12.json', serializeDossier(dossier))
  })

  it('imports a version 2 file, saves it and opens it', async () => {
    const dossier = makeDossier({ id: 'file-1', name: 'Depuis fichier' })
    const { container, location } = renderWithRouter(<HomeScreen />)
    await screen.findByText("Aucun dossier pour l'instant")
    await userEvent.upload(fileInput(container), textFile(serializeDossier(dossier)))
    await waitFor(() => expect(location()).toBe('/dossier/file-1/branches'))
    expect(await dossierRepository.get('file-1')).toEqual(dossier)
  })

  it('gives a new id to an imported dossier whose id already exists, overwriting nothing', async () => {
    const dossier = makeDossier({ id: 'd-1', name: 'Tour Bretagne' })
    await dossierRepository.save(dossier)
    const openedAt: string[] = []
    // Import the same file twice; each import opens the dossier, so the home screen is mounted anew.
    for (let i = 0; i < 2; i++) {
      cleanup()
      const { container, location } = renderWithRouter(<HomeScreen />)
      await screen.findAllByText('Tour Bretagne')
      await userEvent.upload(fileInput(container), textFile(serializeDossier(dossier)))
      await waitFor(() => expect(location()).not.toBe('/start'))
      openedAt.push(location())
    }

    const all = await dossierRepository.list()
    expect(all).toHaveLength(3)
    expect(new Set(all.map((d) => d.id)).size).toBe(3)
    expect(await dossierRepository.get('d-1')).toEqual(dossier)
    const newIds = all.map((d) => d.id).filter((id) => id !== 'd-1')
    expect(openedAt.sort()).toEqual(newIds.map((id) => `/dossier/${id}/branches`).sort())
  })

  it('shows the red banner and saves nothing for a file without version', async () => {
    const { container, location } = renderWithRouter(<HomeScreen />)
    await screen.findByText("Aucun dossier pour l'instant")
    await userEvent.upload(fileInput(container), textFile(JSON.stringify(makeDossier())))
    expect(await screen.findByText(/format non pris en charge/)).toBeInTheDocument()
    expect(await dossierRepository.list()).toHaveLength(0)
    expect(location()).toBe('/start')
  })
})
