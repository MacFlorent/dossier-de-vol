import type { StoredAerodrome } from '../../types'
import type { Aerodrome } from '@/types/aerodrome'
import { distanceNm } from '../aviation/coordinates'
import SEED from '../../../resources/aerodromes.json'

// TODO(refactor): temporaire, supprimé avec l'ancien stockage localStorage (tâche 5).
// Le modèle ancien exige des nombres : une valeur inconnue y devient 0, comme avant la migration.
function toStoredAerodrome(a: Aerodrome): StoredAerodrome {
  return {
    icao: a.icao,
    name: a.name,
    lat: a.position?.latDeg ?? 0,
    lng: a.position?.lonDeg ?? 0,
    elevationFt: a.elevationFt ?? 0,
    runways: a.runways.map(r => ({
      ident: r.ident,
      headingMag: r.headingMagDeg,
      lengthFt: r.lengthFt ?? 0,
      surface: r.surface,
      ...(r.todaM !== undefined && { toda: r.todaM }),
      ...(r.ldaM !== undefined && { lda: r.ldaM }),
    })),
    frequencies: a.frequencies,
    updatedAt: a.updatedAt,
  }
}

const KEY = 'dossier-de-vol:aerodromes_v2'

function load(): StoredAerodrome[] {
  const raw = localStorage.getItem(KEY)
  return raw ? (JSON.parse(raw) as StoredAerodrome[]) : []
}

function save(db: StoredAerodrome[]): void {
  localStorage.setItem(KEY, JSON.stringify(db))
}

export function initAerodromeDb(): void {
  if (localStorage.getItem(KEY) !== null) return
  save((SEED as Aerodrome[]).map(toStoredAerodrome))
}

export function getAerodromeDb(): StoredAerodrome[] {
  return load()
}

export function getAerodrome(icao: string): StoredAerodrome | undefined {
  return load().find(a => a.icao === icao)
}

export function upsertAerodrome(aerodrome: StoredAerodrome): void {
  const db = load()
  const idx = db.findIndex(a => a.icao === aerodrome.icao)
  if (idx >= 0) db[idx] = aerodrome
  else db.push(aerodrome)
  save(db)
}

export function deleteAerodromeFromDb(icao: string): void {
  save(load().filter(a => a.icao !== icao))
}

export function exportAerodromeDb(): void {
  const payload = JSON.stringify({ version: 1, aerodromes: load() }, null, 2)
  const blob = new Blob([payload], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `aerodromes-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function findIcaoByCoords(
  lat: number,
  lng: number,
  thresholdNm = 2,
): string | null {
  const db = load()
  let bestIcao: string | null = null
  let bestDist = thresholdNm

  for (const a of db) {
    const d = distanceNm(lat, lng, a.lat, a.lng)
    if (d < bestDist) {
      bestDist = d
      bestIcao = a.icao
    }
  }
  return bestIcao
}

export function importAerodromeDb(
  incoming: StoredAerodrome[]
): { added: number; updated: number } {
  const db = load()
  let added = 0, updated = 0
  for (const a of incoming) {
    const idx = db.findIndex(x => x.icao === a.icao)
    if (idx >= 0) { db[idx] = a; updated++ }
    else { db.push(a); added++ }
  }
  save(db)
  return { added, updated }
}
