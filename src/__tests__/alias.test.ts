import { describe, it, expect } from 'vitest'
import { createFuelInputs } from '@/lib/fuel'

describe('alias @/', () => {
  it('résout @/ vers src/', () => {
    expect(createFuelInputs).toBeDefined()
  })
})
