import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { DossierPrintSheet } from '@/features/dossier/print/DossierPrintSheet'
import type { FlightDossier } from '@/types/dossier'
import { createFuelInputs } from '@/lib/fuel'
import { makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import { makeDossier } from '@/__tests__/fixtures/dossier'

/** The shared dossier, with the aircraft, branch, fuel inputs and loading this sheet is tested on. */
function makePrintDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return makeDossier({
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
    createdAt: '2026-07-19T00:00:00.000Z',
    updatedAt: '2026-07-19T00:00:00.000Z',
    ...overrides,
  })
}

describe('DossierPrintSheet', () => {
  it('renders the branches table', () => {
    render(<DossierPrintSheet dossier={makePrintDossier()} />)
    expect(screen.getByText('Branches de vol')).toBeInTheDocument()
    // "Aller" appears twice: once in the branches table, once in the per-branch fuel summary
    expect(screen.getAllByText('Aller').length).toBeGreaterThan(0)
  })

  it('renders the Masse & Centrage sheet', () => {
    render(<DossierPrintSheet dossier={makePrintDossier()} />)
    expect(screen.getByText('Masse & Centrage')).toBeInTheDocument()
    expect(screen.getByText('TOTAL départ')).toBeInTheDocument()
  })

  it('no longer renders action buttons or the summary cards (moved to AppChrome)', () => {
    render(<DossierPrintSheet dossier={makePrintDossier()} />)
    expect(screen.queryByRole('button', { name: 'Imprimer (A4)' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Télécharger JSON' })).not.toBeInTheDocument()
    expect(screen.queryByText('Distance totale')).not.toBeInTheDocument()
  })

  it('shows the aircraft label, speed and fuel burn in the header', () => {
    render(<DossierPrintSheet dossier={makePrintDossier()} />)
    expect(screen.getByText('F-BPCT · DR400-120')).toBeInTheDocument()
    expect(screen.getByText('120 kt · 30 L/h')).toBeInTheDocument()
  })

  it('replaces the W&B loading with the missing-data message when the aircraft has no wb', () => {
    const dossier = makePrintDossier({ aircraft: makeAircraftSnapshot({ id: 'ac-1', wb: undefined }) })
    render(<DossierPrintSheet dossier={dossier} />)
    expect(screen.getByText('Données manquantes : masse et centrage.')).toBeInTheDocument()
    expect(screen.queryByText('TOTAL départ')).not.toBeInTheDocument()
  })

  it('shows "—" for the distance and the fuel of a branch with a segment without distance', () => {
    const dossier = makePrintDossier({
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
    const dossier = makePrintDossier({ aircraft: makeAircraftSnapshot({ id: 'ac-1', regimes: [] }) })
    const { container } = render(<DossierPrintSheet dossier={dossier} />)
    expect(screen.getByText('Données manquantes : régime de croisière.')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/ kt|L\/h|NaN|undefined/)
  })
})

describe('DossierPrintSheet, details', () => {
  it('prints the default fuel inputs for a branch without an entry', () => {
    const { container } = render(<DossierPrintSheet dossier={makePrintDossier({ fuelInputs: {} })} />)
    const cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell').map(c => c.textContent)
    expect(cells[3]).toMatch(/^\d+\.\d L$/)
    expect(container.textContent).toContain(cells[3] as string)
    expect(container.textContent).not.toMatch(/NaN|undefined/)
    const dd = screen.getAllByText(cells[3] as string)
    expect(dd.length).toBe(2)
  })

  it('prints the date alone when the departure time is empty', () => {
    const { container } = render(<DossierPrintSheet dossier={makePrintDossier({ departureTime: '' })} />)
    expect(screen.getByText('2026-07-19')).toBeInTheDocument()
    expect(container.textContent).not.toContain('UTC')
  })

  it('prints the date and the departure time in UTC', () => {
    render(<DossierPrintSheet dossier={makePrintDossier()} />)
    expect(screen.getByText('2026-07-19 · 09:00 UTC')).toBeInTheDocument()
  })

  it('keeps the empty messages without branches', () => {
    render(<DossierPrintSheet dossier={makePrintDossier({ branches: [], fuelInputs: {} })} />)
    expect(screen.getByText('Aucune branche définie.')).toBeInTheDocument()
    expect(screen.getByText('Aucune branche.')).toBeInTheDocument()
  })

  it('prints 0.0 for a fuel station absent from the loading', () => {
    const { container } = render(<DossierPrintSheet dossier={makePrintDossier({ loading: { dryKg: {}, fuelL: {} } })} />)
    const row = screen.getByText('Carburant', { selector: 'td' }).closest('tr') as HTMLElement
    expect(within(row).getAllByRole('cell')[2]).toHaveTextContent('0.0')
    expect(container.textContent).not.toContain('NaN')
  })

  it('prints "—" for the incomplete branch only', () => {
    const dossier = makePrintDossier({
      branches: [
        { id: 'b1', label: 'Aller', aerodromes: [], segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270 }], notes: '' },
        { id: 'b2', label: 'Retour', aerodromes: [], segments: [{ id: 's2', role: 'ENROUTE', name: 'Vol' }], notes: '' },
      ],
    })
    render(<DossierPrintSheet dossier={dossier} />)
    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getAllByRole('cell')[3].textContent).toMatch(/^\d+\.\d L$/)
    expect(within(rows[2]).getAllByRole('cell')[3].textContent).toBe('—')
  })

  it('prints the reserve of the branch fuel inputs', () => {
    const fuelInputs = { b1: { ...createFuelInputs(), reserveMode: 'night' as const } }
    render(<DossierPrintSheet dossier={makePrintDossier({ fuelInputs })} />)
    expect(screen.getByText('Réserve 0h45 · Nuit')).toBeInTheDocument()
  })
})
