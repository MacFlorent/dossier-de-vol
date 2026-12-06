import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { DossierPrintSheet } from '../../features/dossier/DossierPrintSheet'
import type { FlightDossier } from '@/types/dossier'
import { makeAircraftSnapshot } from '../fixtures/aircraft'

function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Nav Test', date: '2026-07-19', departureTime: '09:00',
    aircraft: makeAircraftSnapshot({
      id: 'ac-1',
      regimes: [{ label: '75%', tasKt: 120, fuelBurnLH: 30 }],
      wb: {
        emptyWeightPoint: { weightKg: 600, armMm: 800 },
        stations: [{ name: 'Carburant', armMm: 800, kind: 'fuel', capacityL: 120 }],
        envelopePoints: [
          { weightKg: 600, armMm: 800 }, { weightKg: 900, armMm: 800 },
          { weightKg: 900, armMm: 1000 }, { weightKg: 600, armMm: 1000 },
        ],
      },
    }),
    branches: [
      { id: 'b1', label: 'Aller', aerodromes: [], segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270 }], notes: '' },
    ],
    fuelInputs: {
      b1: { pilotFactorPct: 0, taxiMin: 10, landingMin: 15, alternateLandingMin: 15, extras: [], reserveMode: 'day' },
    },
    loading: { dryKg: {}, fuelL: { Carburant: 50 } },
    perfRegulatoryFactor: 1.0,
    perfInputs: {},
    perfExtraAerodromes: [],
    notes: '',
    createdAt: '2026-07-19T00:00:00.000Z',
    updatedAt: '2026-07-19T00:00:00.000Z',
    ...overrides,
  }
}

describe('DossierPrintSheet', () => {
  it('renders the branches table', () => {
    render(<DossierPrintSheet dossier={makeDossier()} />)
    expect(screen.getByText('Branches de vol')).toBeInTheDocument()
    // "Aller" appears twice: once in the branches table, once in the per-branch fuel summary
    expect(screen.getAllByText('Aller').length).toBeGreaterThan(0)
  })

  it('renders the Masse & Centrage sheet', () => {
    render(<DossierPrintSheet dossier={makeDossier()} />)
    expect(screen.getByText('Masse & Centrage')).toBeInTheDocument()
    expect(screen.getByText('TOTAL départ')).toBeInTheDocument()
  })

  it('no longer renders action buttons or the summary cards (moved to AppChrome)', () => {
    render(<DossierPrintSheet dossier={makeDossier()} />)
    expect(screen.queryByRole('button', { name: 'Imprimer (A4)' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Télécharger JSON' })).not.toBeInTheDocument()
    expect(screen.queryByText('Distance totale')).not.toBeInTheDocument()
  })

  it('shows the aircraft label, speed and fuel burn in the header', () => {
    render(<DossierPrintSheet dossier={makeDossier()} />)
    expect(screen.getByText('F-BPCT · DR400-120')).toBeInTheDocument()
    expect(screen.getByText('120 kt · 30 L/h')).toBeInTheDocument()
  })

  it('replaces the W&B loading with the missing-data message when the aircraft has no wb', () => {
    const dossier = makeDossier({ aircraft: makeAircraftSnapshot({ id: 'ac-1', wb: undefined }) })
    render(<DossierPrintSheet dossier={dossier} />)
    expect(screen.getByText('Données manquantes : masse et centrage.')).toBeInTheDocument()
    expect(screen.queryByText('TOTAL départ')).not.toBeInTheDocument()
  })

  it('shows "—" for the distance and the fuel of a branch with a segment without distance', () => {
    const dossier = makeDossier({
      branches: [{ id: 'b1', label: 'Aller', aerodromes: [], segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol' }], notes: '' }],
    })
    const { container } = render(<DossierPrintSheet dossier={dossier} />)
    const cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell').map(c => c.textContent)
    expect(cells[2]).toBe('—')
    expect(cells[3]).toBe('—')
    expect(screen.queryByText(/^\d+\.\d L$/)).toBeNull()
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })

  it('replaces the fuel figures with the missing-data message when the aircraft has no regime', () => {
    const dossier = makeDossier({ aircraft: makeAircraftSnapshot({ id: 'ac-1', regimes: [] }) })
    const { container } = render(<DossierPrintSheet dossier={dossier} />)
    expect(screen.getByText('Données manquantes : régime de croisière.')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/ kt|L\/h|NaN|undefined/)
  })
})
