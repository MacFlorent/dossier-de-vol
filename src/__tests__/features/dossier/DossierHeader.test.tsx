import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aircraftRepository } from '@/lib/database'
import type { FlightDossier } from '@/types/dossier'
import type { DossierTab } from '@/features/dossier/tabs'
import { DossierHeader } from '@/features/dossier/DossierHeader'
import { renderWithRouter } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft, makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import { makeDossier as makeBaseDossier } from '@/__tests__/fixtures/dossier'

/** One 120 nm en-route branch flown with a 120 kt / 30 L/h aircraft carrying 120 L. */
function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return makeBaseDossier({
    id: 'd-1', name: 'Nav Test', date: '2026-07-19',
    aircraft: makeAircraftSnapshot({
      id: 'ac-1',
      regimes: [{ label: '75%', tasKt: 120, fuelBurnLH: 30 }],
      wb: {
        emptyWeightPoint: { weightKg: 600, armMm: 800 },
        stations: [{ name: 'Carburant', armMm: 800, kind: 'fuel', capacityL: 120 }],
        envelopePoints: [],
      },
    }),
    branches: [
      { id: 'b1', label: 'Aller', aerodromes: [], segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270 }], notes: '' },
    ],
    fuelInputs: {},
    updatedAt: '2026-07-19T00:00:00.000Z',
    ...overrides,
  })
}

interface RenderOptions {
  dossier?: FlightDossier
  tab?: DossierTab
  onSetTab?: (t: DossierTab) => void
  onUpdate?: (d: FlightDossier) => void
  onDownload?: () => void
}

function renderHeader({ dossier = makeDossier(), tab = 'branches', onSetTab = vi.fn(), onUpdate = vi.fn(), onDownload = vi.fn() }: RenderOptions = {}) {
  return renderWithRouter(
    <DossierHeader dossier={dossier} tab={tab} onSetTab={onSetTab} onUpdate={onUpdate} onDownload={onDownload} />,
  )
}

/** The dossier passed to the last onUpdate call. */
function lastUpdate(onUpdate: ReturnType<typeof vi.fn>): FlightDossier {
  return onUpdate.mock.calls.at(-1)![0] as FlightDossier
}

