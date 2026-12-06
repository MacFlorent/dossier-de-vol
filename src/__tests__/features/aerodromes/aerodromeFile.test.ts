import { describe, it, expect } from 'vitest'
import {
  AerodromeFileError, mergeAerodromes, parseAerodromeFile, serializeAerodromes,
} from '@/features/aerodromes/aerodromeFile'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'

describe('aerodromeFile', () => {
  it('round-trips through serialize and parse', () => {
    const list = [makeAerodrome(), makeAerodrome({ icao: 'LFPO', name: 'Orly', position: undefined, elevationFt: undefined })]
    expect(parseAerodromeFile(serializeAerodromes(list))).toEqual(list)
  })

  it('writes version 2', () => {
    expect(JSON.parse(serializeAerodromes([makeAerodrome()])).version).toBe(2)
  })

  it('refuses a version 1 file with the format message', () => {
    const text = JSON.stringify({ version: 1, aerodromes: [makeAerodrome()] })
    expect(() => parseAerodromeFile(text)).toThrow(AerodromeFileError)
    expect(() => parseAerodromeFile(text)).toThrow(
      "Fichier d'aérodromes d'un format non pris en charge (version attendue : 2)",
    )
  })

  it('refuses truncated JSON with the JSON message', () => {
    expect(() => parseAerodromeFile('{"version": 2, "aerod')).toThrow('Fichier invalide — JSON malformé')
  })

  it('ignores old-format entries and refuses a file with none valid', () => {
    const old = { icao: 'LFPN', name: 'x', lat: 1, lng: 2, elevationFt: 3, runways: [], updatedAt: '' }
    const mixed = JSON.stringify({ version: 2, aerodromes: [old, makeAerodrome({ icao: 'LFPO' })] })
    expect(parseAerodromeFile(mixed).map((a) => a.icao)).toEqual(['LFPO'])
    const none = JSON.stringify({ version: 2, aerodromes: [old] })
    expect(() => parseAerodromeFile(none)).toThrow("Fichier d'aérodromes invalide — aucun aérodrome valide")
  })

  it('keeps one aerodrome for lfpn and LFPN, the last winning', () => {
    const text = JSON.stringify({
      version: 2,
      aerodromes: [makeAerodrome({ icao: 'lfpn', name: 'first' }), makeAerodrome({ icao: 'LFPN', name: 'last' })],
    })
    const parsed = parseAerodromeFile(text)
    expect(parsed).toHaveLength(1)
    expect(parsed[0]).toMatchObject({ icao: 'LFPN', name: 'last' })
  })

  it('mergeAerodromes counts additions and updates by normalized ICAO', () => {
    const existing = [makeAerodrome({ icao: 'LFPN' })]
    const incoming = [makeAerodrome({ icao: 'lf pn', name: 'new name' }), makeAerodrome({ icao: 'LFPO' })]
    const { toSave, added, updated } = mergeAerodromes(existing, incoming)
    expect(added).toBe(1)
    expect(updated).toBe(1)
    expect(toSave.map((a) => a.icao)).toEqual(['LFPN', 'LFPO'])
  })

  it('applies the editor rules: skips entries with an invalid heading or a zero length', () => {
    const runway = { ident: '07', headingMagDeg: 70, lengthFt: 3000, surface: 'hard' as const }
    const badHeading = makeAerodrome({ icao: 'LFAA', runways: [{ ...runway, headingMagDeg: 999 }] })
    const zeroLength = makeAerodrome({ icao: 'LFBB', runways: [{ ...runway, lengthFt: 0 }] })
    const valid = makeAerodrome({ icao: 'LFCC', runways: [runway] })
    const text = JSON.stringify({ version: 2, aerodromes: [badHeading, zeroLength, valid] })
    const parsed = parseAerodromeFile(text)
    expect(parsed.map((a) => a.icao)).toEqual(['LFCC'])
    expect(parsed[0].updatedAt).toBe(valid.updatedAt)
    const onlyBad = JSON.stringify({ version: 2, aerodromes: [badHeading, zeroLength] })
    expect(() => parseAerodromeFile(onlyBad)).toThrow("Fichier d'aérodromes invalide — aucun aérodrome valide")
  })
})
