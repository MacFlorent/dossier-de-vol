import { describe, it, expect } from 'vitest'
import { DEFAULT_FUEL_INPUTS } from '@/lib/aviation/fuelCalc'

describe('alias @/', () => {
  it('résout @/ vers src/', () => {
    expect(DEFAULT_FUEL_INPUTS).toBeDefined()
  })
})
