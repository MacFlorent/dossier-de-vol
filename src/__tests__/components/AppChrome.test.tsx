import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AppChrome } from '../../components/AppChrome'
import type { FlightDossier } from '@/types/dossier'
import { makeAircraftSnapshot } from '../fixtures/aircraft'

function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Nav Test', date: '2026-07-19', departureTime: '',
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
      { id: 'b1', label: 'Aller', aerodromes: [], segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMag: 270, wind: null }], notes: '' },
    ],
    fuelInputs: {},
    loading: {},
    perfRegulatory: 1.0,
    perfInputs: {},
    perfExtraAerodromes: [],
    notes: '',
    createdAt: '2026-07-19T00:00:00.000Z',
    updatedAt: '2026-07-19T00:00:00.000Z',
    ...overrides,
  }
}

describe('AppChrome — date editing', () => {
  it('shows the dossier date as read-only text when onUpdateDate is not provided', () => {
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.getByText('2026-07-19')).toBeInTheDocument()
  })

  it('clicking the date switches to a native date input, Enter confirms', () => {
    const onUpdateDate = vi.fn()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onUpdateDate={onUpdateDate} />)
    fireEvent.click(screen.getByText('2026-07-19'))
    const input = screen.getByDisplayValue('2026-07-19')
    expect(input).toHaveAttribute('type', 'date')
    fireEvent.change(input, { target: { value: '2026-08-01' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onUpdateDate).toHaveBeenCalledWith('2026-08-01')
  })

  it('blurring the date input confirms the edit', () => {
    const onUpdateDate = vi.fn()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onUpdateDate={onUpdateDate} />)
    fireEvent.click(screen.getByText('2026-07-19'))
    const input = screen.getByDisplayValue('2026-07-19')
    fireEvent.change(input, { target: { value: '2026-09-05' } })
    fireEvent.blur(input)
    expect(onUpdateDate).toHaveBeenCalledWith('2026-09-05')
  })

  it('pressing Escape cancels the date edit without calling onUpdateDate', () => {
    const onUpdateDate = vi.fn()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onUpdateDate={onUpdateDate} />)
    fireEvent.click(screen.getByText('2026-07-19'))
    const input = screen.getByDisplayValue('2026-07-19')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onUpdateDate).not.toHaveBeenCalled()
    expect(screen.getByText('2026-07-19')).toBeInTheDocument()
  })
})

describe('AppChrome — aircraft card', () => {
  it('shows aircraft label, TAS and autonomie', () => {
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.getByText('F-BPCT · DR400-120')).toBeInTheDocument()
    // 120L / 30L/h = 4h -> formatDuration(240) = "4h00"
    expect(screen.getByText(/120 kt · 4h00 autonomie/)).toBeInTheDocument()
  })

  it('shows the label without speed, autonomie nor times when the aircraft has no regime', () => {
    const dossier = makeDossier({ aircraft: makeAircraftSnapshot({ regimes: [] }) })
    const { container } = render(<AppChrome screen="dossier" dossier={dossier} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.getByText('F-BPCT · DR400-120')).toBeInTheDocument()
    expect(screen.queryByText(/autonomie/)).not.toBeInTheDocument()
    expect(screen.getByText('120 nm')).toBeInTheDocument()
    expect(screen.getByText('Temps total').previousSibling).toHaveTextContent(/^—$/)
    expect(screen.getByText('Autonomie requise').previousSibling).toHaveTextContent(/^—$/)
    expect(container.textContent).not.toMatch(/NaN|undefined/)
  })
})

