import { describe, expect, it } from 'vitest'
import { DossierFileError, dossierFileName, parseDossierFile, serializeDossier } from '@/features/dossier/dossierFile'
import { createFuelInputs } from '@/lib/fuel'
import { makeDossier } from '@/__tests__/fixtures/dossier'

describe('dossierFile', () => {
  it('round-trips a dossier', () => {
    const d = makeDossier()
    expect(parseDossierFile(serializeDossier(d))).toEqual(d)
  })

  it('serializes as { version: 2, dossier }, indented by 2', () => {
    const d = makeDossier()
    const text = serializeDossier(d)
    expect(JSON.parse(text)).toEqual({ version: 2, dossier: d })
    expect(text).toContain('\n  "version": 2')
  })

  it('rejects malformed JSON', () => {
    const text = serializeDossier(makeDossier()).slice(0, 40)
    expect(() => parseDossierFile(text)).toThrow(DossierFileError)
    expect(() => parseDossierFile(text)).toThrow('Fichier invalide — JSON malformé')
  })

  it('rejects a bare dossier without version', () => {
    expect(() => parseDossierFile(JSON.stringify(makeDossier()))).toThrow(
      "Fichier de dossier d'un format non pris en charge (version attendue : 2)",
    )
  })

  it('rejects version 2 with a branch lacking segments', () => {
    const d = makeDossier()
    const broken: Record<string, unknown> = { ...d.branches[0] }
    delete broken.segments
    const text = JSON.stringify({ version: 2, dossier: { ...d, branches: [broken] } })
    expect(() => parseDossierFile(text)).toThrow(DossierFileError)
    expect(() => parseDossierFile(text)).toThrow('Fichier de dossier invalide')
  })

  it('rejects a dossier whose branch is in the old shape', () => {
    const d = makeDossier()
    const oldBranch = {
      ...d.branches[0],
      segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 0, headingMag: 0, wind: null }],
    }
    const text = JSON.stringify({ version: 2, dossier: { ...d, branches: [oldBranch] } })
    expect(() => parseDossierFile(text)).toThrow('Fichier de dossier invalide')
  })

  it('rejects a dossier whose perf inputs are in the old shape', () => {
    const d = makeDossier()
    const perfInputs = { LFPN: { surface: 'hard', windKt: 0, wind: null } }
    const text = JSON.stringify({ version: 2, dossier: { ...d, perfInputs } })
    expect(() => parseDossierFile(text)).toThrow('Fichier de dossier invalide')
  })

  it('rejects a dossier whose loading is in the old shape', () => {
    const text = JSON.stringify({ version: 2, dossier: { ...makeDossier(), loading: { Pilote: 80 } } })
    expect(() => parseDossierFile(text)).toThrow('Fichier de dossier invalide')
  })

  it('rejects a dossier whose fuel inputs are in the old shape', () => {
    const d = makeDossier()
    const rest: Record<string, unknown> = { ...createFuelInputs() }
    delete rest.pilotFactorPct
    const text = JSON.stringify({ version: 2, dossier: { ...d, fuelInputs: { [d.branches[0].id]: { ...rest, pilotFactor: 0 } } } })
    expect(() => parseDossierFile(text)).toThrow('Fichier de dossier invalide')
  })

  it('builds the file name from the name and date', () => {
    const d = makeDossier({ name: 'F-BPCT · DR400', date: '2026-12-05' })
    expect(dossierFileName(d)).toBe('dossier-de-vol-F-BPCT___DR400-2026-12-05.json')
  })
})
