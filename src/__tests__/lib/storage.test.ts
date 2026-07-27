import { importFleet, duplicateAircraft, saveAircraft, listAircraft, getAircraft, saveDossier, getDossier, listDossiers, deleteDossier, duplicateDossier } from '../../lib/storage'
import type { Aircraft, FlightDossier } from '../../types'

const makeAircraft = (overrides: Partial<Aircraft> = {}): Aircraft => ({
  id: 'test-id-1',
  name: 'DR221',
  registration: 'F-BPCT',
  characteristics: {
    regimes: [{ label: '75%', speed: 108, fuelBurn: 22 }],
  },
  massBalance: {
    emptyWeight: 615,
    emptyArm: 345,
    stations: [],
    envelopePoints: [],
  },
  performance: {
    toTable: { weights: [840], pressureAltitudes: [0], oats: [15], values: [[[440]]] },
    ldgTable: { weights: [840], pressureAltitudes: [0], oats: [15], values: [[[510]]] },
  },
  ...overrides,
})

beforeEach(() => {
  localStorage.clear()
})

describe('importFleet', () => {
  it('adds a new aircraft when registration does not exist', () => {
    const ac = makeAircraft()
    const result = importFleet([ac])
    expect(result.added).toBe(1)
    expect(result.updated).toBe(0)
    const fleet = listAircraft()
    expect(fleet).toHaveLength(1)
    expect(fleet[0].registration).toBe('F-BPCT')
  })

  it('generates a new UUID for added aircraft (does not use imported id)', () => {
    const ac = makeAircraft({ id: 'imported-id' })
    importFleet([ac])
    const fleet = listAircraft()
    expect(fleet[0].id).not.toBe('imported-id')
  })

  it('updates existing aircraft when registration already exists, preserving id', () => {
    const existing = makeAircraft({ id: 'original-id', name: 'Old Name' })
    saveAircraft(existing)

    const updated = makeAircraft({ id: 'different-id', name: 'New Name' })
    const result = importFleet([updated])

    expect(result.added).toBe(0)
    expect(result.updated).toBe(1)
    const fleet = listAircraft()
    expect(fleet).toHaveLength(1)
    expect(fleet[0].name).toBe('New Name')
    expect(fleet[0].id).toBe('original-id')   // existing id preserved
  })

  it('handles a mix of new and existing aircraft', () => {
    const existing = makeAircraft({ id: 'id-1', registration: 'F-BPCT' })
    saveAircraft(existing)

    const newAc = makeAircraft({ id: 'id-2', registration: 'F-GHKJ' })
    const result = importFleet([existing, newAc])

    expect(result.added).toBe(1)
    expect(result.updated).toBe(1)
    expect(listAircraft()).toHaveLength(2)
  })

  it('returns { added: 0, updated: 0 } for empty array', () => {
    const result = importFleet([])
    expect(result).toEqual({ added: 0, updated: 0 })
  })

  it('handles duplicate registrations in input — last entry wins', () => {
    const first = makeAircraft({ id: 'id-1', name: 'First' })
    const second = makeAircraft({ id: 'id-2', name: 'Second', registration: 'F-BPCT' })
    const result = importFleet([first, second])
    expect(result.added).toBe(1)
    const fleet = listAircraft()
    expect(fleet).toHaveLength(1)
    expect(fleet[0].name).toBe('Second')
  })
})

describe('duplicateAircraft', () => {
  it('returns a copy with a new id', () => {
    const ac = makeAircraft({ id: 'original-id' })
    const copy = duplicateAircraft(ac)
    expect(copy.id).not.toBe('original-id')
  })

  it('clears registration on the copy', () => {
    const ac = makeAircraft({ registration: 'F-BPCT' })
    const copy = duplicateAircraft(ac)
    expect(copy.registration).toBe('')
  })

  it('appends " (copie)" to the name', () => {
    const ac = makeAircraft({ name: 'DR221' })
    const copy = duplicateAircraft(ac)
    expect(copy.name).toBe('DR221 (copie)')
  })

  it('does NOT save to localStorage', () => {
    const ac = makeAircraft()
    duplicateAircraft(ac)
    expect(listAircraft()).toHaveLength(0)
  })

  it('preserves all other fields', () => {
    const ac = makeAircraft()
    const copy = duplicateAircraft(ac)
    expect(copy.massBalance).toEqual(ac.massBalance)
    expect(copy.performance).toEqual(ac.performance)
    expect(copy.characteristics).toEqual(ac.characteristics)
  })
})

