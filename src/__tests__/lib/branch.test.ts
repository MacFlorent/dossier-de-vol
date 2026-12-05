import { describe, it, expect } from 'vitest'
import {
  addEnrouteSegment, moveSegment, removeSegment, replaceSegment,
  addAerodrome, cycleAerodromeRole, removeAerodrome,
  completeBranch, createBranch, createSegment, enrouteDistanceNm, isFlightBranch, isSegmentComplete,
} from '@/lib/branch'
import type { FlightBranch, FlightSegment } from '@/types/dossier'

function makeSegment(overrides: Partial<FlightSegment> = {}): FlightSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 60, headingMagDeg: 270, ...overrides }
}

function makeBranch(segments: FlightSegment[]): FlightBranch {
  return { id: 'b1', label: 'Aller', aerodromes: [], segments, notes: '' }
}

const fullBranch: FlightBranch = {
  id: 'b1',
  label: 'Aller',
  aerodromes: [
    { id: 'a1', icao: 'LFPN', role: 'DEP' },
    { id: 'a2', icao: 'LFOB', role: 'ARR' },
    { id: 'a3', icao: 'LFPO', role: 'ALTERNATE' },
  ],
  segments: [
    makeSegment({ wind: { directionDeg: 250, speedKt: 15 } }),
    makeSegment({ id: 's2', role: 'ALTERNATE', name: 'Déroutement', distanceNm: 20, headingMagDeg: 90 }),
  ],
  notes: 'vent fort',
}

/** The branch as a plain record, to break its shape. */
function withSegment(segment: Record<string, unknown>): Record<string, unknown> {
  return { ...fullBranch, segments: [segment] }
}

describe('createBranch', () => {
  it('has one ENROUTE segment named "Vol" without distance, heading nor wind', () => {
    const branch = createBranch('Aller')
    expect(branch.label).toBe('Aller')
    expect(branch.aerodromes).toEqual([])
    expect(branch.notes).toBe('')
    expect(branch.segments).toHaveLength(1)
    const [segment] = branch.segments
    expect(segment.role).toBe('ENROUTE')
    expect(segment.name).toBe('Vol')
    expect(Object.keys(segment).sort()).toEqual(['id', 'name', 'role'])
  })

  it('gives fresh ids', () => {
    const a = createBranch('Aller')
    const b = createBranch('Aller')
    expect(a.id).not.toBe(b.id)
    expect(a.segments[0].id).not.toBe(b.segments[0].id)
  })
})

describe('createSegment', () => {
  it('leaves distance, heading and wind absent', () => {
    const segment = createSegment('ALTERNATE', 'Déroutement')
    expect(segment).toEqual({ id: segment.id, role: 'ALTERNATE', name: 'Déroutement' })
    expect(Object.keys(segment).sort()).toEqual(['id', 'name', 'role'])
  })
})

describe('isFlightBranch', () => {
  it('accepts a new branch', () => {
    expect(isFlightBranch(createBranch('Aller'))).toBe(true)
  })

  it('accepts a complete branch with aerodromes, alternate and wind', () => {
    expect(isFlightBranch(fullBranch)).toBe(true)
  })

  it('rejects a segment in the old shape (headingMag, distance as a string)', () => {
    expect(isFlightBranch(withSegment({ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: '60', headingMag: 270 })))
      .toBe(false)
  })

  it('rejects a segment still carrying headingMag, even with a valid wind', () => {
    const old = { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 60, headingMag: 270, wind: { directionDeg: 250, speedKt: 15 } }
    expect(isFlightBranch(withSegment(old))).toBe(false)
  })

  it('rejects an aerodrome carrying identifier next to icao', () => {
    const branch = { ...fullBranch, aerodromes: [{ id: 'a1', icao: 'LFPN', identifier: 'LFPN', role: 'DEP' }] }
    expect(isFlightBranch(branch)).toBe(false)
  })

  it('rejects wind: null', () => {
    expect(isFlightBranch(withSegment({ ...makeSegment(), wind: null }))).toBe(false)
  })

  it('rejects an aerodrome with identifier instead of icao', () => {
    const branch = { ...fullBranch, aerodromes: [{ id: 'a1', identifier: 'LFPN', role: 'DEP' }] }
    expect(isFlightBranch(branch)).toBe(false)
  })

  it('rejects an aerodrome with an unknown role', () => {
    const branch = { ...fullBranch, aerodromes: [{ id: 'a1', icao: 'LFPN', role: 'DVRT' }] }
    expect(isFlightBranch(branch)).toBe(false)
  })

  it('rejects a branch without ENROUTE segment', () => {
    expect(isFlightBranch(makeBranch([makeSegment({ role: 'ALTERNATE' })]))).toBe(false)
  })

  it('rejects two ALTERNATE segments', () => {
    const branch = makeBranch([
      makeSegment(),
      makeSegment({ id: 's2', role: 'ALTERNATE' }),
      makeSegment({ id: 's3', role: 'ALTERNATE' }),
    ])
    expect(isFlightBranch(branch)).toBe(false)
  })

  it('rejects null and a branch without notes', () => {
    expect(isFlightBranch(null)).toBe(false)
    const noNotes: Record<string, unknown> = { ...fullBranch }
    delete noNotes.notes
    expect(isFlightBranch(noNotes)).toBe(false)
  })
})

