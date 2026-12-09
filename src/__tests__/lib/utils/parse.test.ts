import { describe, expect, it } from 'vitest'
import { isBlank, parseNumber } from '@/lib/utils/parse'

describe('parseNumber', () => {
  it('treats empty text as absent', () => {
    expect(parseNumber('')).toEqual({})
    expect(parseNumber('  ')).toEqual({})
  })
  it('accepts a decimal comma', () => {
    expect(parseNumber('48,75')).toEqual({ value: 48.75 })
  })
  it('flags text as invalid', () => {
    expect(parseNumber('abc')).toEqual({ invalid: true })
  })
})

describe('isBlank', () => {
  it('detects blank text', () => {
    expect(isBlank(' ')).toBe(true)
    expect(isBlank('a')).toBe(false)
  })
})
