import { afterEach, describe, expect, it, vi } from 'vitest'
import { DdvDatabase } from '@/lib/database/database'
import { MIGRATIONS, type Migration } from '@/lib/database/migrations'
import { logger } from '@/utils/logger'

const opened: DdvDatabase[] = []

function create(options: ConstructorParameters<typeof DdvDatabase>[0] = {}, name: string = crypto.randomUUID()) {
  const database = new DdvDatabase({ name, ...options })
  opened.push(database)
  return database
}

// Test migrations create stores by name, outside the typed schema.
const createStore = (storeName: string): Migration => (db) => {
  ;(db as unknown as IDBDatabase).createObjectStore(storeName)
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((d) => d.close()))
  vi.restoreAllMocks()
})

describe('DdvDatabase', () => {
  it('opens a new database at version MIGRATIONS.length with MIGRATIONS', async () => {
    const database = create({ migrations: MIGRATIONS })
    expect((await database.db).version).toBe(MIGRATIONS.length)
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

  it('shares one open between concurrent first reads', async () => {
    const open = vi.spyOn(indexedDB, 'open')
    const database = create()
    const [a, b] = await Promise.all([database.db, database.db])
    expect(a).toBe(b)
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('reopens the database when db is read after close()', async () => {
    const open = vi.spyOn(indexedDB, 'open')
    const database = create({ migrations: [createStore('a')] })
    const first = await database.db
    await database.close()
    const second = await database.db
    expect(second).not.toBe(first)
    expect([...second.objectStoreNames]).toEqual(['a'])
    expect(open).toHaveBeenCalledTimes(2)
  })

  // An existing database at a higher version than the migrations list makes the open fail.
  async function createAtVersion2(name: string) {
    const newer = create({ migrations: [createStore('a'), createStore('b')] }, name)
    await newer.db
    await newer.close()
  }

  it('retries the open on the next read after a failed open', async () => {
    const name = crypto.randomUUID()
    await createAtVersion2(name)
    const open = vi.spyOn(indexedDB, 'open')
    const older = create({ migrations: [createStore('a')] }, name)

    await expect(older.db).rejects.toThrow()
    await expect(older.db).rejects.toThrow()
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('close() does not throw when the pending open fails, and logs it', async () => {
    const name = crypto.randomUUID()
    await createAtVersion2(name)
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
    const older = create({ migrations: [createStore('a')] }, name)

    const pending = older.db
    await expect(older.close()).resolves.toBeUndefined()
    await expect(pending).rejects.toThrow()
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
