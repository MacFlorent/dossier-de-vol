import type { FlightDossier } from '@/types/dossier'
import { DossierFactory } from '@/types/dossier'
import { makeAircraft } from './aircraft'

/** A complete dossier on a default aircraft, created at a fixed date. */
export function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return { ...DossierFactory.create(makeAircraft(), new Date('2026-12-05T10:00:00Z')), ...overrides }
}
