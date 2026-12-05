import { afterEach, describe, expect, it } from 'vitest'
import { DdvDatabase } from '@/lib/database/database'
import { MIGRATIONS } from '@/lib/database/migrations'
import { DossierRepository } from '@/lib/database/dossierRepository'
import { makeDossier } from '@/__tests__/fixtures/dossier'

const opened: DdvDatabase[] = []

async function createRepository() {
  const database = new DdvDatabase({ name: crypto.randomUUID(), migrations: MIGRATIONS })
  opened.push(database)
  return { database, repo: new DossierRepository(database) }
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((d) => d.close()))
})

describe('DossierRepository', () => {
  it('saves then gets the same dossier, without touching updatedAt', async () => {
    const { repo } = await createRepository()
    const dossier = makeDossier({ id: 'd1', updatedAt: '2026-01-01T00:00:00.000Z' })
    expect(await repo.save(dossier)).toEqual(dossier)
    expect(await repo.get('d1')).toEqual(dossier)
  })

  it('returns undefined for an unknown id', async () => {
    const { repo } = await createRepository()
    expect(await repo.get('inconnu')).toBeUndefined()
  })

  it('lists by updatedAt, most recent first', async () => {
    const { repo } = await createRepository()
    await repo.save(makeDossier({ id: 'old', updatedAt: '2026-01-01T00:00:00.000Z' }))
    await repo.save(makeDossier({ id: 'new', updatedAt: '2026-03-01T00:00:00.000Z' }))
    await repo.save(makeDossier({ id: 'mid', updatedAt: '2026-02-01T00:00:00.000Z' }))
    expect((await repo.list()).map((d) => d.id)).toEqual(['new', 'mid', 'old'])
  })

  it('deletes a dossier', async () => {
    const { repo } = await createRepository()
    await repo.save(makeDossier({ id: 'd1' }))
    await repo.delete('d1')
    expect(await repo.get('d1')).toBeUndefined()
    expect(await repo.list()).toEqual([])
  })

  it('ignores a stored object of the old shape', async () => {
    const { database, repo } = await createRepository()
    const { branches: _branches, ...oldShape } = makeDossier({ id: 'old-shape' })
    void _branches
    await (await database.db).put('dossiers', oldShape as never)
    await repo.save(makeDossier({ id: 'ok' }))
    expect((await repo.list()).map((d) => d.id)).toEqual(['ok'])
    expect(await repo.get('old-shape')).toBeUndefined()
  })
})
