import type { DBSchema } from 'idb'
import type { Aerodrome } from '@/types/aerodrome'
import type { Aircraft } from '@/types/aircraft'
import type { FlightDossier } from '@/types/dossier'

export interface DdvSchema extends DBSchema {
  aircraft: { key: string; value: Aircraft }
  aerodromes: { key: string; value: Aerodrome }
  dossiers: { key: string; value: FlightDossier }
}
