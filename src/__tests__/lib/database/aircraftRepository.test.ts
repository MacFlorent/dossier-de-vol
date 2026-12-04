import { afterEach, describe, expect, it } from 'vitest'
import { DdvDatabase } from '@/lib/database/database'
import { AircraftRepository, DuplicateRegistrationError } from '@/lib/database/aircraftRepository'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

const opened: DdvDatabase[] = []

function createRepository() {
  const database = new DdvDatabase({ name: crypto.randomUUID() })
  opened.push(database)
  return new AircraftRepository(database)
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((d) => d.close()))
})

describe('AircraftRepository', () => {
  it('saves then gets an aircraft with a normalized registration', async () => {
    const repo = createRepository()
    const aircraft = makeAircraft({ registration: ' f-bpct' })
    const saved = await repo.save(aircraft)
    expect(saved.registration).toBe('F-BPCT')
    expect(await repo.get(aircraft.id)).toEqual({ ...aircraft, registration: 'F-BPCT' })
  })

  it('returns undefined for an unknown id', async () => {
    expect(await createRepository().get('inconnu')).toBeUndefined()
  })

  it('lists aircraft sorted by registration', async () => {
    const repo = createRepository()
    await repo.save(makeAircraft({ registration: 'F-BBBB' }))
    await repo.save(makeAircraft({ registration: 'F-AAAA' }))
    expect((await repo.list()).map((a) => a.registration)).toEqual(['F-AAAA', 'F-BBBB'])
  })

  it('rejects another aircraft with the same normalized registration and changes nothing', async () => {
    const repo = createRepository()
    const first = makeAircraft({ registration: 'F-AAAA' })
    await repo.save(first)
    const other = makeAircraft({ registration: ' f-aaaa ' })
    await expect(repo.save(other)).rejects.toBeInstanceOf(DuplicateRegistrationError)
    expect(await repo.list()).toEqual([first])
  })

  it('exposes the registration on the error', async () => {
    const repo = createRepository()
    await repo.save(makeAircraft({ registration: 'F-AAAA' }))
    const error = await repo.save(makeAircraft({ registration: 'f-aaaa' })).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(DuplicateRegistrationError)
    expect((error as DuplicateRegistrationError).registration).toBe('F-AAAA')
    expect((error as Error).message).toBe('Immatriculation déjà utilisée : F-AAAA')
  })

  it('accepts re-saving the same aircraft modified', async () => {
    const repo = createRepository()
    const aircraft = makeAircraft({ registration: 'F-AAAA' })
    await repo.save(aircraft)
    await repo.save({ ...aircraft, type: 'DR400-140' })
    expect((await repo.get(aircraft.id))?.type).toBe('DR400-140')
  })

  it('saveMany saves all aircraft', async () => {
    const repo = createRepository()
    await repo.saveMany([makeAircraft({ registration: 'F-AAAA' }), makeAircraft({ registration: 'F-BBBB' })])
    expect(await repo.list()).toHaveLength(2)
  })

  it('saveMany writes nothing when one aircraft is a duplicate', async () => {
    const repo = createRepository()
    const existing = makeAircraft({ registration: 'F-CCCC' })
    await repo.save(existing)
    await expect(
      repo.saveMany([makeAircraft({ registration: 'F-AAAA' }), makeAircraft({ registration: 'f-cccc' })]),
    ).rejects.toBeInstanceOf(DuplicateRegistrationError)
    expect(await repo.list()).toEqual([existing])
  })

  it('saveMany rejects duplicates inside the batch', async () => {
    const repo = createRepository()
    await expect(
      repo.saveMany([makeAircraft({ registration: 'F-AAAA' }), makeAircraft({ registration: 'F-AAAA' })]),
    ).rejects.toBeInstanceOf(DuplicateRegistrationError)
    expect(await repo.list()).toEqual([])
  })

  it('deletes an aircraft', async () => {
    const repo = createRepository()
    const aircraft = makeAircraft()
    await repo.save(aircraft)
    await repo.delete(aircraft.id)
    expect(await repo.get(aircraft.id)).toBeUndefined()
  })
})
