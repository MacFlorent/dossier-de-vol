// ── UI ────────────────────────────────────────────────────────────────────────

export type DossierTab = 'branches' | 'fuel' | 'wb' | 'perf'
export type Screen = 'home' | 'aircraft-editor' | 'dossier' | 'aerodrome-db' | 'aircraft-db'

// ── Résultats de calcul (non stockés) ────────────────────────────────────────

export interface WBResult {
  totalWeight: number
  totalMoment: number
  cg: number          // mm depuis datum
  inEnvelope: boolean
}

export interface PerfConditions {
  weight: number    // kg
  pa: number        // ft pression
  oat: number       // °C
  surfaceGrass: boolean
  windKt: number    // positif = face, négatif = arrière
}
