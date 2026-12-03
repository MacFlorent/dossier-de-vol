import { isAircraft, normalizeRegistration } from '@/lib/aircraft'
import type { Aircraft } from '@/types/aircraft'

export const FLEET_FILE_VERSION = 2

export class FleetFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FleetFileError'
  }
}

export function serializeFleet(aircraft: Aircraft[]): string {
  return JSON.stringify({ version: FLEET_FILE_VERSION, aircraft }, null, 2)
}

/** Parses a fleet file. Invalid entries are ignored; the last of duplicate registrations wins. */
export function parseFleetFile(text: string): Aircraft[] {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new FleetFileError('Fichier invalide — JSON malformé')
  }
  const file = data as { version?: unknown; aircraft?: unknown } | null
  if (file?.version !== FLEET_FILE_VERSION || !Array.isArray(file.aircraft)) {
    throw new FleetFileError(
      `Fichier de flotte d'un format non pris en charge (version attendue : ${FLEET_FILE_VERSION})`,
    )
  }
  const byRegistration = new Map<string, Aircraft>()
  for (const entry of file.aircraft as unknown[]) {
    if (!isAircraft(entry)) continue
    const key = normalizeRegistration(entry.registration)
    byRegistration.delete(key) // re-insert so the surviving entry keeps its file position
    byRegistration.set(key, entry)
  }
  if (byRegistration.size === 0) {
    throw new FleetFileError('Fichier de flotte invalide — aucun avion valide dans le fichier')
  }
  return [...byRegistration.values()]
}

/**
 * Matches by normalized registration: an existing aircraft keeps its own id (updated),
 * a new one gets a fresh id (the file's id is not trusted).
 */
export function mergeFleet(
  existing: Aircraft[],
  selected: Aircraft[],
): { toSave: Aircraft[]; added: number; updated: number } {
  const idByRegistration = new Map(existing.map((a) => [normalizeRegistration(a.registration), a.id]))
  let added = 0
  let updated = 0
  const toSave = selected.map((a) => {
    const existingId = idByRegistration.get(normalizeRegistration(a.registration))
    if (existingId !== undefined) {
      updated++
      return { ...a, id: existingId }
    }
    added++
    return { ...a, id: crypto.randomUUID() }
  })
  return { toSave, added, updated }
}
