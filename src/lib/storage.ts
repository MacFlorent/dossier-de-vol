import type { FlightDossier } from '../types'
import { isAircraft } from '@/lib/aircraft'

// ── Dossier (localStorage) ────────────────────────────────────────────────────

const DOSSIER_KEY_PREFIX = 'dossier-de-vol:dossier:'
const DOSSIER_INDEX_KEY = 'dossier-de-vol:dossiers:index'

export function listDossiers(): FlightDossier[] {
  const raw = localStorage.getItem(DOSSIER_INDEX_KEY)
  if (!raw) return []
  const ids: string[] = JSON.parse(raw)
  return ids
    .flatMap(id => {
      const d = getDossier(id)
      return d ? [d] : []
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function getDossier(id: string): FlightDossier | null {
  const raw = localStorage.getItem(DOSSIER_KEY_PREFIX + id)
  if (!raw) return null
  const dossier = migrateDossier(JSON.parse(raw))
  // A dossier whose aircraft snapshot predates the current model is ignored (no migration).
  return isAircraft(dossier.aircraft) ? dossier : null
}

export function saveDossier(dossier: FlightDossier): void {
  localStorage.setItem(DOSSIER_KEY_PREFIX + dossier.id, JSON.stringify(dossier))
  const raw = localStorage.getItem(DOSSIER_INDEX_KEY)
  const ids: string[] = raw ? JSON.parse(raw) : []
  if (!ids.includes(dossier.id)) {
    ids.push(dossier.id)
    localStorage.setItem(DOSSIER_INDEX_KEY, JSON.stringify(ids))
  }
}

export function deleteDossier(id: string): void {
  localStorage.removeItem(DOSSIER_KEY_PREFIX + id)
  const raw = localStorage.getItem(DOSSIER_INDEX_KEY)
  if (!raw) return
  const ids: string[] = JSON.parse(raw)
  localStorage.setItem(DOSSIER_INDEX_KEY, JSON.stringify(ids.filter(i => i !== id)))
}

export function duplicateDossier(dossier: FlightDossier): FlightDossier {
  const now = new Date().toISOString()
  return { ...dossier, id: crypto.randomUUID(), name: `${dossier.name} (copie)`, createdAt: now, updatedAt: now }
}

// ── Dossier (JSON file) ──────────────────────────────────────────────────────

export function migrateDossier(d: unknown): FlightDossier {
  const data = d as Record<string, unknown>
  // Migrate pre-branches dossiers
  if (!Array.isArray(data.branches)) {
    const branchId = crypto.randomUUID()
    data.branches = [{
      id: branchId,
      label: 'Aller',
      aerodromes: [],
      segments: [{ id: crypto.randomUUID(), role: 'ENROUTE', name: 'Vol', distanceNm: 0, headingMag: 0, wind: null }],
      notes: '',
    }]
    // Migrate fuelInputs: FuelInputs → Record<branchId, FuelInputs>
    if (data.fuelInputs && typeof (data.fuelInputs as Record<string, unknown>).gsBase === 'number') {
      const legacy = data.fuelInputs as Record<string, unknown>
      const rest = Object.fromEntries(
        Object.entries(legacy).filter(([k]) => k !== 'gsBase' && k !== 'windAdjust' && k !== 'derouteMin'),
      )
      data.fuelInputs = { [branchId]: rest }
    }
  }
  if (!Array.isArray(data.perfExtraAerodromes)) data.perfExtraAerodromes = []

  // Migrate legacy perfInputs wind fields: windDirDeg/windSpeedKt → wind
  if (data.perfInputs && typeof data.perfInputs === 'object') {
    for (const entry of Object.values(data.perfInputs as Record<string, unknown>)) {
      const perf = entry as Record<string, unknown>
      if (perf.wind === undefined) {
        const dir = perf.windDirDeg
        const speed = perf.windSpeedKt
        perf.wind = (typeof dir === 'number' && typeof speed === 'number')
          ? { directionDeg: dir, speedKt: speed }
          : null
      }
      delete perf.windDirDeg
      delete perf.windSpeedKt
    }
  }

  // Remove legacy fields
  delete data.route
  delete data.navOverrides
  delete data.navNotes
  return data as unknown as FlightDossier
}

export function downloadDossier(dossier: FlightDossier): void {
  const json = JSON.stringify(dossier, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `dossier-de-vol-${dossier.name.replace(/[^a-zA-Z0-9-]/g, '_')}-${dossier.date}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function loadDossierFromFile(file: File): Promise<FlightDossier> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string
        const data = JSON.parse(text)
        if (!data.id || !data.name || !data.aircraft) {
          reject(new Error('Fichier de dossier invalide — champs requis manquants (id, name, aircraft)'))
          return
        }
        const dossier = migrateDossier(data)
        if (!isAircraft(dossier.aircraft)) {
          reject(new Error("Fichier de dossier d'un ancien format — avion non reconnu"))
          return
        }
        resolve(dossier)
      } catch {
        reject(new Error('Fichier de dossier invalide — JSON malformé'))
      }
    }
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsText(file)
  })
}
