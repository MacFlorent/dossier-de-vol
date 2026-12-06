import { describe, it, expect } from 'vitest'
import { fuelStatus } from '@/features/dossier/fuel/fuelStatus'

describe('fuelStatus', () => {
  it('is INVALIDE on negative ground speed, even without capacity', () => {
    expect(fuelStatus({ requiredFuelL: 10, hasNegativeGs: true })).toEqual({ variant: 'error', label: 'INVALIDE' })
  })
  it('is INSUFFISANT above capacity', () => {
    expect(fuelStatus({ requiredFuelL: 120, capacityL: 110, hasNegativeGs: false })).toEqual({ variant: 'error', label: 'INSUFFISANT' })
  })
  it('is ATTENTION above 90% of capacity', () => {
    expect(fuelStatus({ requiredFuelL: 100, capacityL: 110, hasNegativeGs: false })).toEqual({ variant: 'warning', label: 'ATTENTION' })
  })
  it('is OK at or below 90% of capacity', () => {
    expect(fuelStatus({ requiredFuelL: 99, capacityL: 110, hasNegativeGs: false })).toEqual({ variant: 'success', label: 'OK' })
  })
  it('is undefined when capacity is unknown and ground speed positive', () => {
    expect(fuelStatus({ requiredFuelL: 50, hasNegativeGs: false })).toBeUndefined()
  })
})