describe('DossierHeader — name editing', () => {
  it('clicking the name switches to an input, Enter renames with a new updatedAt', () => {
    const onUpdate = vi.fn()
    renderHeader({ onUpdate })
    fireEvent.click(screen.getByText('Nav Test'))
    const input = screen.getByDisplayValue('Nav Test')
    fireEvent.change(input, { target: { value: '  Tour de Bretagne  ' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    const updated = lastUpdate(onUpdate)
    expect(updated.name).toBe('Tour de Bretagne')
    expect(updated.updatedAt).not.toBe('2026-07-19T00:00:00.000Z')
  })

  it('an empty name does not call onUpdate', () => {
    const onUpdate = vi.fn()
    renderHeader({ onUpdate })
    fireEvent.click(screen.getByText('Nav Test'))
    const input = screen.getByDisplayValue('Nav Test')
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onUpdate).not.toHaveBeenCalled()
    expect(screen.getByText('Nav Test')).toBeInTheDocument()
  })
})

describe('DossierHeader — date editing', () => {
  it('clicking the date switches to a native date input, Enter confirms', () => {
    const onUpdate = vi.fn()
    renderHeader({ onUpdate })
    fireEvent.click(screen.getByText('2026-07-19'))
    const input = screen.getByDisplayValue('2026-07-19')
    expect(input).toHaveAttribute('type', 'date')
    fireEvent.change(input, { target: { value: '2026-08-01' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    const updated = lastUpdate(onUpdate)
    expect(updated.date).toBe('2026-08-01')
    expect(updated.updatedAt).not.toBe('2026-07-19T00:00:00.000Z')
  })

  it('blurring the date input confirms the edit', () => {
    const onUpdate = vi.fn()
    renderHeader({ onUpdate })
    fireEvent.click(screen.getByText('2026-07-19'))
    const input = screen.getByDisplayValue('2026-07-19')
    fireEvent.change(input, { target: { value: '2026-09-05' } })
    fireEvent.blur(input)
    expect(lastUpdate(onUpdate).date).toBe('2026-09-05')
  })

  it('pressing Escape cancels the date edit without calling onUpdate', () => {
    const onUpdate = vi.fn()
    renderHeader({ onUpdate })
    fireEvent.click(screen.getByText('2026-07-19'))
    const input = screen.getByDisplayValue('2026-07-19')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onUpdate).not.toHaveBeenCalled()
    expect(screen.getByText('2026-07-19')).toBeInTheDocument()
  })
})

describe('DossierHeader — aircraft card', () => {
  beforeEach(resetDatabase)

  it('shows aircraft label, TAS and autonomie', () => {
    renderHeader()
    expect(screen.getByText('F-BPCT · DR400-120')).toBeInTheDocument()
    // 120L / 30L/h = 4h -> formatDuration(240) = "4h00"
    expect(screen.getByText(/120 kt · 4h00 autonomie/)).toBeInTheDocument()
  })

  it('shows the label without speed, autonomie nor times when the aircraft has no regime', () => {
    const { container } = renderHeader({ dossier: makeDossier({ aircraft: makeAircraftSnapshot({ regimes: [] }) }) })
    expect(screen.getByText('F-BPCT · DR400-120')).toBeInTheDocument()
    expect(screen.queryByText(/autonomie/)).not.toBeInTheDocument()
    expect(screen.getByText('120 nm')).toBeInTheDocument()
    expect(screen.getByText('Temps total').previousSibling).toHaveTextContent(/^—$/)
    expect(screen.getByText('Autonomie requise').previousSibling).toHaveTextContent(/^—$/)
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })

  it('« Changer » then confirming another aircraft calls onUpdate with the new aircraft', async () => {
    await aircraftRepository.saveMany([
      makeAircraft({ id: 'ac-1' }),
      makeAircraft({ id: 'ac-2', registration: 'F-GXYZ', type: 'C172' }),
    ])
    const onUpdate = vi.fn()
    renderHeader({ onUpdate })
    await userEvent.click(screen.getByRole('button', { name: 'Changer' }))
    await userEvent.click(await screen.findByText('F-GXYZ · C172'))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }))
    expect(lastUpdate(onUpdate).aircraft.id).toBe('ac-2')
    expect(screen.queryByRole('button', { name: 'Confirmer' })).not.toBeInTheDocument()
  })
})

describe('DossierHeader — synthèse dossier', () => {
  it('shows branch count, total distance, total flight time and required endurance badges', () => {
    renderHeader()
    // 1 branch, 120nm ENROUTE, 120nm/120kt*60=60min raw; default fuelInputs -> (60+10+15)*1.0 = 85min = "1h25"
    // requiredEnduranceMin = 85 + 0 alternate + 30 day reserve = 115min = "1h55"
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('120 nm')).toBeInTheDocument()
    expect(screen.getByText('1h25')).toBeInTheDocument()
    expect(screen.getByText('1h55')).toBeInTheDocument()
  })

  it('shows "—" for the distance and times of a new dossier (segment without distance)', () => {
    const { container } = renderHeader({ dossier: makeBaseDossier() })
    expect(screen.getByText('Distance').previousSibling).toHaveTextContent(/^—$/)
    expect(screen.getByText('Temps total').previousSibling).toHaveTextContent(/^—$/)
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })

  it('calls onDownload when the JSON button is clicked', () => {
    const onDownload = vi.fn()
    renderHeader({ onDownload })
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }))
    expect(onDownload).toHaveBeenCalled()
  })

  it('no longer shows a "Dossier" tab', () => {
    renderHeader()
    expect(screen.queryByText('Dossier')).not.toBeInTheDocument()
    expect(screen.getByText('Vols')).toBeInTheDocument()
    expect(screen.getByText('Perf')).toBeInTheDocument()
  })

  it('does not render the bottom tab bar on desktop', () => {
    // No matchMedia mock — setup.ts defaults to desktop.
    renderHeader()
    expect(screen.queryByTestId('mobile-tab-bar')).not.toBeInTheDocument()
  })

  it('calls onSetTab when a desktop tab is clicked', () => {
    const onSetTab = vi.fn()
    renderHeader({ onSetTab })
    fireEvent.click(screen.getByRole('button', { name: 'M&C' }))
    expect(onSetTab).toHaveBeenCalledWith('wb')
  })
})

describe('DossierHeader — impression', () => {
  it('calls window.print when the Imprimer button is clicked', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Imprimer' }))
    expect(printSpy).toHaveBeenCalled()
    printSpy.mockRestore()
  })
})

describe('DossierHeader — mobile nav', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const mockMobile = () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false, media: '(min-width: 768px)', onchange: null,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
      addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList)
  }

  it('renders dossier tabs in a bottom tab bar instead of the top row when narrow', () => {
    mockMobile()
    renderHeader()
    expect(screen.getByTestId('mobile-tab-bar')).toBeInTheDocument()
    expect(screen.getByTestId('mobile-tab-bar')).toHaveTextContent('Vols')
    expect(screen.getByTestId('mobile-tab-bar')).toHaveTextContent('Perf')
    // The desktop TabBar must not also be rendered — only the mobile bar's "Vols" should exist.
    expect(screen.getAllByText('Vols')).toHaveLength(1)
  })

  it('calls onSetTab when a bottom tab bar button is clicked', () => {
    mockMobile()
    const onSetTab = vi.fn()
    renderHeader({ onSetTab })
    fireEvent.click(screen.getByTestId('mobile-tab-bar').querySelector('button[data-tab="perf"]')!)
    expect(onSetTab).toHaveBeenCalledWith('perf')
  })

  it('still shows Imprimer/JSON on mobile, in the identity block', () => {
    mockMobile()
    const onDownload = vi.fn()
    renderHeader({ onDownload })
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }))
    expect(onDownload).toHaveBeenCalled()
  })
})
