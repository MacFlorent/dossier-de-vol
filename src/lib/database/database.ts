import { openDB, type IDBPDatabase } from 'idb'
import { logger } from '@/utils/logger'
import { DB_NAME } from './constants'
import { MIGRATIONS, type Migration } from './migrations'
import type { DdvSchema } from './schema'

interface DdvDatabaseOptions {
  name?: string
  migrations?: Migration[]
}

export class DdvDatabase {
  private readonly name: string
  private readonly migrations: Migration[]
  private connection: Promise<IDBPDatabase<DdvSchema>> | null = null

  constructor({ name = DB_NAME, migrations = MIGRATIONS }: DdvDatabaseOptions = {}) {
    this.name = name
    this.migrations = migrations
  }

  /** Ouverture paresseuse : la base n'est ouverte qu'au premier accès. */
  get db(): Promise<IDBPDatabase<DdvSchema>> {
    this.connection ??= openDB<DdvSchema>(this.name, this.migrations.length, {
      upgrade: (db, oldVersion, newVersion, tx) => {
        const target = newVersion ?? this.migrations.length
        for (let v = oldVersion; v < target; v++) {
          logger.info(`IndexedDB "${this.name}": migration v${v} -> v${v + 1}`)
          this.migrations[v](db, tx)
        }
      },
      // Un autre onglet met la base à jour : on libère la connexion.
      blocking: () => {
        void this.close()
      },
    })
    return this.connection
  }

  async close(): Promise<void> {
    if (!this.connection) return
    const connection = this.connection
    this.connection = null
    ;(await connection).close()
  }
}
