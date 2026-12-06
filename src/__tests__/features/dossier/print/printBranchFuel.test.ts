import { describe, it, expect } from 'vitest'
import { printBranchFuel } from '@/features/dossier/print/printBranchFuel'
import { computeBranchFuel } from '@/lib/aviation/fuelCalc'
import { completeBranch } from '@/lib/branch'
import { createFuelInputs } from '@/lib/fuel'
import type { FlightBranch, FlightDossier } from '@/types/dossier'
import { makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'

const regime = { label: '75%', tasKt: 120, fuelBurnLH: 30 }
const complete: FlightBranch = {
  id: 'b1', label: 'Aller', aerodromes: [], notes: '',
  segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270 }],
}
const incomplete: FlightBranch = {
  id: 'b2', label: 'Retour', aerodromes: [], notes: '',
  segments: [{ id: 's2', role: 'ENROUTE', name: 'Vol' }],
}

function dossierWith(branches: FlightBranch[], regimes = [regime]): FlightDossier {
  return {
    aircraft: makeAircraftSnapshot({ id: 'ac-1', regimes }),
    branches,
    fuelInputs: {},
  } as unknown as FlightDossier
}

describe('printBranchFuel', () => {
  it('uses the default fuel inputs for a branch without an entry', () => {
    const expected = computeBranchFuel(completeBranch(complete)!, createFuelInputs(), regime).requiredFuelL
    expect(printBranchFuel(dossierWith([complete]))['b1']?.requiredFuelL).toBe(expected)
  })

  it('is undefined for every branch without a regime', () => {
    const result = printBranchFuel(dossierWith([complete, incomplete], []))
    expect(result['b1']).toBeUndefined()
    expect(result['b2']).toBeUndefined()
  })

  it('is undefined for an incomplete branch only', () => {
    const result = printBranchFuel(dossierWith([incomplete, complete]))
    expect(result['b2']).toBeUndefined()
    expect(result['b1']).toBeDefined()
  })
})
