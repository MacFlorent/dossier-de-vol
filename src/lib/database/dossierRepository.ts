import { isDossier } from '@/lib/dossier'
import type { FlightDossier } from '@/types/dossier'
import type { DdvDatabase } from './database'

export class DossierRepository {
  private readonly database: DdvDatabase

  constructor(database: DdvDatabase) {
    this.database = database
  }

  /** Valid dossiers, most recently updated first. A stored object of an outdated shape is skipped. */
  async list(): Promise<FlightDossier[]> {
    const db = await this.database.db
    const all = await db.getAll('dossiers')
    return all.filter(isDossier).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  /** `undefined` when absent or when the stored object is of an outdated shape. */
  async get(id: string): Promise<FlightDossier | undefined> {
    const db = await this.database.db
    const stored: unknown = await db.get('dossiers', id)
    return isDossier(stored) ? stored : undefined
  }

  /** Saves as is: `updatedAt` is the caller's to set. */
  async save(dossier: FlightDossier): Promise<FlightDossier> {
    const db = await this.database.db
    await db.put('dossiers', dossier)
    return dossier
  }

  async delete(id: string): Promise<void> {
    const db = await this.database.db
    await db.delete('dossiers', id)
  }
}
