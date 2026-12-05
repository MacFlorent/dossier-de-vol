import { afterEach, describe, expect, it } from 'vitest'
import { DdvDatabase } from '@/lib/database/database'
import { MIGRATIONS } from '@/lib/database/migrations'
import { AerodromeRepository } from '@/lib/database/aerodromeRepository'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'

const opened: DdvDatabase[] = []

// A fresh database comes seeded: emptied here so that each test controls its content.
async function createRepository() {
  const database = new DdvDatabase({ name: crypto.randomUUID(), migrations: MIGRATIONS })
  opened.push(database)
  await (await database.db).clear('aerodromes')
  return new AerodromeRepository(database)
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((d) => d.close()))
})

describe('AerodromeRepository', () => {
  it('saves with a normalized icao then gets by any spelling', async () => {
    const repo = await createRepository()
    const saved = await repo.save(makeAerodrome({ icao: ' lfpn' }))
    expect(saved.icao).toBe('LFPN')
    expect(await repo.get(' lfpn')).toEqual(makeAerodrome({ icao: 'LFPN' }))
    expect(await repo.get('LFPN')).toEqual(saved)
  })

  it('returns undefined for an unknown icao', async () => {
    expect(await (await createRepository()).get('XXXX')).toBeUndefined()
  })

  it('does not touch updatedAt', async () => {
    const repo = await createRepository()
    const saved = await repo.save(makeAerodrome({ updatedAt: '2020-02-02T00:00:00.000Z' }))
    expect(saved.updatedAt).toBe('2020-02-02T00:00:00.000Z')
  })

  it('lists aerodromes sorted by icao', async () => {
    const repo = await createRepository()
    await repo.save(makeAerodrome({ icao: 'LFPO' }))
    await repo.save(makeAerodrome({ icao: 'LFBA' }))
    await repo.save(makeAerodrome({ icao: 'LFPN' }))
    expect((await repo.list()).map((a) => a.icao)).toEqual(['LFBA', 'LFPN', 'LFPO'])
  })

  it('deletes by normalized icao', async () => {
    const repo = await createRepository()
    await repo.save(makeAerodrome())
    await repo.delete(' lfpn ')
    expect(await repo.get('LFPN')).toBeUndefined()
  })

  it('saveMany writes everything with normalized icaos', async () => {
    const repo = await createRepository()
    await repo.saveMany([makeAerodrome({ icao: 'lfpn' }), makeAerodrome({ icao: 'LFPO' })])
    expect((await repo.list()).map((a) => a.icao)).toEqual(['LFPN', 'LFPO'])
  })
})
