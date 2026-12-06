import { describe, expect, it } from 'vitest'
import { DossierFactory } from '@/types/dossier'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

describe('DossierFactory.create', () => {
  const now = new Date('2026-12-05T10:00:00Z')

  it('generates a different id on each call', () => {
    const aircraft = makeAircraft()
    expect(DossierFactory.create(aircraft, now).id).not.toBe(DossierFactory.create(aircraft, now).id)
  })

  it('names the dossier after the aircraft and the date', () => {
    expect(DossierFactory.create(makeAircraft(), now).name).toBe('F-BPCT · DR400-120 2026-12-05')
  })

  it('freezes a snapshot of the aircraft', () => {
    const aircraft = makeAircraft()
    const dossier = DossierFactory.create(aircraft, now)
    expect(dossier.aircraft).toEqual({ ...aircraft, snapshotAt: now.toISOString() })
  })
})
