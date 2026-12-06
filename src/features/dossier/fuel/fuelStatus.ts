export interface FuelStatus {
  variant: 'success' | 'warning' | 'error'
  label: 'OK' | 'ATTENTION' | 'INSUFFISANT' | 'INVALIDE'
}

interface FuelStatusInput {
  requiredFuelL: number
  /** Absente quand le devis de masse et centrage est inconnu. */
  capacityL?: number
  hasNegativeGs: boolean
}

/** Badge d'état du carburant requis ; `undefined` : rien à afficher (capacité inconnue, vitesse sol valide). */
export function fuelStatus({ requiredFuelL, capacityL, hasNegativeGs }: FuelStatusInput): FuelStatus | undefined {
  if (hasNegativeGs) return { variant: 'error', label: 'INVALIDE' }
  if (capacityL === undefined) return undefined
  if (requiredFuelL > capacityL) return { variant: 'error', label: 'INSUFFISANT' }
  if (requiredFuelL > capacityL * 0.9) return { variant: 'warning', label: 'ATTENTION' }
  return { variant: 'success', label: 'OK' }
}
