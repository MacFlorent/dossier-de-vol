import { saveDossier, getDossier, listDossiers, deleteDossier, duplicateDossier, loadDossierFromFile } from '../../lib/storage'
import type { FlightDossier } from '@/types/dossier'
import { makeAircraftSnapshot } from '../fixtures/aircraft'

const makeDossier = (overrides: Partial<FlightDossier> = {}): FlightDossier => ({
  id: 'dossier-1',
  name: 'Tour Bretagne',
  date: '2026-07-12',
  departureTime: '09:00',
  aircraft: makeAircraftSnapshot({ id: 'ac-1' }),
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

/** A dossier as stored before the aircraft model change: its snapshot has `characteristics`. */
function oldFormatDossier(id: string) {
  return {
    ...makeDossier({ id }),
    aircraft: {
      id: 'ac-old', name: 'DR400', registration: 'F-GABC', snapshotAt: '2026-07-01T00:00:00.000Z',
      characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
      massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
    },
  }
}

describe('dossier storage (localStorage)', () => {
  afterEach(() => localStorage.clear())

  it('getDossier returns null for a dossier whose aircraft snapshot has the old format', () => {
    localStorage.setItem('dossier-de-vol:dossier:old-1', JSON.stringify(oldFormatDossier('old-1')))
    localStorage.setItem('dossier-de-vol:dossiers:index', JSON.stringify(['old-1']))
    expect(getDossier('old-1')).toBeNull()
  })

  it('listDossiers omits dossiers whose aircraft snapshot has the old format', () => {
    saveDossier(makeDossier({ id: 'd-new' }))
    localStorage.setItem('dossier-de-vol:dossier:old-1', JSON.stringify(oldFormatDossier('old-1')))
    localStorage.setItem('dossier-de-vol:dossiers:index', JSON.stringify(['d-new', 'old-1']))
    expect(listDossiers().map(d => d.id)).toEqual(['d-new'])
  })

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

describe('loadDossierFromFile', () => {
  const file = (content: unknown) =>
    new File([JSON.stringify(content)], 'dossier.json', { type: 'application/json' })

  it('resolves a dossier on the current format', async () => {
    const d = makeDossier()
    await expect(loadDossierFromFile(file(d))).resolves.toEqual(d)
  })

  it('rejects a dossier whose aircraft snapshot has the old format', async () => {
    await expect(loadDossierFromFile(file(oldFormatDossier('old-1')))).rejects.toThrow(
      "Fichier de dossier d'un ancien format — avion non reconnu",
    )
  })
})
