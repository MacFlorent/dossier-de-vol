import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { dossierKeys, useDeleteDossier, useDossier, useDossierList, useImportDossier, useSaveDossier } from '@/features/dossier/queries'
import { dossierRepository } from '@/lib/database'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeDossier } from '@/__tests__/fixtures/dossier'

beforeEach(async () => {
  vi.restoreAllMocks()
  await resetDatabase()
})

function wrapper(client = createTestQueryClient()) {
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe('dossier queries', () => {
  it('useDossier gives null for an unknown id', async () => {
    const { result } = renderHook(() => useDossier('inconnu'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.data).toBeNull())
  })

  it('after a save, the list holds the dossier and the detail is not read again', async () => {
    const get = vi.spyOn(dossierRepository, 'get')
    const dossier = makeDossier({ id: 'd1' })
    const { result } = renderHook(
      () => ({ list: useDossierList(), detail: useDossier('d1'), save: useSaveDossier() }),
      { wrapper: wrapper() },
    )
    await waitFor(() => expect(result.current.detail.data).toBeNull())
    expect(get).toHaveBeenCalledTimes(1)
    await result.current.save.mutateAsync(dossier)
    await waitFor(() => expect(result.current.list.data?.map((d) => d.id)).toEqual(['d1']))
    expect(result.current.detail.data).toEqual(dossier)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('removes a deleted dossier from the list and the detail cache', async () => {
    const client = createTestQueryClient()
    const { result } = renderHook(
      () => ({ list: useDossierList(), save: useSaveDossier(), del: useDeleteDossier() }),
      { wrapper: wrapper(client) },
    )
    await result.current.save.mutateAsync(makeDossier({ id: 'd1' }))
    await waitFor(() => expect(result.current.list.data).toHaveLength(1))
    expect(client.getQueryData(dossierKeys.detail('d1'))).toBeDefined()
    await result.current.del.mutateAsync('d1')
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    expect(client.getQueryData(dossierKeys.detail('d1'))).toBeUndefined()
  })

  it('writes the detail cache as soon as a save starts, before it completes', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const realSave = dossierRepository.save.bind(dossierRepository)
    vi.spyOn(dossierRepository, 'save').mockImplementation(async (d) => { await gate; return realSave(d) })
    const client = createTestQueryClient()
    const dossier = makeDossier({ id: 'd1', name: 'Nouveau' })
    const { result } = renderHook(() => useSaveDossier(), { wrapper: wrapper(client) })
    act(() => { result.current.mutate(dossier) })
    await waitFor(() => expect(client.getQueryData(dossierKeys.detail('d1'))).toEqual(dossier))
    expect(result.current.isSuccess).toBe(false)
    release()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('useImportDossier keeps the id of a new dossier and gives a new id to an existing one', async () => {
    const dossier = makeDossier({ id: 'd1' })
    const { result } = renderHook(() => ({ list: useDossierList(), importDossier: useImportDossier() }), { wrapper: wrapper() })
    expect((await result.current.importDossier.mutateAsync(dossier)).id).toBe('d1')
    const copy = await result.current.importDossier.mutateAsync({ ...dossier, name: 'Autre' })
    expect(copy.id).not.toBe('d1')
    expect(copy.name).toBe('Autre')
    expect(await dossierRepository.get('d1')).toEqual(dossier)
    await waitFor(() => expect(result.current.list.data).toHaveLength(2))
  })
})
