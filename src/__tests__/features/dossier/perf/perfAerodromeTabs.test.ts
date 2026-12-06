import { describe, it, expect } from 'vitest'
import type { FlightAerodrome, FlightBranch } from '@/types/dossier'
import { perfAerodromeTabs } from '@/features/dossier/perf/perfAerodromeTabs'

function aero(icao: string, role: FlightAerodrome['role']): FlightAerodrome {
  return { id: icao + role, icao, role }
}
function branch(id: string, aerodromes: FlightAerodrome[]): FlightBranch {
  return { id, label: id, aerodromes, segments: [], notes: '' }
}

const branches = [
  branch('b1', [aero('LFPN', 'DEP'), aero('LFOH', 'ARR'), aero('LFAA', 'OVERFLY')]),
  branch('b2', [aero('LFOH', 'DEP'), aero('LFRG', 'ALTERNATE')]),
]

describe('perfAerodromeTabs', () => {
  it('lists DEP, ALTERNATE, ARR aerodromes by role rank, without overflights', () => {
    const tabs = perfAerodromeTabs(branches, [])
    expect(tabs.map(t => t.icao)).toEqual(['LFPN', 'LFOH', 'LFRG'])
    expect(tabs[0].roles).toEqual(['DEP'])
    expect([...tabs[1].roles].sort()).toEqual(['ARR', 'DEP'])
    expect(tabs[1].roles).toHaveLength(2)
    expect(tabs[2].roles).toEqual(['ALTERNATE'])
    expect(tabs.every(t => !t.closable)).toBe(true)
  })

  it('appends manual extras absent from the branches, closable', () => {
    const tabs = perfAerodromeTabs(branches, ['LFPN', 'LFAQ'])
    expect(tabs.map(t => t.icao)).toEqual(['LFPN', 'LFOH', 'LFRG', 'LFAQ'])
    expect(tabs[3]).toEqual({ icao: 'LFAQ', roles: [], closable: true })
  })
})
