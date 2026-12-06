import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="map">{children}</div>,
  TileLayer: () => null,
  Polyline: ({ color }: { color: string }) => <div data-testid="route-polyline" data-color={color} />,
  Marker: ({ children }: { children?: React.ReactNode }) => <div data-testid="marker">{children}</div>,
  Popup: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('leaflet', () => {
  const Icon = class { constructor() {}; static Default = { prototype: { _getIconUrl: undefined }, mergeOptions: vi.fn() } }
  return { default: { Icon, icon: vi.fn() }, Icon }
})
vi.mock('leaflet/dist/images/marker-icon.png', () => ({ default: '' }))
vi.mock('leaflet/dist/images/marker-icon-2x.png', () => ({ default: '' }))
vi.mock('leaflet/dist/images/marker-shadow.png', () => ({ default: '' }))

import { BranchesPanel } from '@/features/dossier/branches/BranchesPanel'
import type { AircraftSnapshot, FlightBranch, FlightSegment, FlightAerodrome } from '@/types/dossier'
import { makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import { aerodromeRepository } from '@/lib/database'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAerodrome as makeDbAerodrome } from '@/__tests__/fixtures/aerodrome'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'

function renderPanel(ui: ReactElement) {
  return render(<QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>)
}

const aircraftStub: AircraftSnapshot = makeAircraftSnapshot({
  id: 'ac-1',
  regimes: [{ label: '75%', tasKt: 108, fuelBurnLH: 22 }],
})

function makeSegment(overrides: Partial<FlightSegment> = {}): FlightSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 0, headingMagDeg: 0, ...overrides }
}
function makeAerodrome(icao: string, role: FlightAerodrome['role'] = 'DEP'): FlightAerodrome {
  return { id: icao, icao, role }
}
function makeBranch(overrides: Partial<FlightBranch> = {}): FlightBranch {
  return { id: 'branch-1', label: 'Aller', aerodromes: [], segments: [makeSegment()], notes: '', ...overrides }
}