describe('isSegmentComplete', () => {
  it('needs both distance and heading', () => {
    expect(isSegmentComplete(makeSegment())).toBe(true)
    expect(isSegmentComplete(makeSegment({ distanceNm: undefined }))).toBe(false)
    expect(isSegmentComplete(makeSegment({ headingMagDeg: undefined }))).toBe(false)
  })
})

describe('completeBranch', () => {
  it('returns the branch when every segment is complete', () => {
    expect(completeBranch(fullBranch)).toEqual(fullBranch)
  })

  it('is undefined when a segment has no distance', () => {
    expect(completeBranch(makeBranch([makeSegment(), makeSegment({ id: 's2', distanceNm: undefined })])))
      .toBeUndefined()
  })

  it('is undefined when a segment has no heading, the alternate included', () => {
    expect(completeBranch(makeBranch([makeSegment({ headingMagDeg: undefined })]))).toBeUndefined()
    expect(completeBranch(makeBranch([
      makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', headingMagDeg: undefined }),
    ]))).toBeUndefined()
  })
})

describe('enrouteDistanceNm', () => {
  it('sums the ENROUTE segments, ALTERNATE excluded', () => {
    const branch = makeBranch([
      makeSegment({ distanceNm: 60 }),
      makeSegment({ id: 's2', distanceNm: 40, headingMagDeg: undefined }),
      makeSegment({ id: 's3', role: 'ALTERNATE', distanceNm: 30 }),
    ])
    expect(enrouteDistanceNm(branch)).toBe(100)
  })

  it('ignores an alternate segment without distance', () => {
    const branch = makeBranch([makeSegment({ distanceNm: 60 }), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: undefined })])
    expect(enrouteDistanceNm(branch)).toBe(60)
  })

  it('is undefined when an ENROUTE segment has no distance', () => {
    expect(enrouteDistanceNm(makeBranch([makeSegment(), makeSegment({ id: 's2', distanceNm: undefined })])))
      .toBeUndefined()
  })
})

