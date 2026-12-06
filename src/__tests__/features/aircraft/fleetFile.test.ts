import { describe, it, expect } from 'vitest'
import { FleetFileError, mergeFleet, parseFleetFile, serializeFleet } from '@/features/aircraft/fleetFile'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

describe('fleetFile', () => {
  it('round-trips a fleet through serialize and parse', () => {
    const a = makeAircraft({ registration: 'F-AAAA' })
    const b = makeAircraft({ registration: 'F-BBBB', wb: undefined, performance: undefined })
    expect(parseFleetFile(serializeFleet([a, b]))).toEqual([a, b])
  })

  it('serializes as version 2, indented by 2', () => {
    const a = makeAircraft()
    expect(serializeFleet([a])).toBe(JSON.stringify({ version: 2, aircraft: [a] }, null, 2))
  })

  it('refuses a version 1 file with the format message', () => {
    const text = JSON.stringify({ version: 1, aircraft: [makeAircraft()] })
    expect(() => parseFleetFile(text)).toThrow(FleetFileError)
    expect(() => parseFleetFile(text)).toThrow("Fichier de flotte d'un format non pris en charge (version attendue : 2)")
  })

  it('refuses a file whose aircraft is not an array', () => {
    expect(() => parseFleetFile(JSON.stringify({ version: 2, aircraft: {} }))).toThrow(/format non pris en charge/)
  })

  it('refuses truncated JSON', () => {
    const text = serializeFleet([makeAircraft()]).slice(0, 30)
    expect(() => parseFleetFile(text)).toThrow(FleetFileError)
    expect(() => parseFleetFile(text)).toThrow('Fichier invalide — JSON malformé')
  })

  it('ignores an old-format entry and keeps the valid one', () => {
    const valid = makeAircraft()
    const old = { id: 'x', name: 'DR400', registration: 'F-OLD', characteristics: {}, massBalance: {} }
    const text = JSON.stringify({ version: 2, aircraft: [old, valid] })
    expect(parseFleetFile(text)).toEqual([valid])
  })

  it('drops unknown keys of an entry', () => {
    const valid = makeAircraft()
    const text = JSON.stringify({ version: 2, aircraft: [{ ...valid, sdReference: 'x', extra: 1 }] })
    expect(parseFleetFile(text)).toEqual([valid])
  })

  it('skips an entry that the editor would refuse (empty envelope)', () => {
    const bad = makeAircraft({
      registration: 'F-BAD1',
      wb: { ...makeAircraft().wb!, envelopePoints: [] },
    })
    const valid = makeAircraft()
    expect(parseFleetFile(serializeFleet([bad, valid]))).toEqual([valid])
  })

  it('skips an entry with an empty registration', () => {
    const bad = makeAircraft({ registration: '  ' })
    const valid = makeAircraft()
    expect(parseFleetFile(serializeFleet([bad, valid]))).toEqual([valid])
  })

  it('refuses a file without any valid aircraft', () => {
    const text = JSON.stringify({ version: 2, aircraft: [{ id: 'x' }] })
    expect(() => parseFleetFile(text)).toThrow('Fichier de flotte invalide — aucun avion valide dans le fichier')
  })

  it('keeps only the last entry of a normalized-duplicate registration', () => {
    const first = makeAircraft({ registration: 'F-BPCT' })
    const last = makeAircraft({ registration: 'f-bpct ' })
    expect(parseFleetFile(serializeFleet([first, last]))).toEqual([last])
  })
})

describe('mergeFleet', () => {
  it('updates an existing aircraft under its own id and gives new ones a fresh id', () => {
    const existing = makeAircraft({ id: 'e1', registration: 'F-BPCT' })
    const fileSame = makeAircraft({ id: 'f1', registration: 'f-bpct' })
    const fileNew = makeAircraft({ id: 'f2', registration: 'F-NEUF' })
    const { toSave, added, updated } = mergeFleet([existing], [fileSame, fileNew])
    expect(added).toBe(1)
    expect(updated).toBe(1)
    expect(toSave).toHaveLength(2)
    expect(toSave[0].id).toBe('e1')
    expect(toSave[1].registration).toBe('F-NEUF')
    expect(toSave[1].id).not.toBe('f2')
  })
})
