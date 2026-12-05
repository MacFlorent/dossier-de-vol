import { describe, expect, it } from 'vitest'
import { aerodromeToForm, emptyAerodromeForm, formToAerodrome } from '@/features/aerodromes/aerodromeForm'
import type { AerodromeForm } from '@/features/aerodromes/aerodromeForm'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'

const now = new Date('2026-12-05T10:00:00.000Z')

function validForm(overrides: Partial<AerodromeForm> = {}): AerodromeForm {
  return { ...aerodromeToForm(makeAerodrome()), ...overrides }
}

describe('aerodromeForm', () => {
  it('round-trips an aerodrome, updatedAt becoming now', () => {
    const aerodrome = makeAerodrome()
    const result = formToAerodrome(aerodromeToForm(aerodrome), aerodrome, now)
    expect(result.errors).toEqual([])
    expect(result.aerodrome).toEqual({ ...aerodrome, updatedAt: now.toISOString() })
  })

  it('creates an empty form with the normalized icao', () => {
    expect(emptyAerodromeForm(' lfpn').icao).toBe('LFPN')
    expect(emptyAerodromeForm().icao).toBe('')
  })

  it('leaves lengthFt absent when emptied', () => {
    const form = validForm()
    form.runways = [{ ...form.runways[0], lengthFt: '' }]
    const { aerodrome } = formToAerodrome(form, undefined, now)
    expect(aerodrome?.runways[0]).not.toHaveProperty('lengthFt')
  })

  it('refuses a latitude without longitude', () => {
    const { errors } = formToAerodrome(validForm({ lonDeg: '' }), undefined, now)
    expect(errors).toEqual(['Position : latitude et longitude obligatoires ensemble'])
  })

  it('leaves position absent when both are empty', () => {
    const { aerodrome } = formToAerodrome(validForm({ latDeg: '', lonDeg: '' }), undefined, now)
    expect(aerodrome).not.toHaveProperty('position')
  })

  it('refuses out-of-range coordinates', () => {
    expect(formToAerodrome(validForm({ latDeg: '91' }), undefined, now).errors).toHaveLength(1)
    expect(formToAerodrome(validForm({ lonDeg: '181' }), undefined, now).errors).toHaveLength(1)
  })

  it('accepts a decimal comma', () => {
    const { aerodrome } = formToAerodrome(validForm({ latDeg: '48,75' }), undefined, now)
    expect(aerodrome?.position?.latDeg).toBe(48.75)
  })

  it('accepts a negative elevation and leaves an empty one absent', () => {
    expect(formToAerodrome(validForm({ elevationFt: '-12' }), undefined, now).aerodrome?.elevationFt).toBe(-12)
    expect(formToAerodrome(validForm({ elevationFt: '' }), undefined, now).aerodrome).not.toHaveProperty('elevationFt')
  })

  it('ignores a blank runway row', () => {
    const form = validForm()
    form.runways = [...form.runways, { ident: '', headingMagDeg: '', lengthFt: '', surface: 'hard', todaM: '', ldaM: '' }]
    const result = formToAerodrome(form, undefined, now)
    expect(result.errors).toEqual([])
    expect(result.aerodrome?.runways).toHaveLength(1)
  })

  it('refuses a runway without heading', () => {
    const form = validForm()
    form.runways = [form.runways[0], { ...form.runways[0], headingMagDeg: '' }]
    expect(formToAerodrome(form, undefined, now).errors).toEqual(['Piste 2 : identifiant et QFU obligatoires'])
  })

  it('refuses a heading of 400', () => {
    const form = validForm()
    form.runways = [{ ...form.runways[0], headingMagDeg: '400' }]
    expect(formToAerodrome(form, undefined, now).errors).toHaveLength(1)
  })

  it('refuses a TODA of 0', () => {
    const form = validForm()
    form.runways = [{ ...form.runways[0], todaM: '0' }]
    expect(formToAerodrome(form, undefined, now).errors).toEqual(['Piste 1 : la TODA doit être positive'])
  })

  it('normalizes the icao and requires icao and name', () => {
    expect(formToAerodrome(validForm({ icao: ' lfpn' }), undefined, now).aerodrome?.icao).toBe('LFPN')
    expect(formToAerodrome(validForm({ icao: ' ', name: '' }), undefined, now).errors).toEqual([
      'Code OACI obligatoire',
      'Nom obligatoire',
    ])
  })

  it('keeps the frequencies of the base aerodrome', () => {
    const base = makeAerodrome({ frequencies: [{ type: 'TWR', description: 'Tour', frequencyMhz: 118.3 }] })
    const { aerodrome } = formToAerodrome(aerodromeToForm(base), base, now)
    expect(aerodrome?.frequencies).toEqual(base.frequencies)
  })
})