describe('BranchesPanel', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await resetDatabase()
    await aerodromeRepository.saveMany([
      makeDbAerodrome(),
      makeDbAerodrome({ icao: 'LFPO', name: 'Paris Orly', position: { latDeg: 48.7233, lonDeg: 2.3794 }, elevationFt: 291 }),
      makeDbAerodrome({ icao: 'LFXA', name: 'Sans position', position: undefined }),
    ])
  })

  describe('rendering', () => {
    it('renders a branch tab with the branch label', () => {
      renderPanel(<BranchesPanel branches={[makeBranch({ label: 'Aller' })]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByText('Aller')).toBeInTheDocument()
    })

    it('does not render the map until "Voir la carte" is clicked', () => {
      renderPanel(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.queryByTestId('map')).not.toBeInTheDocument()
    })

    it('renders the map in a modal after clicking "Voir la carte"', async () => {
      renderPanel(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await userEvent.click(screen.getByText(/Voir la carte/i))
      expect(screen.getByTestId('map')).toBeInTheDocument()
    })

    it('closes the map modal', async () => {
      renderPanel(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await userEvent.click(screen.getByText(/Voir la carte/i))
      expect(screen.getByTestId('map')).toBeInTheDocument()
      await userEvent.click(screen.getByText('×'))
      expect(screen.queryByTestId('map')).not.toBeInTheDocument()
    })

    it('shows empty-state when branch has no aerodromes', () => {
      renderPanel(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByText(/Aucun aérodrome/i)).toBeInTheDocument()
    })

    it('renders an aerodrome when branch has one', () => {
      const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
      renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByText('LFPN')).toBeInTheDocument()
    })

    it('shows the segment name', () => {
      const branch = makeBranch({ segments: [makeSegment({ name: 'Toussus-Granville' })] })
      renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByDisplayValue('Toussus-Granville')).toBeInTheDocument()
    })

    it('does not show a delete-vol icon on the tab when there is only one branch', () => {
      renderPanel(<BranchesPanel branches={[makeBranch({ label: 'Aller' })]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.queryByLabelText(/supprimer aller/i)).not.toBeInTheDocument()
    })

    it('shows a delete-vol icon on the tab with multiple branches', () => {
      const branches = [makeBranch({ id: 'b1', label: 'Aller' }), makeBranch({ id: 'b2', label: 'Retour' })]
      renderPanel(<BranchesPanel branches={branches} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByLabelText(/supprimer aller/i)).toBeInTheDocument()
    })
  })

  describe('distance totale', () => {
    it('shows sum of segment distances', () => {
      const segments = [
        makeSegment({ id: 's1', distanceNm: 60 }),
        makeSegment({ id: 's2', distanceNm: 48 }),
      ]
      renderPanel(<BranchesPanel branches={[makeBranch({ segments })]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByText(/108\s*nm/i)).toBeInTheDocument()
    })
  })

  describe('adding a branch', () => {
    it('calls onUpdate with a new branch containing a default ENROUTE segment', async () => {
      const onUpdate = vi.fn()
      renderPanel(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.click(screen.getByText('+'))
      expect(onUpdate).toHaveBeenCalledOnce()
      const updated: FlightBranch[] = onUpdate.mock.calls[0][0]
      expect(updated).toHaveLength(2)
      expect(updated[1].segments).toHaveLength(1)
      expect(updated[1].segments[0].role).toBe('ENROUTE')
    })
  })

  describe('deleting a branch', () => {
    afterEach(() => vi.restoreAllMocks())

    it('removes a branch when its tab delete icon is clicked and confirmed', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const onUpdate = vi.fn()
      const branches = [makeBranch({ id: 'b1', label: 'Aller' }), makeBranch({ id: 'b2', label: 'Retour' })]
      renderPanel(<BranchesPanel branches={branches} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.click(screen.getByLabelText(/supprimer aller/i))
      expect(window.confirm).toHaveBeenCalledWith('Supprimer le vol "Aller" ?')
      expect(onUpdate.mock.calls[0][0]).toHaveLength(1)
    })

    it('does not remove a branch when the delete confirmation is cancelled', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false)
      const onUpdate = vi.fn()
      const branches = [makeBranch({ id: 'b1', label: 'Aller' }), makeBranch({ id: 'b2', label: 'Retour' })]
      renderPanel(<BranchesPanel branches={branches} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.click(screen.getByLabelText(/supprimer aller/i))
      expect(onUpdate).not.toHaveBeenCalled()
    })
  })

  describe('segment management', () => {
    it('adds a segment when "+ Segment" is clicked', async () => {
      const onUpdate = vi.fn()
      renderPanel(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.click(screen.getByText(/\+ Segment/i))
      const updated: FlightBranch[] = onUpdate.mock.calls[0][0]
      expect(updated[0].segments).toHaveLength(2)
    })

    it('cannot remove the last ENROUTE segment', async () => {
      const onUpdate = vi.fn()
      renderPanel(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={onUpdate} />)
      // Delete button for the only segment should be disabled or absent
      const deleteButtons = screen.queryAllByRole('button', { name: /supprimer segment/i })
      if (deleteButtons.length > 0) {
        expect(deleteButtons[0]).toBeDisabled()
      } else {
        expect(deleteButtons).toHaveLength(0)
      }
    })

    it('can remove a segment when there are multiple ENROUTE segments', async () => {
      const onUpdate = vi.fn()
      const segments = [makeSegment({ id: 's1' }), makeSegment({ id: 's2', name: 'Leg 2' })]
      renderPanel(<BranchesPanel branches={[makeBranch({ segments })]} aircraft={aircraftStub} onUpdate={onUpdate} />)
      const deleteButtons = screen.getAllByRole('button', { name: /supprimer segment/i })
      await userEvent.click(deleteButtons[0])
      const updated: FlightBranch[] = onUpdate.mock.calls[0][0]
      expect(updated[0].segments).toHaveLength(1)
    })
  })

  describe('ALTERNATE segment auto-management', () => {
    it('auto-creates ALTERNATE segment when ALTERNATE aerodrome is added', async () => {
      const onUpdate = vi.fn()
      renderPanel(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.click(screen.getByText(/\+ Aérodrome/i))
      // Select ALTERNATE role then add LFOB
      await userEvent.click(screen.getByText('ALT'))
      await userEvent.type(screen.getByPlaceholderText(/ICAO ou nom/i), 'LFPN')
      await userEvent.click(await screen.findByText('LFPN'))
      const updated: FlightBranch[] = onUpdate.mock.calls[0][0]
      expect(updated[0].segments.some(s => s.role === 'ALTERNATE')).toBe(true)
    })

    it('does not leak the alternate wind draft from one branch to the other', async () => {
      const mk = (id: string, label: string) => makeBranch({
        id, label,
        aerodromes: [makeAerodrome('LFOB', 'ALTERNATE')],
        segments: [makeSegment({ id: `${id}-s` }), makeSegment({ id: `${id}-alt`, role: 'ALTERNATE', name: 'Déroutement' })],
      })
      renderPanel(<BranchesPanel branches={[mk('a', 'Aller'), mk('b', 'Retour')]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      const dirFields = () => screen.getAllByLabelText(/direction du vent/i)
      await userEvent.type(dirFields()[dirFields().length - 1], '27')
      expect(dirFields()[dirFields().length - 1]).toHaveValue(27)
      await userEvent.click(screen.getByText('Retour'))
      expect(dirFields()[dirFields().length - 1]).toHaveValue(null)
    })

    it('auto-removes ALTERNATE segment when last ALTERNATE aerodrome is removed', async () => {
      const onUpdate = vi.fn()
      const altAero = makeAerodrome('LFOB', 'ALTERNATE')
      const altSeg = makeSegment({ id: 'alt', role: 'ALTERNATE', name: 'Déroutement' })
      const branch = makeBranch({ aerodromes: [altAero], segments: [makeSegment(), altSeg] })
      renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={onUpdate} />)
      // Click the ✕ on the ALTERNATE aerodrome
      const deleteButtons = screen.getAllByRole('button', { name: /supprimer aérodrome/i })
      await userEvent.click(deleteButtons[0])
      const updated: FlightBranch[] = onUpdate.mock.calls[0][0]
      expect(updated[0].segments.every(s => s.role !== 'ALTERNATE')).toBe(true)
    })

    it('shows a formatted alternate label with OACI and aerodrome name', async () => {
      const altAero = makeAerodrome('LFPO', 'ALTERNATE')
      const altSeg = makeSegment({ id: 'alt', role: 'ALTERNATE', name: 'Déroutement' })
      const branch = makeBranch({ aerodromes: [altAero], segments: [makeSegment(), altSeg] })
      renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(await screen.findByText('Déroutement planifié LFPO Paris Orly')).toBeInTheDocument()
    })

    it('falls back to an OACI-only label when the alternate aerodrome is not in the database', async () => {
      const altAero = makeAerodrome('LFOB', 'ALTERNATE')
      const altSeg = makeSegment({ id: 'alt', role: 'ALTERNATE', name: 'Déroutement' })
      const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP'), altAero], segments: [makeSegment(), altSeg] })
      renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await screen.findByText('Toussus-le-Noble') // the base is loaded
      expect(screen.getByText('Déroutement planifié LFOB')).toBeInTheDocument()
    })
  })

  describe('ICAO normalization', () => {
    it('resolves a non-normalized identifier to its aerodrome', async () => {
      const altAero = makeAerodrome('lf po ', 'ALTERNATE')
      const altSeg = makeSegment({ id: 'alt', role: 'ALTERNATE', name: 'Déroutement' })
      const branch = makeBranch({ aerodromes: [makeAerodrome('lfpn ', 'DEP'), altAero], segments: [makeSegment(), altSeg] })
      renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(await screen.findByText('Toussus-le-Noble')).toBeInTheDocument()
      expect(screen.getByText('Déroutement planifié lf po Paris Orly')).toBeInTheDocument()
    })
  })

  describe('map', () => {
    it('draws the route polyline in the route color', async () => {
      const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP'), makeAerodrome('LFPO', 'ARR')] })
      renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await screen.findByText('Paris Orly')
      await userEvent.click(screen.getByText(/Voir la carte/i))
      expect(screen.getByTestId('route-polyline')).toHaveAttribute('data-color', '#D946EF')
    })

    it('shows a marker only for the aerodromes that have a position', async () => {
      const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP'), makeAerodrome('LFXA', 'ARR')] })
      renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await screen.findByText('Sans position')
      await userEvent.click(screen.getByText(/Voir la carte/i))
      const markers = screen.getAllByTestId('marker')
      expect(markers).toHaveLength(1)
      expect(markers[0]).toHaveTextContent('LFPN')
      expect(screen.queryByTestId('route-polyline')).not.toBeInTheDocument()
    })
  })

  describe('label editing', () => {
    it('shows input on double-click', async () => {
      renderPanel(<BranchesPanel branches={[makeBranch({ label: 'Aller' })]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await userEvent.dblClick(screen.getByText('Aller'))
      expect(screen.getByDisplayValue('Aller')).toBeInTheDocument()
    })

    it('calls onUpdate with new label on blur', async () => {
      const onUpdate = vi.fn()
      renderPanel(<BranchesPanel branches={[makeBranch({ label: 'Aller' })]} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.dblClick(screen.getByText('Aller'))
      const input = screen.getByDisplayValue('Aller')
      await userEvent.clear(input)
      await userEvent.type(input, 'Retour')
      fireEvent.blur(input)
      const updated: FlightBranch[] = onUpdate.mock.calls[0][0]
      expect(updated[0].label).toBe('Retour')
    })
  })

  describe('branch notes', () => {
    it('calls onUpdate with updated notes', async () => {
      const onUpdate = vi.fn()
      renderPanel(<BranchesPanel branches={[makeBranch({ notes: '' })]} aircraft={aircraftStub} onUpdate={onUpdate} />)
      fireEvent.change(screen.getByPlaceholderText(/Commentaires libres/i), { target: { value: 'Test note' } })
      const updated: FlightBranch[] = onUpdate.mock.calls[0][0]
      expect(updated[0].notes).toBe('Test note')
    })
  })

  describe('aircraft without cruise regime', () => {
    it('shows the missing-regime message and keeps the segments editable, without speed or time', () => {
      const aircraft = makeAircraftSnapshot({ id: 'ac-1', regimes: [] })
      const branch = makeBranch({ segments: [makeSegment({ distanceNm: 50 })] })
      const { container } = renderPanel(<BranchesPanel branches={[branch]} aircraft={aircraft} onUpdate={vi.fn()} />)
      expect(screen.getByText('Données manquantes : régime de croisière.')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Nom du segment')).toBeInTheDocument()
      expect(container.textContent).not.toMatch(/\d+ kt|NaN|undefined|∞/)
    })
  })
})