describe('segment editing', () => {
  const e1 = makeSegment({ id: 'e1' })
  const e2 = makeSegment({ id: 'e2' })
  const e3 = makeSegment({ id: 'e3' })
  const alt = makeSegment({ id: 'alt', role: 'ALTERNATE' })

  it('addEnrouteSegment appends an empty ENROUTE segment at the end without alternate', () => {
    const b = makeBranch([e1])
    const r = addEnrouteSegment(b)
    expect(r.segments).toHaveLength(2)
    expect(r.segments[1]).toMatchObject({ role: 'ENROUTE', name: '' })
    expect(b.segments).toHaveLength(1)
  })

  it('addEnrouteSegment inserts before the ALTERNATE segment', () => {
    const r = addEnrouteSegment(makeBranch([e1, alt]))
    expect(r.segments.map(s => s.role)).toEqual(['ENROUTE', 'ENROUTE', 'ALTERNATE'])
    expect(r.segments[2].id).toBe('alt')
  })

  it('removeSegment removes an ENROUTE segment', () => {
    expect(removeSegment(makeBranch([e1, e2]), 'e1').segments.map(s => s.id)).toEqual(['e2'])
  })

  it('removeSegment ignores the ALTERNATE, the last ENROUTE and unknown ids', () => {
    const b = makeBranch([e1, alt])
    expect(removeSegment(b, 'alt')).toBe(b)
    expect(removeSegment(b, 'e1')).toBe(b)
    expect(removeSegment(b, 'zz')).toBe(b)
  })

  it('moveSegment swaps among ENROUTE segments, skipping the ALTERNATE', () => {
    const b = makeBranch([e1, e2, alt])
    expect(moveSegment(b, 'e1', 1).segments.map(s => s.id)).toEqual(['e2', 'e1', 'alt'])
    expect(moveSegment(makeBranch([e1, e2, e3]), 'e3', -1).segments.map(s => s.id)).toEqual(['e1', 'e3', 'e2'])
  })

  it('moveSegment is a no-op at the edges, for the ALTERNATE and unknown ids', () => {
    const b = makeBranch([e1, e2, alt])
    expect(moveSegment(b, 'e1', -1)).toBe(b)
    expect(moveSegment(b, 'e2', 1)).toBe(b)
    expect(moveSegment(b, 'alt', -1)).toBe(b)
    expect(moveSegment(b, 'zz', 1)).toBe(b)
  })

  it('replaceSegment replaces by id', () => {
    const r = replaceSegment(makeBranch([e1, e2]), { ...e2, name: 'Neuf' })
    expect(r.segments[1].name).toBe('Neuf')
    expect(r.segments[0]).toBe(e1)
  })
})

describe('aerodrome editing', () => {
  const alternates = (b: FlightBranch) => b.segments.filter(s => s.role === 'ALTERNATE')

  it('stores the normalized ICAO', () => {
    const b = addAerodrome(createBranch('Aller'), ' lfpn ', 'DEP')
    expect(b.aerodromes).toHaveLength(1)
    expect(b.aerodromes[0]).toMatchObject({ icao: 'LFPN', role: 'DEP' })
    expect(b.aerodromes[0].id).toBeTruthy()
  })

  it('adding an ALTERNATE aerodrome creates the ALTERNATE segment', () => {
    const b = addAerodrome(createBranch('Aller'), 'LFPO', 'ALTERNATE')
    expect(alternates(b)).toHaveLength(1)
    expect(alternates(b)[0].name).toBe('Déroutement')
  })

  it('a second ALTERNATE aerodrome does not add another segment', () => {
    const b = addAerodrome(addAerodrome(createBranch('Aller'), 'LFPO', 'ALTERNATE'), 'LFOB', 'ALTERNATE')
    expect(alternates(b)).toHaveLength(1)
  })

  it('removing the last ALTERNATE aerodrome removes the segment', () => {
    const b1 = addAerodrome(addAerodrome(createBranch('Aller'), 'LFPO', 'ALTERNATE'), 'LFOB', 'ALTERNATE')
    const b2 = removeAerodrome(b1, b1.aerodromes[0].id)
    expect(alternates(b2)).toHaveLength(1)
    const b3 = removeAerodrome(b2, b2.aerodromes[0].id)
    expect(alternates(b3)).toHaveLength(0)
  })

  it('cycling the role to ALTERNATE then past it adds then removes the segment', () => {
    const b0 = addAerodrome(createBranch('Aller'), 'LFPN', 'DEP')
    const id = b0.aerodromes[0].id
    const b1 = cycleAerodromeRole(b0, id)   // ARR
    expect(alternates(b1)).toHaveLength(0)
    const b2 = cycleAerodromeRole(b1, id)   // ALTERNATE
    expect(b2.aerodromes[0].role).toBe('ALTERNATE')
    expect(alternates(b2)).toHaveLength(1)
    const b3 = cycleAerodromeRole(b2, id)   // OVERFLY
    expect(b3.aerodromes[0].role).toBe('OVERFLY')
    expect(alternates(b3)).toHaveLength(0)
  })
})
