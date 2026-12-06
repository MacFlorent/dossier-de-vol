import type { TerrainPerfInputs } from '@/types/dossier'
import type { Aerodrome } from '@/types/aerodrome'
import { headwindForPerfKt } from '@/lib/perf'
import { pressureAltitude, densityAltitude } from '@/lib/aviation/isa'
import type { PerfConditions } from '@/lib/aviation/perfCalc'

export const STANDARD_QNH_HPA = 1013
export const STANDARD_OAT_C = 15

export interface PerfConditionsResult {
  pressureAltitudeFt?: number
  densityAltitudeFt?: number
  conditions?: PerfConditions
  /** Why the performance cannot be computed (the elevation takes precedence over the weight). */
  missing?: 'elevation' | 'weight'
}

/**
 * Altitudes and conditions of one aerodrome. QNH and temperature default to the standard atmosphere;
 * the elevation entered wins over the aerodrome's, and is unknown when neither exists.
 */
export function perfConditions(
  inputs: TerrainPerfInputs,
  aerodrome: Aerodrome | undefined,
  departureWeightKg: number | undefined,
): PerfConditionsResult {
  const elevationFt = inputs.elevationFt ?? aerodrome?.elevationFt
  if (elevationFt === undefined) return { missing: 'elevation' }

  const oatC = inputs.oatC ?? STANDARD_OAT_C
  const pressureAltitudeFt = pressureAltitude(elevationFt, inputs.qnhHpa ?? STANDARD_QNH_HPA)
  const densityAltitudeFt = densityAltitude(pressureAltitudeFt, oatC)
  if (departureWeightKg === undefined) return { pressureAltitudeFt, densityAltitudeFt, missing: 'weight' }

  return {
    pressureAltitudeFt,
    densityAltitudeFt,
    conditions: {
      weightKg: departureWeightKg,
      pressureAltitudeFt,
      oatC,
      surfaceGrass: inputs.surface === 'grass',
      headwindKt: headwindForPerfKt(inputs, aerodrome?.runways ?? []),
    },
  }
}
