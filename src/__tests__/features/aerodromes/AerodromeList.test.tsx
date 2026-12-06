import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aerodromeRepository } from '@/lib/database'
import { AerodromeList } from '@/features/aerodromes/AerodromeList'
import { serializeAerodromes } from '@/features/aerodromes/aerodromeFile'
import { renderWithRouter } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'

beforeEach(async () => {
  await resetDatabase()
  await aerodromeRepository.save(makeAerodrome())
  await aerodromeRepository.save(makeAerodrome({ icao: 'LFPO', name: 'Orly' }))
})
afterEach(() => vi.restoreAllMocks())

const fileInput = (container: HTMLElement) => container.querySelector('input[type="file"]') as HTMLInputElement
const jsonFile = (content: unknown) => new File([JSON.stringify(content)], 'a.json', { type: 'application/json' })

describe('AerodromeList', () => {
  it('shows a loading state, then the aerodromes', async () => {
    renderWithRouter(<AerodromeList />)
    expect(screen.getByText('Chargement…')).toBeInTheDocument()
    expect(await screen.findByText('Toussus-le-Noble')).toBeInTheDocument()
    expect(screen.getByText('Orly')).toBeInTheDocument()
  })

  it('finds LFPN with a lowercase search', async () => {
    renderWithRouter(<AerodromeList />)
    await screen.findByText('Orly')
    await userEvent.type(screen.getByRole('textbox'), 'lfpn')
    expect(screen.getByText('Toussus-le-Noble')).toBeInTheDocument()
    expect(screen.queryByText('Orly')).not.toBeInTheDocument()
  })

  it('updates the name in the database', async () => {
    renderWithRouter(<AerodromeList />)
    await userEvent.click((await screen.findAllByRole('button', { name: 'Modifier' }))[0])
    const name = screen.getByLabelText('Nom')
    await userEvent.clear(name)
    await userEvent.type(name, 'Toussus')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await vi.waitFor(async () => expect((await aerodromeRepository.get('LFPN'))?.name).toBe('Toussus'))
  })

  it('leaves lengthFt absent when the length is cleared', async () => {
    renderWithRouter(<AerodromeList />)
    await userEvent.click((await screen.findAllByRole('button', { name: 'Modifier' }))[0])
    await userEvent.clear(screen.getByLabelText('Long. (ft)'))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await vi.waitFor(async () => {
      const runway = (await aerodromeRepository.get('LFPN'))?.runways[0]
      expect(runway).toBeDefined()
      expect(runway).not.toHaveProperty('lengthFt')
    })
  })

  it('saves nothing for a runway without QFU', async () => {
    renderWithRouter(<AerodromeList />)
    await userEvent.click((await screen.findAllByRole('button', { name: 'Modifier' }))[0])
    await userEvent.clear(screen.getByLabelText('QFU (°)'))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Piste 1 : identifiant et QFU obligatoires')
    expect((await aerodromeRepository.get('LFPN'))?.runways[0].headingMagDeg).toBe(70)
  })

  it('deletes after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderWithRouter(<AerodromeList />)
    await userEvent.click(await screen.findByRole('button', { name: /supprimer lfpn/i }))
    await vi.waitFor(async () => expect(await aerodromeRepository.get('LFPN')).toBeUndefined())
    await waitFor(() => expect(screen.queryByText('Toussus-le-Noble')).not.toBeInTheDocument())
  })

  it('keeps the aerodrome when the delete confirmation is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderWithRouter(<AerodromeList />)
    await userEvent.click(await screen.findByRole('button', { name: /supprimer lfpn/i }))
    expect(window.confirm).toHaveBeenCalledOnce()
    expect(await aerodromeRepository.get('LFPN')).toBeDefined()
    expect(screen.getByText('Toussus-le-Noble')).toBeInTheDocument()
  })

  it('imports a version 2 file and shows the green banner', async () => {
    const { container } = renderWithRouter(<AerodromeList />)
    await screen.findByText('Orly')
    const incoming = makeAerodrome({ icao: 'LFBO', name: 'Toulouse' })
    await userEvent.upload(fileInput(container), jsonFile(JSON.parse(serializeAerodromes([incoming]))))
    expect(await screen.findByText(/Import terminé — 1 ajouté\(s\), 0 mis à jour/)).toBeInTheDocument()
    expect((await aerodromeRepository.get('LFBO'))?.name).toBe('Toulouse')
  })

  it('shows the red banner for a version 1 file', async () => {
    const { container } = renderWithRouter(<AerodromeList />)
    await screen.findByText('Orly')
    await userEvent.upload(fileInput(container), jsonFile({ version: 1, aerodromes: [] }))
    expect(await screen.findByText(/format non pris en charge/)).toBeInTheDocument()
  })

  it('shows neither undefined nor 0 ft for an aerodrome without elevation', async () => {
    await aerodromeRepository.delete('LFPO')
    await aerodromeRepository.save(makeAerodrome({ elevationFt: undefined }))
    const { container } = renderWithRouter(<AerodromeList />)
    await screen.findByText('Toussus-le-Noble')
    expect(container.textContent).not.toMatch(/undefined|NaN|\b0 ft/)
    expect(container.textContent).not.toMatch(/\d ft/)
  })

  it('shows a message instead of an empty list when loading fails', async () => {
    vi.spyOn(aerodromeRepository, 'list').mockRejectedValue(new Error('boom'))
    renderWithRouter(<AerodromeList />)
    expect(await screen.findByText('Impossible de charger les aérodromes.')).toBeInTheDocument()
    expect(screen.queryByText(/\d+ aérodromes?$/)).not.toBeInTheDocument()
  })
})