describe('AppChrome — synthèse dossier', () => {
  it('shows branch count, total distance, total flight time and required endurance badges', () => {
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    // 1 branch, 120nm ENROUTE, 120nm/120kt*60=60min raw; default fuelInputs -> (60+10+15)*1.0 = 85min = "1h25"
    // requiredEnduranceMin = 85 + 0 alternate + 30 day reserve = 115min = "1h55"
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('120 nm')).toBeInTheDocument()
    expect(screen.getByText('1h25')).toBeInTheDocument()
    expect(screen.getByText('1h55')).toBeInTheDocument()
  })

  it('calls onDownload when the JSON button is clicked', () => {
    const onDownload = vi.fn()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onDownload={onDownload} />)
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }))
    expect(onDownload).toHaveBeenCalled()
  })

  it('no longer shows a "Dossier" tab', () => {
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByText('Dossier')).not.toBeInTheDocument()
    expect(screen.getByText('Vols')).toBeInTheDocument()
    expect(screen.getByText('Perf')).toBeInTheDocument()
  })

  it('does not render the bottom tab bar on desktop', () => {
    // No matchMedia mock — setup.ts defaults to desktop.
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByTestId('mobile-tab-bar')).not.toBeInTheDocument()
  })
})

describe('AppChrome — impression', () => {
  it('calls window.print when the Imprimer button is clicked', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Imprimer' }))
    expect(printSpy).toHaveBeenCalled()
    printSpy.mockRestore()
  })
})

describe('AppChrome — mobile nav', () => {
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
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.getByTestId('mobile-tab-bar')).toBeInTheDocument()
    expect(screen.getByTestId('mobile-tab-bar')).toHaveTextContent('Vols')
    expect(screen.getByTestId('mobile-tab-bar')).toHaveTextContent('Perf')
    // The desktop TabBar must not also be rendered — only the mobile bar's "Vols" should exist.
    expect(screen.getAllByText('Vols')).toHaveLength(1)
  })

  it('does not render the bottom tab bar on the home screen', () => {
    mockMobile()
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByTestId('mobile-tab-bar')).not.toBeInTheDocument()
  })

  it('calls onSetTab when a bottom tab bar button is clicked', async () => {
    mockMobile()
    const onSetTab = vi.fn()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={onSetTab} />)
    fireEvent.click(screen.getByTestId('mobile-tab-bar').querySelector('button[data-tab="perf"]')!)
    expect(onSetTab).toHaveBeenCalledWith('perf')
  })

  it('still shows Imprimer/JSON on mobile, in the identity block', () => {
    mockMobile()
    const onDownload = vi.fn()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onDownload={onDownload} />)
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }))
    expect(onDownload).toHaveBeenCalled()
  })
})

describe('AppChrome — dossier block visibility', () => {
  it('does not render the dossier identity/synthèse block on a non-dossier screen even when a dossier is open', () => {
    render(<AppChrome screen="aerodrome-db" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByText('Nav Test')).not.toBeInTheDocument()
    expect(screen.queryByText('F-BPCT · DR400-120')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Changer' })).not.toBeInTheDocument()
  })

  it('does not render the thin top bar border on a non-dossier screen even when a dossier is open, and still shows the tagline', () => {
    const { container } = render(
      <AppChrome screen="aircraft-db" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />
    )
    const topBar = container.querySelector('header > div')
    expect(topBar).not.toBeNull()
    expect(topBar).not.toHaveClass('border-b')
    // The tagline fills the space left by the (correctly hidden) identity block on non-dossier screens,
    // even though a dossier happens to be open in state.
    expect(screen.getByText('préparation de vol VFR')).toBeInTheDocument()
  })
})

describe('AppChrome — référentiels', () => {
  it('renders an Aérodromes link that calls onOpenAerodromeDb when clicked', () => {
    const onOpenAerodromeDb = vi.fn()
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onOpenAerodromeDb={onOpenAerodromeDb} />)
    fireEvent.click(screen.getByRole('button', { name: 'Aérodromes' }))
    expect(onOpenAerodromeDb).toHaveBeenCalled()
  })

  it('does not render the Aérodromes link when onOpenAerodromeDb is not provided', () => {
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Aérodromes' })).not.toBeInTheDocument()
  })

  it('renders an Avions link that calls onOpenAircraftDb when clicked', () => {
    const onOpenAircraftDb = vi.fn()
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onOpenAircraftDb={onOpenAircraftDb} />)
    fireEvent.click(screen.getByRole('button', { name: 'Avions' }))
    expect(onOpenAircraftDb).toHaveBeenCalled()
  })

  it('does not render the Avions link when onOpenAircraftDb is not provided', () => {
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Avions' })).not.toBeInTheDocument()
  })
})
