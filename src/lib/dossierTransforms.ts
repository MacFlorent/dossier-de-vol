import type { Aircraft, AircraftSnapshot, FlightDossier } from '../types'
import { DEFAULT_FUEL_INPUTS } from './aviation/fuelCalc'

export function applyAircraftChange(dossier: FlightDossier, newAircraft: Aircraft): FlightDossier {
  const snapshot: AircraftSnapshot = { ...newAircraft, snapshotAt: new Date().toISOString() }
  return {
    ...dossier,
    aircraft: snapshot,
    fuelInputs: Object.fromEntries(
      dossier.branches.map(b => [b.id, dossier.fuelInputs[b.id] ?? { ...DEFAULT_FUEL_INPUTS }])
    ),
    loading: Object.fromEntries(
      newAircraft.massBalance.stations.map(s => [s.name, 0])
    ),
    perfInputs: {},
    updatedAt: new Date().toISOString(),
  }
}

export function createNewDossier(aircraft: Aircraft, now: Date): FlightDossier {
  const branchId = crypto.randomUUID()
  return {
    id: crypto.randomUUID(),
    name: `${aircraft.name} ${now.toISOString().slice(0, 10)}`,
    date: now.toISOString().slice(0, 10),
    departureTime: '',
    aircraft: { ...aircraft, snapshotAt: now.toISOString() },
    branches: [{
      id: branchId,
      label: 'Aller',
      aerodromes: [],
      segments: [{ id: crypto.randomUUID(), role: 'ENROUTE' as const, name: 'Vol', distanceNm: 0, headingMag: 0, wind: null }],
      notes: '',
    }],
    fuelInputs: {
      [branchId]: { ...DEFAULT_FUEL_INPUTS },
    },
    loading: Object.fromEntries(aircraft.massBalance.stations.map(s => [s.name, 0])),
    perfRegulatory: 1.0,
    perfInputs: {},
    perfExtraAerodromes: [],
    notes: '',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}
