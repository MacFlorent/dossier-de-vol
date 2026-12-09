import { openDB, type IDBPDatabase } from 'idb'
import { logger } from '@/lib/utils/logger'
import { DB_NAME } from './constants'
import { MIGRATIONS, type Migration } from './migrations'
import type { DdvSchema } from './schema'

interface DdvDatabaseOptions {
  name?: string
  /**
   * `migrations[i]` upgrades the base from version `i` to `i + 1`; the base version is its length.
   * Must not be empty: version 0 is not a valid IndexedDB version and the open would fail.
   */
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

  /**
   * Ouverture paresseuse : la base n'est ouverte qu'au premier accès ; les accès concurrents
   * partagent la même ouverture. Une ouverture échouée n'est pas gardée : l'accès suivant réessaie.
   */
  get db(): Promise<IDBPDatabase<DdvSchema>> {
    if (!this.connection) {
      const connection = openDB<DdvSchema>(this.name, this.migrations.length, {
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
      this.connection = connection
      connection.catch(() => {
        if (this.connection === connection) this.connection = null
      })
    }
    return this.connection
  }

  /** Ferme la connexion. Une ouverture en échec est seulement journalisée : il n'y a rien à fermer. */
  async close(): Promise<void> {
    const connection = this.connection
    if (!connection) return
    this.connection = null
    try {
      ;(await connection).close()
    } catch (error) {
      logger.warn(`IndexedDB "${this.name}": ouverture en échec, rien à fermer`, error)
    }
  }
}
