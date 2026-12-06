import { aircraftToForm, formToAircraft } from '@/features/aircraft/aircraftForm'
import type { AircraftForm } from '@/features/aircraft/aircraftForm'
import { AircraftFactory } from '@/types/aircraft'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

const options = { id: 'id-1', otherRegistrations: [] as string[] }

/** A valid form: aircraft round-tripped, then patched. */
function validForm(patch: Partial<AircraftForm> = {}) {
  return { ...aircraftToForm(makeAircraft()), ...patch }
}

function errorsOf(form: AircraftForm, opts = options): string[] {
  const result = formToAircraft(form, opts)
  return result.aircraft ? [] : result.errors
}

describe('formToAircraft', () => {
  it('round-trips an aircraft', () => {
    const aircraft = makeAircraft()
    const result = formToAircraft(aircraftToForm(aircraft), { ...options, id: aircraft.id })
    expect(result.errors).toEqual([])
    expect(result.aircraft).toEqual(aircraft)
  })

  it('round-trips an aircraft without wb nor performance', () => {
    const aircraft = { id: 'x', registration: 'F-AAAA', type: 'T', regimes: [] }
    const result = formToAircraft(aircraftToForm(aircraft), { ...options, id: 'x' })
    expect(result.aircraft).toEqual(aircraft)
  })

  it('accepts an empty form except the registration', () => {
    expect(errorsOf(aircraftToForm(AircraftFactory.empty()))).toEqual(['Immatriculation obligatoire'])
  })

  it('leaves wb absent (not 0) when every wb field is empty', () => {
    const form = validForm({ emptyWeightKg: '', emptyArmMm: '', stations: [], envelopeJson: '[]' })
    const result = formToAircraft(form, options)
    expect(result.aircraft).toBeDefined()
    expect(result.aircraft?.wb).toBeUndefined()
  })

  it('refuses two stations with the same name', () => {
    const form = validForm({
      stations: [
        { name: 'Pilote', armMm: '300', kind: 'dry', capacityL: '' },
        { name: ' Pilote ', armMm: '500', kind: 'dry', capacityL: '' },
      ],
    })
    const result = formToAircraft(form, options)
    expect(result.aircraft).toBeUndefined()
    expect(result.errors).toContain('Station "Pilote" : nom en double')
  })

  it('refuses a half-filled wb', () => {
    expect(errorsOf(validForm({ emptyWeightKg: '' }))).toContain('Masse à vide obligatoire')
  })

  it('refuses a regime with a missing value', () => {
    const form = validForm({ regimes: [{ label: 'Eco', tasKt: '', fuelBurnLH: '20' }] })
    expect(errorsOf(form)).toContain('Régime 1 : vitesse et consommation obligatoires')
  })

  it('ignores a fully empty regime row', () => {
    const form = validForm({ regimes: [{ label: '', tasKt: ' ', fuelBurnLH: '' }] })
    expect(formToAircraft(form, options).aircraft?.regimes).toEqual([])
  })

  it('accepts a decimal comma', () => {
    const form = validForm({ regimes: [{ label: 'Eco', tasKt: '95,5', fuelBurnLH: '20' }] })
    expect(formToAircraft(form, options).aircraft?.regimes[0].tasKt).toBe(95.5)
  })

  it('refuses a non numeric value', () => {
    const form = validForm({ regimes: [{ label: 'Eco', tasKt: 'abc', fuelBurnLH: '20' }] })
    expect(errorsOf(form).length).toBeGreaterThan(0)
  })

  it('refuses a fuel station without capacity', () => {
    const form = validForm({
      stations: [{ name: 'Réservoir', armMm: '1000', kind: 'fuel', capacityL: '' }],
    })
    expect(errorsOf(form)).toContain('Station 1 : capacité obligatoire pour une station carburant')
  })

  it('refuses a station without name or arm', () => {
    const form = validForm({ stations: [{ name: '', armMm: '300', kind: 'dry', capacityL: '' }] })
    expect(errorsOf(form)).toContain('Station 1 : nom et bras obligatoires')
  })

  it('ignores a fully blank station row', () => {
    const base = makeAircraft()
    const form = validForm({
      stations: [...aircraftToForm(base).stations, { name: ' ', armMm: '', kind: 'dry', capacityL: '' }],
    })
    expect(formToAircraft(form, options).aircraft?.wb?.stations).toEqual(base.wb?.stations)
  })

  it.each(['', '[]'])('reports a missing envelope (not invalid JSON) for %j when wb is started', (envelopeJson) => {
    const errors = errorsOf(validForm({ envelopeJson }))
    expect(errors).toContain('Enveloppe obligatoire (au moins 3 points)')
    expect(errors).not.toContain('Enveloppe : JSON invalide')
  })

  it('refuses a regime speed of 0', () => {
    const form = validForm({ regimes: [{ label: 'Eco', tasKt: '0', fuelBurnLH: '20' }] })
    expect(errorsOf(form)).toContain('Régime 1 : la vitesse doit être positive')
  })

  it('refuses a regime fuel burn of 0', () => {
    const form = validForm({ regimes: [{ label: 'Eco', tasKt: '100', fuelBurnLH: '0' }] })
    expect(errorsOf(form)).toContain('Régime 1 : la consommation doit être positive')
  })

  it('refuses a fuel capacity of 0', () => {
    const form = validForm({ stations: [{ name: 'Réservoir', armMm: '1000', kind: 'fuel', capacityL: '0' }] })
    expect(errorsOf(form)).toContain('Station 1 : la capacité doit être positive')
  })

  it('refuses an empty weight of 0', () => {
    expect(errorsOf(validForm({ emptyWeightKg: '0' }))).toContain('Masse à vide : doit être positive')
  })

  it('refuses an envelope of two points', () => {
    const form = validForm({
      envelopeJson: '[{"weightKg":500,"armMm":200},{"weightKg":900,"armMm":400}]',
    })
    expect(errorsOf(form)).toContain("Enveloppe : au moins 3 points { weightKg, armMm } attendus")
  })

  it('has no takeoff when takeoffJson is empty', () => {
    const result = formToAircraft(validForm({ takeoffJson: '  ' }), options)
    expect(result.aircraft?.performance?.takeoff).toBeUndefined()
    expect(result.aircraft?.performance?.landing).toBeDefined()
  })

  it('has no performance when both tables are empty', () => {
    const result = formToAircraft(validForm({ takeoffJson: '', landingJson: '' }), options)
    expect(result.aircraft?.performance).toBeUndefined()
  })

  it('prefixes table errors', () => {
    const table = JSON.stringify({
      weightsKg: [900, 800],
      pressureAltitudesFt: [0],
      oatsC: [0],
      valuesM: [[[1]], [[1]]],
    })
    const errors = errorsOf(validForm({ takeoffJson: table }))
    expect(errors.some((e) => e.startsWith('Table décollage : '))).toBe(true)
  })

  it('refuses invalid table JSON', () => {
    const errors = errorsOf(validForm({ landingJson: '{' }))
    expect(errors).toContain('Table atterrissage : JSON invalide')
  })

  it('normalizes the registration and rejects a duplicate', () => {
    const form = validForm({ registration: ' f-bpct' })
    expect(errorsOf(form, { id: 'x', otherRegistrations: ['F-BPCT'] })).toContain(
      'Immatriculation déjà utilisée par un autre avion',
    )
    const ok = formToAircraft(form, { id: 'x', otherRegistrations: [] })
    expect(ok.aircraft?.registration).toBe('F-BPCT')
  })
})
