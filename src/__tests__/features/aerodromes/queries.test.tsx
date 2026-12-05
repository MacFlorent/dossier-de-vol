import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import {
  useAerodromeList,
  useAerodromeMap,
  useDeleteAerodrome,
  useSaveAerodrome,
} from '@/features/aerodromes/queries'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'

beforeEach(resetDatabase)

function wrapper() {
  const client = createTestQueryClient()
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe('aerodrome queries', () => {
  it('lists aerodromes and refreshes after a save', async () => {
    const { result } = renderHook(() => ({ list: useAerodromeList(), save: useSaveAerodrome() }), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    await result.current.save.mutateAsync(makeAerodrome())
    await waitFor(() => expect(result.current.list.data?.map((a) => a.icao)).toEqual(['LFPN']))
  })

  it('exposes a Map by icao, undefined while loading', async () => {
    const aerodrome = makeAerodrome()
    const { result } = renderHook(() => ({ map: useAerodromeMap(), save: useSaveAerodrome() }), { wrapper: wrapper() })
    expect(result.current.map.data).toBeUndefined()
    await result.current.save.mutateAsync(aerodrome)
    await waitFor(() => expect(result.current.map.data?.get('LFPN')).toEqual(aerodrome))
    expect(result.current.map.data).toBeInstanceOf(Map)
  })

  it('keeps the same Map instance across re-renders', async () => {
    const { result, rerender } = renderHook(() => useAerodromeMap(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.data).toBeInstanceOf(Map))
    const first = result.current.data
    rerender()
    expect(result.current.data).toBe(first)
  })

  it('removes a deleted aerodrome from the list', async () => {
    const { result } = renderHook(
      () => ({ list: useAerodromeList(), save: useSaveAerodrome(), del: useDeleteAerodrome() }),
      { wrapper: wrapper() },
    )
    await result.current.save.mutateAsync(makeAerodrome())
    await waitFor(() => expect(result.current.list.data).toHaveLength(1))
    await result.current.del.mutateAsync('LFPN')
    await waitFor(() => expect(result.current.list.data).toEqual([]))
  })
})
