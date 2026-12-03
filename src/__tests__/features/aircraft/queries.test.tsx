import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { useAircraft, useAircraftList, useDeleteAircraft, useSaveAircraft } from '@/features/aircraft/queries'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

beforeEach(resetDatabase)

function wrapper() {
  const client = createTestQueryClient()
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe('aircraft queries', () => {
  it('lists aircraft and refreshes after a save', async () => {
    const { result } = renderHook(() => ({ list: useAircraftList(), save: useSaveAircraft() }), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    await result.current.save.mutateAsync(makeAircraft({ registration: 'F-BPCT' }))
    await waitFor(() => expect(result.current.list.data?.map((a) => a.registration)).toEqual(['F-BPCT']))
  })

  it('gets an aircraft by id', async () => {
    const aircraft = makeAircraft()
    const { result } = renderHook(() => ({ save: useSaveAircraft(), one: useAircraft(aircraft.id) }), { wrapper: wrapper() })
    await result.current.save.mutateAsync(aircraft)
    await waitFor(() => expect(result.current.one.data).toEqual(aircraft))
  })

  it('resolves to null for an unknown id', async () => {
    const { result } = renderHook(() => useAircraft('inconnu'), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.data).toBeNull())
  })

  it('removes a deleted aircraft from the list', async () => {
    const aircraft = makeAircraft()
    const { result } = renderHook(
      () => ({ list: useAircraftList(), save: useSaveAircraft(), del: useDeleteAircraft() }),
      { wrapper: wrapper() },
    )
    await result.current.save.mutateAsync(aircraft)
    await waitFor(() => expect(result.current.list.data).toHaveLength(1))
    await result.current.del.mutateAsync(aircraft.id)
    await waitFor(() => expect(result.current.list.data).toEqual([]))
  })
})
