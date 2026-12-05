import { isDossier } from '@/lib/dossier'
import type { FlightDossier } from '@/types/dossier'

export const DOSSIER_FILE_VERSION = 2

export class DossierFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DossierFileError'
  }
}

export function serializeDossier(d: FlightDossier): string {
  return JSON.stringify({ version: DOSSIER_FILE_VERSION, dossier: d }, null, 2)
}

export function dossierFileName(d: FlightDossier): string {
  return `dossier-de-vol-${d.name.replace(/[^a-zA-Z0-9-]/g, '_')}-${d.date}.json`
}

/** Parses a dossier file. The id is kept as is: the caller decides how to avoid collisions. */
export function parseDossierFile(text: string): FlightDossier {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new DossierFileError('Fichier invalide — JSON malformé')
  }
  const file = data as { version?: unknown; dossier?: unknown } | null
  if (file?.version !== DOSSIER_FILE_VERSION) {
    throw new DossierFileError(
      `Fichier de dossier d'un format non pris en charge (version attendue : ${DOSSIER_FILE_VERSION})`,
    )
  }
  if (!isDossier(file.dossier)) throw new DossierFileError('Fichier de dossier invalide')
  return file.dossier
}
