import { normalizeIcao } from '@/lib/aerodrome'
import type { Aerodrome } from '@/types/aerodrome'
import type { DdvDatabase } from './database'

export class AerodromeRepository {
  private readonly database: DdvDatabase

  constructor(database: DdvDatabase) {
    this.database = database
  }

  /** All aerodromes, sorted by ICAO code. */
  async list(): Promise<Aerodrome[]> {
    const db = await this.database.db
    const all = await db.getAll('aerodromes')
    return all.sort((a, b) => a.icao.localeCompare(b.icao))
  }

  async get(icao: string): Promise<Aerodrome | undefined> {
    const db = await this.database.db
    return db.get('aerodromes', normalizeIcao(icao))
  }

  /** Saves with a normalized ICAO code. `updatedAt` is the caller's to set. */
  async save(aerodrome: Aerodrome): Promise<Aerodrome> {
    const db = await this.database.db
    const next = { ...aerodrome, icao: normalizeIcao(aerodrome.icao) }
    await db.put('aerodromes', next)
    return next
  }

  /** All-or-nothing: one transaction. */
  async saveMany(aerodromes: Aerodrome[]): Promise<void> {
    const db = await this.database.db
    const tx = db.transaction('aerodromes', 'readwrite')
    await Promise.all([
      ...aerodromes.map((a) => tx.store.put({ ...a, icao: normalizeIcao(a.icao) })),
      tx.done,
    ])
  }

  async delete(icao: string): Promise<void> {
    const db = await this.database.db
    await db.delete('aerodromes', normalizeIcao(icao))
  }
}
