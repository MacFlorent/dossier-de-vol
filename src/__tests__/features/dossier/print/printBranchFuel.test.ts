import { describe, it, expect } from 'vitest'
import { printBranchFuel } from '@/features/dossier/print/printBranchFuel'
import { computeBranchFuel } from '@/lib/aviation/fuelCalc'
import { completeBranch } from '@/lib/branch'
import { createFuelInputs } from '@/lib/fuel'
import type { FlightBranch, FlightDossier } from '@/types/dossier'
import { makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import { makeDossier } from '@/__tests__/fixtures/dossier'

const regime = { label: '75%', tasKt: 120, fuelBurnLH: 30 }
const complete: FlightBranch = {
  id: 'b1', label: 'Aller', aerodromes: [], notes: '',
  segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270 }],
}
const incomplete: FlightBranch = {
  id: 'b2', label: 'Retour', aerodromes: [], notes: '',
  segments: [{ id: 's2', role: 'ENROUTE', name: 'Vol' }],
}

function dossierWith(
  branches: FlightBranch[],
  regimes = [regime],
  fuelInputs: FlightDossier['fuelInputs'] = {},
): FlightDossier {
  return makeDossier({ aircraft: makeAircraftSnapshot({ id: 'ac-1', regimes }), branches, fuelInputs })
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

  it('uses the fuel inputs of the branch when it has an entry', () => {
    const own = { ...createFuelInputs(), pilotFactorPct: 10, reserveMode: 'night' as const }
    const branch = completeBranch(complete)!
    const result = printBranchFuel(dossierWith([complete], [regime], { b1: own }))['b1']
    expect(result?.requiredFuelL).toBe(computeBranchFuel(branch, own, regime).requiredFuelL)
    expect(result?.requiredFuelL).not.toBe(computeBranchFuel(branch, createFuelInputs(), regime).requiredFuelL)
  })
})
