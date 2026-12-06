import type { FlightBranch } from '@/types/dossier'
import type { AeroRole } from '@/lib/aviation/aerodromeRoles'

export interface PerfAerodromeTab {
  icao: string
  roles: AeroRole[]
  /** Manually added tabs can be closed; those coming from the branches cannot. */
  closable: boolean
}

const ROLE_ORDER: AeroRole[] = ['DEP', 'ALTERNATE', 'ARR']

/**
 * One tab per aerodrome of the branches (overflights excluded), sorted by the best role
 * (DEP, then ALTERNATE, then ARR), followed by the manually added aerodromes absent from the branches.
 */
export function perfAerodromeTabs(branches: FlightBranch[], extraIcaos: string[]): PerfAerodromeTab[] {
  const byIcao = new Map<string, Set<AeroRole>>()
  for (const branch of branches) {
    for (const aerodrome of branch.aerodromes) {
      if (aerodrome.role === 'OVERFLY') continue
      const roles = byIcao.get(aerodrome.icao) ?? new Set<AeroRole>()
      roles.add(aerodrome.role)
      byIcao.set(aerodrome.icao, roles)
    }
  }

  const rank = (roles: AeroRole[]) => Math.min(...roles.map(r => ROLE_ORDER.indexOf(r)))
  const auto = [...byIcao.entries()]
    .map(([icao, roles]) => ({ icao, roles: [...roles], closable: false }))
    .sort((a, b) => rank(a.roles) - rank(b.roles))

  const extra = extraIcaos
    .filter(icao => !byIcao.has(icao))
    .map(icao => ({ icao, roles: [] as AeroRole[], closable: true }))

  return [...auto, ...extra]
}
