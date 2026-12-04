import type { DBSchema } from 'idb'
import type { Aircraft } from '@/types/aircraft'

export interface DdvSchema extends DBSchema {
  aircraft: { key: string; value: Aircraft }
}
