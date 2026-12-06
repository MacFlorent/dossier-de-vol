import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PerfResultCard } from '@/features/dossier/perf/PerfResultCard'
import type { AircraftSnapshot } from '@/types/dossier'
import type { PerfConditions } from '@/lib/aviation/perfCalc'
import type { AircraftPerformance, PerformanceTable } from '@/types/aircraft'
import { makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'

function table(value: number): PerformanceTable {
  return { weightsKg: [750], pressureAltitudesFt: [0], oatsC: [15], valuesM: [[[value]]] }
}

function makeAircraft(performance: Partial<AircraftPerformance> = {}): AircraftSnapshot {
  return makeAircraftSnapshot({ id: 'ac-1', performance: { takeoff: table(400), landing: table(350), ...performance } })
}

function makeCond(overrides: Partial<PerfConditions> = {}): PerfConditions {
  return { weightKg: 750, pressureAltitudeFt: 0, oatC: 15, surfaceGrass: false, headwindKt: 0, ...overrides }
}

describe('PerfResultCard', () => {
  it('shows the label', () => {
    render(<PerfResultCard label="Décollage" tableKey="to" aircraft={makeAircraft()} cond={makeCond()} availableLabel="TODA" perfRegulatoryFactor={1} />)
    expect(screen.getByText('Décollage')).toBeInTheDocument()
  })

  it('computes and shows the base and regulatory distances', () => {
    render(<PerfResultCard label="Décollage" tableKey="to" aircraft={makeAircraft()} cond={makeCond()} availableLabel="TODA" perfRegulatoryFactor={1.15} />)
    expect(screen.getByText('400 m')).toBeInTheDocument()
    expect(screen.getByText('460 m')).toBeInTheDocument()
  })

  it('shows a success badge when the available distance covers the regulatory distance', () => {
    render(<PerfResultCard label="Décollage" tableKey="to" aircraft={makeAircraft()} cond={makeCond()} availableDistance={500} availableLabel="TODA" perfRegulatoryFactor={1} />)
    expect(screen.getByText('TODA OK')).toBeInTheDocument()
  })

  it('shows an error badge when the available distance is insufficient', () => {
    render(<PerfResultCard label="Décollage" tableKey="to" aircraft={makeAircraft()} cond={makeCond()} availableDistance={300} availableLabel="TODA" perfRegulatoryFactor={1} />)
    expect(screen.getByText('TODA INSUFFISANT')).toBeInTheDocument()
  })

  it('shows an invalid-config badge and no distance when the table is malformed', () => {
    const aircraft = makeAircraft({ takeoff: { weightsKg: [], pressureAltitudesFt: [0], oatsC: [15], valuesM: [] } })
    render(<PerfResultCard label="Décollage" tableKey="to" aircraft={aircraft} cond={makeCond()} availableLabel="TODA" perfRegulatoryFactor={1} />)
    expect(screen.getByText('Config invalide')).toBeInTheDocument()
    expect(screen.getByText(/Calcul indisponible/)).toBeInTheDocument()
  })

  it('uses the landing table when tableKey is ldg', () => {
    // perfRegulatory is 1.15 (not 1) so the base and regulatory distances render as different
    // text ("350 m" vs "402 m") — with a ×1 factor they'd collide and getByText would be ambiguous.
    render(<PerfResultCard label="Atterrissage" tableKey="ldg" aircraft={makeAircraft()} cond={makeCond()} availableLabel="LDA" perfRegulatoryFactor={1.15} />)
    expect(screen.getByText('350 m')).toBeInTheDocument()
  })

  it('shows the missing-data message when the aircraft has no performance', () => {
    const aircraft = makeAircraftSnapshot({ id: 'ac-1', performance: undefined })
    render(<PerfResultCard label="Décollage" tableKey="to" aircraft={aircraft} cond={makeCond()} availableLabel="TODA" perfRegulatoryFactor={1} />)
    expect(screen.getByText('Données manquantes : table de décollage.')).toBeInTheDocument()
    expect(screen.queryByText(/ m$/)).not.toBeInTheDocument()
  })

  it('names the landing table when only the landing table is missing', () => {
    const aircraft = makeAircraftSnapshot({ id: 'ac-1', performance: { takeoff: table(400) } })
    render(<PerfResultCard label="Atterrissage" tableKey="ldg" aircraft={aircraft} cond={makeCond()} availableLabel="LDA" perfRegulatoryFactor={1} />)
    expect(screen.getByText("Données manquantes : table d'atterrissage.")).toBeInTheDocument()
  })
})
