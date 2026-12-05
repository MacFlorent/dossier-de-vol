import { AERODROME_ROLES, type FlightAerodrome } from '@/types/dossier'

export type AeroRole = FlightAerodrome['role']

export const ROLE_LABELS: Record<AeroRole, string> = { DEP: 'DEP', ARR: 'ARR', ALTERNATE: 'ALT', OVERFLY: 'OVFL' }
export const ROLE_COLORS: Record<AeroRole, string> = {
  DEP: 'var(--color-blue)', ARR: 'var(--color-green)', ALTERNATE: 'var(--color-amber)', OVERFLY: 'var(--color-dim)',
}
export const ROLE_CYCLE: AeroRole[] = [...AERODROME_ROLES]

export function formatAlternateLabel(icao: string, aerodromeName?: string): string {
  return aerodromeName
    ? `Déroutement planifié ${icao} ${aerodromeName}`
    : `Déroutement planifié ${icao}`
}
