import type { AircraftWb } from '@/types/aircraft'
import type { WbLoading } from '@/types/dossier'
import { computeWB, type WbResult } from '@/lib/aviation/wbCalc'

export interface WbScenarios {
  zeroFuel: WbResult
  current: WbResult
  fullFuel: WbResult
}

/** Zero fuel: no fuel in any station. Full fuel: every fuel station at its capacity. Dry loads are the same in all three. */
export function computeWbScenarios(wb: AircraftWb, loading: WbLoading): WbScenarios {
  const fullFuelL = Object.fromEntries(
    wb.stations.flatMap(s => (s.kind === 'fuel' ? [[s.name, s.capacityL]] : [])),
  )
  return {
    zeroFuel: computeWB(wb, { ...loading, fuelL: {} }),
    current: computeWB(wb, loading),
    fullFuel: computeWB(wb, { ...loading, fuelL: fullFuelL }),
  }
}

export function wbStatus(scenarios: WbScenarios): { variant: 'success' | 'error'; label: 'OK' | 'HORS LIMITE' } {
  const { zeroFuel, current, fullFuel } = scenarios
  if (![zeroFuel, current, fullFuel].every(r => r.inEnvelope))
    return { variant: 'error', label: 'HORS LIMITE' }
  return { variant: 'success', label: 'OK' }
}
