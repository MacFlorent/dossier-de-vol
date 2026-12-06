import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aircraftRepository } from '@/lib/database'
import { AircraftList } from '@/features/aircraft/AircraftList'
import { serializeFleet } from '@/features/aircraft/fleetFile'
import { renderWithRouter } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

beforeEach(resetDatabase)
afterEach(() => vi.restoreAllMocks())

function fileInput(container: HTMLElement) {
  return container.querySelector('input[type="file"]') as HTMLInputElement
}

describe('AircraftList', () => {
  it('shows a loading state, then label and summary', async () => {
    await aircraftRepository.save(makeAircraft())
    renderWithRouter(<AircraftList />)
    expect(screen.getByText('Chargement…')).toBeInTheDocument()
    expect(await screen.findByText('F-BPCT · DR400-120')).toBeInTheDocument()
    expect(screen.getByText('115 kt · 25 L/h · 110 L')).toBeInTheDocument()
  })

  it('shows only the label for an aircraft without wb nor regime', async () => {
    await aircraftRepository.save(makeAircraft({ regimes: [], wb: undefined, performance: undefined }))
    const { container } = renderWithRouter(<AircraftList />)
    expect(await screen.findByText('F-BPCT · DR400-120')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/undefined|\b0\b|NaN/)
    expect(container.textContent).not.toMatch(/kt|L\/h/)
  })

  it('filters on the label', async () => {
    await aircraftRepository.save(makeAircraft({ registration: 'F-AAAA', type: 'DR400-120' }))
    await aircraftRepository.save(makeAircraft({ registration: 'F-BBBB', type: 'C172' }))
    renderWithRouter(<AircraftList />)
    await screen.findByText('F-BBBB · C172')
    await userEvent.type(screen.getByRole('textbox'), 'dr400')
    expect(screen.queryByText('F-BBBB · C172')).not.toBeInTheDocument()
    expect(screen.getByText('F-AAAA · DR400-120')).toBeInTheDocument()
  })

  it('deletes after confirmation', async () => {
    await aircraftRepository.save(makeAircraft())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderWithRouter(<AircraftList />)
    await userEvent.click(await screen.findByRole('button', { name: /supprimer f-bpct/i }))
    expect(await screen.findByText('Aucun avion configuré')).toBeInTheDocument()
    expect(await aircraftRepository.list()).toEqual([])
  })

  it('navigates to the editor and to the duplicate editor', async () => {
    const a = await aircraftRepository.save(makeAircraft())
    const first = renderWithRouter(<AircraftList />)
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }))
    expect(first.location()).toBe(`/aircraft/${a.id}`)
    first.unmount()

    const second = renderWithRouter(<AircraftList />)
    await userEvent.click(await screen.findByRole('button', { name: 'Dupliquer' }))
    expect(second.location()).toBe(`/aircraft/new?duplicate=${a.id}`)
  })

  it('shows the empty state with templates and disables export', async () => {
    renderWithRouter(<AircraftList />)
    expect(await screen.findByText('Aucun avion configuré')).toBeInTheDocument()
    expect(screen.getByText(/Templates disponibles/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Exporter/ })).toBeDisabled()
  })

  it('shows the red banner for a version 1 file, and closes it', async () => {
    const { container } = renderWithRouter(<AircraftList />)
    await screen.findByText('Aucun avion configuré')
    const file = new File([JSON.stringify({ version: 1, aircraft: [] })], 'f.json', { type: 'application/json' })
    await userEvent.upload(fileInput(container), file)
    expect(await screen.findByText(/format non pris en charge/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByText(/format non pris en charge/)).not.toBeInTheDocument()
  })

  it('imports only the new aircraft of a version 2 file', async () => {
    await aircraftRepository.save(makeAircraft({ registration: 'F-OLD1' }))
    const { container } = renderWithRouter(<AircraftList />)
    await screen.findByText('F-OLD1 · DR400-120')
    const text = serializeFleet([makeAircraft({ registration: 'F-OLD1' }), makeAircraft({ registration: 'F-NEW1' })])
    await userEvent.upload(fileInput(container), new File([text], 'f.json', { type: 'application/json' }))

    expect(await screen.findByText('Existant ⚠')).toBeInTheDocument()
    expect(screen.getByText('Nouveau')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Importer 1 avion' }))

    // The label also appears in the modal row: wait for the modal to close first.
    await waitFor(() => expect(screen.queryByText('Existant ⚠')).not.toBeInTheDocument())
    expect(await screen.findByText('F-NEW1 · DR400-120')).toBeInTheDocument()
    expect(await aircraftRepository.list()).toHaveLength(2)
  })
})
