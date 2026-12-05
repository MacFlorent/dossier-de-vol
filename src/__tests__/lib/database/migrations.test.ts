import { afterEach, describe, expect, it } from 'vitest'
import { DdvDatabase } from '@/lib/database/database'
import { MIGRATIONS } from '@/lib/database/migrations'
import { isAerodrome } from '@/lib/aerodrome'
import { makeAircraft } from '../../fixtures/aircraft'
import aerodromes from '../../../../resources/aerodromes.json'

const opened: DdvDatabase[] = []

function create(name: string) {
  const database = new DdvDatabase({ name, migrations: MIGRATIONS })
  opened.push(database)
  return database
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((d) => d.close()))
})

describe('resources/aerodromes.json', () => {
  it('holds only valid aerodromes, with the expected counts', () => {
    expect(aerodromes.every(isAerodrome)).toBe(true)
    const runways = aerodromes.flatMap((a) => a.runways)
    expect(aerodromes).toHaveLength(1190)
    expect(runways).toHaveLength(1250)
    expect(runways.filter((r) => !('lengthFt' in r))).toHaveLength(22)
    expect(aerodromes.filter((a) => a.elevationFt === 0)).toHaveLength(0)
  })
})

describe('migration v3 (aerodromes)', () => {
  it('seeds the aerodrome base on a new database', async () => {
    const db = await create(crypto.randomUUID()).db
    expect(await db.count('aerodromes')).toBe(1190)
    const lfpn = await db.get('aerodromes', 'LFPN')
    expect(lfpn?.name).toBe('Toussus-le-Noble Airport')
    expect(lfpn?.position).toEqual({ latDeg: 48.7519, lonDeg: 2.10619 })
    expect(lfpn?.elevationFt).toBe(538)
    expect(lfpn?.runways).toHaveLength(4)
    expect(lfpn?.runways[0]).toMatchObject({ ident: '07L', headingMagDeg: 70, lengthFt: 3609 })
  })

  it('does not seed again when the database is reopened', async () => {
    const name = crypto.randomUUID()
    const first = create(name)
    const db = await first.db
    await db.delete('aerodromes', 'LFNN')
    const lfpn = (await db.get('aerodromes', 'LFPN'))!
    await db.put('aerodromes', { ...lfpn, name: 'Modifié' })
    await first.close()

    const reopened = await create(name).db
    expect(await reopened.get('aerodromes', 'LFNN')).toBeUndefined()
    expect((await reopened.get('aerodromes', 'LFPN'))?.name).toBe('Modifié')
    expect(await reopened.count('aerodromes')).toBe(1189)
  })

  it('upgrades a v2 database: keeps the aircraft and seeds the aerodromes', async () => {
    const name = crypto.randomUUID()
    const v2 = new DdvDatabase({ name, migrations: MIGRATIONS.slice(0, 2) })
    opened.push(v2)
    await (await v2.db).put('aircraft', makeAircraft({ id: 'ac-upgrade' }))
    await v2.close()

    const upgraded = await create(name).db
    expect((await upgraded.get('aircraft', 'ac-upgrade'))?.id).toBe('ac-upgrade')
    expect(await upgraded.count('aerodromes')).toBe(1190)
  })
})
