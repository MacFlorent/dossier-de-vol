import type { IDBPDatabase, IDBPTransaction, StoreNames } from 'idb'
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
]
