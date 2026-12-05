import { isAerodrome, normalizeIcao } from '@/lib/aerodrome'
import { aerodromeToForm, formToAerodrome } from '@/features/aerodromes/aerodromeForm'
import type { Aerodrome } from '@/types/aerodrome'

export const AERODROME_FILE_VERSION = 2

export class AerodromeFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AerodromeFileError'
  }
}

export function serializeAerodromes(aerodromes: Aerodrome[]): string {
  return JSON.stringify({ version: AERODROME_FILE_VERSION, aerodromes }, null, 2)
}

/** Parses an aerodrome file. Invalid entries are ignored; the last of duplicate ICAO codes wins. */
export function parseAerodromeFile(text: string): Aerodrome[] {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new AerodromeFileError('Fichier invalide — JSON malformé')
  }
  const file = data as { version?: unknown; aerodromes?: unknown } | null
  if (file?.version !== AERODROME_FILE_VERSION || !Array.isArray(file.aerodromes)) {
    throw new AerodromeFileError(
      `Fichier d'aérodromes d'un format non pris en charge (version attendue : ${AERODROME_FILE_VERSION})`,
    )
  }
  const byIcao = new Map<string, Aerodrome>()
  for (const entry of file.aerodromes as unknown[]) {
    if (!isAerodrome(entry)) continue
    // Same rules as the editor (headings, lengths, ...): entries it would refuse are skipped.
    // The result normalizes the ICAO and drops unknown keys; the entry keeps its own updatedAt.
    const result = formToAerodrome(aerodromeToForm(entry), entry, new Date())
    if (!result.aerodrome) continue
    const aerodrome = { ...result.aerodrome, updatedAt: entry.updatedAt }
    byIcao.delete(aerodrome.icao) // re-insert so the surviving entry keeps its file position
    byIcao.set(aerodrome.icao, aerodrome)
  }
  if (byIcao.size === 0) {
    throw new AerodromeFileError('Fichier d\'aérodromes invalide — aucun aérodrome valide')
  }
  return [...byIcao.values()]
}

/** Counts additions and updates by normalized ICAO code. Incoming entries replace stored ones. */
export function mergeAerodromes(
  existing: Aerodrome[],
  incoming: Aerodrome[],
): { toSave: Aerodrome[]; added: number; updated: number } {
  const known = new Set(existing.map((a) => normalizeIcao(a.icao)))
  let added = 0
  let updated = 0
  for (const a of incoming) {
    if (known.has(normalizeIcao(a.icao))) updated++
    else added++
  }
  return { toSave: incoming.map((a) => ({ ...a, icao: normalizeIcao(a.icao) })), added, updated }
}
