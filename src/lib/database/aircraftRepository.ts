import { normalizeRegistration } from '@/lib/aircraft'
import type { Aircraft } from '@/types/aircraft'
import type { DdvDatabase } from './database'

export class DuplicateRegistrationError extends Error {
  readonly registration: string

  constructor(registration: string) {
    super(`Immatriculation déjà utilisée : ${registration}`)
    this.name = 'DuplicateRegistrationError'
    this.registration = registration
  }
}

export class AircraftRepository {
  private readonly database: DdvDatabase

  constructor(database: DdvDatabase) {
    this.database = database
  }

  /** All aircraft, sorted by registration. */
  async list(): Promise<Aircraft[]> {
    const db = await this.database.db
    const all = await db.getAll('aircraft')
    return all.sort((a, b) => a.registration.localeCompare(b.registration))
  }

  async get(id: string): Promise<Aircraft | undefined> {
    const db = await this.database.db
    return db.get('aircraft', id)
  }

  /** Saves with a normalized registration; rejects if another aircraft already uses it. */
  async save(aircraft: Aircraft): Promise<Aircraft> {
    const [saved] = await this.write([aircraft])
    return saved
  }

  /** All-or-nothing: one transaction, aborted on the first duplicate. */
  async saveMany(aircraft: Aircraft[]): Promise<void> {
    await this.write(aircraft)
  }

  async delete(id: string): Promise<void> {
    const db = await this.database.db
    await db.delete('aircraft', id)
  }

  private async write(aircraft: Aircraft[]): Promise<Aircraft[]> {
    const db = await this.database.db
    const tx = db.transaction('aircraft', 'readwrite')
    const store = tx.objectStore('aircraft')
    try {
      const owners = new Map<string, string>() // registration -> aircraft id
      for (const existing of await store.getAll()) owners.set(existing.registration, existing.id)
      const saved: Aircraft[] = []
      for (const item of aircraft) {
        const registration = normalizeRegistration(item.registration)
        const owner = owners.get(registration)
        if (owner !== undefined && owner !== item.id) throw new DuplicateRegistrationError(registration)
        // The aircraft may be renamed: free its previous registration.
        for (const [reg, id] of owners) if (id === item.id) owners.delete(reg)
        owners.set(registration, item.id)
        const next = { ...item, registration }
        await store.put(next)
        saved.push(next)
      }
      await tx.done
      return saved
    } catch (error) {
      try {
        tx.abort()
      } catch {
        // already finished or aborted
      }
      await tx.done.catch(() => {})
      throw error
    }
  }
}