describe('getAircraft — fuelCapacity migration', () => {
  afterEach(() => localStorage.clear())

  it('splits a legacy global fuelCapacity evenly across fuel stations without capacityL', () => {
    const legacy = {
      id: 'legacy-1', name: 'DR221', registration: 'F-BPCT',
      characteristics: { regimes: [{ label: '75%', speed: 108, fuelBurn: 22 }], fuelCapacity: 190 },
      massBalance: {
        emptyWeight: 615, emptyArm: 345,
        stations: [
          { name: 'Avant', arm: 100, kind: 'fuel' },
          { name: 'Arrière', arm: 1120, kind: 'fuel' },
        ],
        envelopePoints: [],
      },
      performance: {
        toTable: { weights: [840], pressureAltitudes: [0], oats: [15], values: [[[440]]] },
        ldgTable: { weights: [840], pressureAltitudes: [0], oats: [15], values: [[[510]]] },
      },
    }
    saveAircraft(legacy as unknown as Aircraft)

    const migrated = getAircraft('legacy-1')!

    expect(migrated.massBalance.stations[0].capacityL).toBe(95)
    expect(migrated.massBalance.stations[1].capacityL).toBe(95)
    expect((migrated.characteristics as { fuelCapacity?: number }).fuelCapacity).toBeUndefined()
  })

  it('leaves an aircraft that already has capacityL unchanged', () => {
    const modern = makeAircraft({
      id: 'modern-1',
      massBalance: {
        emptyWeight: 615, emptyArm: 345,
        stations: [{ name: 'Carburant', arm: 350, kind: 'fuel', capacityL: 116 }],
        envelopePoints: [],
      },
    })
    saveAircraft(modern)

    const result = getAircraft('modern-1')!

    expect(result.massBalance.stations[0].capacityL).toBe(116)
  })
})

const makeDossier = (overrides: Partial<FlightDossier> = {}): FlightDossier => ({
  id: 'dossier-1',
  name: 'Tour Bretagne',
  date: '2026-07-12',
  departureTime: '09:00',
  aircraft: {
    id: 'ac-1', name: 'DR400', registration: 'F-GABC', snapshotAt: '2026-07-01T00:00:00.000Z',
    characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
    massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
    performance: {
      toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
    },
  },
  branches: [],
  fuelInputs: {},
  loading: {},
  perfRegulatory: 1,
  perfInputs: {},
  perfExtraAerodromes: [],
  notes: '',
  createdAt: '2026-07-01T00:00:00.000Z',
  updatedAt: '2026-07-01T00:00:00.000Z',
  ...overrides,
})

describe('dossier storage (localStorage)', () => {
  afterEach(() => localStorage.clear())

  it('saveDossier then getDossier round-trips the dossier', () => {
    const d = makeDossier()
    saveDossier(d)
    expect(getDossier('dossier-1')).toEqual(d)
  })

  it('getDossier returns null for an unknown id', () => {
    expect(getDossier('missing')).toBeNull()
  })

  it('listDossiers returns all saved dossiers sorted by updatedAt descending', () => {
    saveDossier(makeDossier({ id: 'd-old', updatedAt: '2026-07-01T00:00:00.000Z' }))
    saveDossier(makeDossier({ id: 'd-new', updatedAt: '2026-07-15T00:00:00.000Z' }))
    const list = listDossiers()
    expect(list.map(d => d.id)).toEqual(['d-new', 'd-old'])
  })

  it('saveDossier upserts by id — saving the same id twice does not duplicate the index', () => {
    saveDossier(makeDossier({ id: 'd-1' }))
    saveDossier(makeDossier({ id: 'd-1', name: 'Renamed' }))
    const list = listDossiers()
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('Renamed')
  })

  it('deleteDossier removes the dossier and its index entry', () => {
    saveDossier(makeDossier({ id: 'd-1' }))
    deleteDossier('d-1')
    expect(getDossier('d-1')).toBeNull()
    expect(listDossiers()).toHaveLength(0)
  })

  it('getDossier applies migrateDossier on load (legacy dossier without branches)', () => {
    const legacy = {
      id: 'legacy-1', name: 'Legacy', date: '2026-01-01', departureTime: '09:00',
      aircraft: makeDossier().aircraft,
      route: { waypoints: [{ icao: 'LFPG' }, { icao: 'LFOB' }] },
      fuelInputs: {},
      loading: {}, perfRegulatory: 1, perfInputs: {},
      notes: '', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    }
    localStorage.setItem('dossier-de-vol:dossier:legacy-1', JSON.stringify(legacy))
    localStorage.setItem('dossier-de-vol:dossiers:index', JSON.stringify(['legacy-1']))

    const migrated = getDossier('legacy-1')!
    expect(migrated.branches).toHaveLength(1)
    expect((migrated as FlightDossier & { route?: unknown }).route).toBeUndefined()
  })

  it('round-trips a dossier whose id is "index" without colliding with the index key', () => {
    const d = makeDossier({ id: 'index' })
    saveDossier(d)
    expect(getDossier('index')).toEqual(d)
    const list = listDossiers()
    expect(list.map(x => x.id)).toEqual(['index'])
  })

  it('duplicateDossier returns a copy with a new id and " (copie)" suffix', () => {
    const d = makeDossier({ id: 'original-id', name: 'Tour Bretagne' })
    const copy = duplicateDossier(d)
    expect(copy.id).not.toBe('original-id')
    expect(copy.name).toBe('Tour Bretagne (copie)')
  })

  it('duplicateDossier does NOT save to localStorage', () => {
    const d = makeDossier()
    duplicateDossier(d)
    expect(listDossiers()).toHaveLength(0)
  })

  it('duplicateDossier preserves branches, fuelInputs and aircraft', () => {
    const d = makeDossier()
    const copy = duplicateDossier(d)
    expect(copy.branches).toEqual(d.branches)
    expect(copy.fuelInputs).toEqual(d.fuelInputs)
    expect(copy.aircraft).toEqual(d.aircraft)
  })
})
