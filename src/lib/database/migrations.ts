import type { IDBPDatabase, IDBPTransaction, StoreNames } from 'idb'
import type { Aerodrome } from '@/types/aerodrome'
import aerodromeSeed from '../../../resources/aerodromes.json'
import type { DdvSchema } from './schema'

export type Migration = (
  db: IDBPDatabase<DdvSchema>,
  tx: IDBPTransaction<DdvSchema, StoreNames<DdvSchema>[], 'versionchange'>,
) => void

/** L'index `i` fait passer la base de la version `i` à `i + 1`. Ne jamais modifier une migration publiée. */
export const MIGRATIONS: Migration[] = [
  // v1 : schéma initial (aucun store)
  () => {},
  // v2 : flotte d'avions
  (db) => {
    db.createObjectStore('aircraft', { keyPath: 'id' })
  },
  // v3 : base d'aérodromes, amorcée avec resources/aerodromes.json dans la même transaction.
  // Une migration ne s'exécute qu'une fois par navigateur : l'amorçage n'est donc jamais rejoué.
  (db, tx) => {
    db.createObjectStore('aerodromes', { keyPath: 'icao' })
    const store = tx.objectStore('aerodromes')
    // Sans await : la transaction de mise à niveau se termine d'elle-même après les `put`.
    for (const aerodrome of aerodromeSeed as Aerodrome[]) void store.put(aerodrome)
  },
  // v4 : dossiers de vol
  (db) => {
    db.createObjectStore('dossiers', { keyPath: 'id' })
  },
]
