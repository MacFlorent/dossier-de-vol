import { afterEach, describe, expect, it, vi } from 'vitest'
import { DdvDatabase } from '@/lib/database/database'
import { MIGRATIONS, type Migration } from '@/lib/database/migrations'

const opened: DdvDatabase[] = []

function create(options: ConstructorParameters<typeof DdvDatabase>[0] = {}, name = crypto.randomUUID()) {
  const database = new DdvDatabase({ name, ...options })
  opened.push(database)
  return database
}

// The schema is empty for now, so test migrations create stores by name.
const createStore = (storeName: string): Migration => (db) => {
  ;(db as unknown as IDBDatabase).createObjectStore(storeName)
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((d) => d.close()))
  vi.restoreAllMocks()
})

describe('DdvDatabase', () => {
  it('opens a new database at version 1 with MIGRATIONS', async () => {
    const database = create({ migrations: MIGRATIONS })
    expect((await database.db).version).toBe(1)
  })

  it('applies every migration on a new database', async () => {
    const database = create({ migrations: [createStore('a'), createStore('b')] })
    const db = await database.db
    expect(db.version).toBe(2)
    expect([...db.objectStoreNames]).toEqual(['a', 'b'])
  })

  it('only runs the missing migrations when upgrading', async () => {
    const name = crypto.randomUUID()
    const m1 = vi.fn(createStore('a'))
    const m2 = vi.fn(createStore('b'))

    const first = create({ migrations: [m1] }, name)
    await first.db
    await first.close()
    expect(m1).toHaveBeenCalledTimes(1)

    const second = create({ migrations: [m1, m2] }, name)
    const db = await second.db
    expect(db.version).toBe(2)
    expect(m1).toHaveBeenCalledTimes(1)
    expect(m2).toHaveBeenCalledTimes(1)
  })

  it('does not open the database until db is read', async () => {
    const open = vi.spyOn(indexedDB, 'open')
    const database = create()
    expect(open).not.toHaveBeenCalled()
    await database.db
    expect(open).toHaveBeenCalledTimes(1)
  })
})
