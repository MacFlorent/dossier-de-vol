import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { createQueryClient } from '@/app/queryClient'
import { subscribeToErrors } from '@/app/errors/errorReporter'
import { logger } from '@/lib/utils/logger'

describe('createQueryClient', () => {
  afterEach(() => vi.restoreAllMocks())

  function setup() {
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    const client = createQueryClient()
    client.setQueryDefaults(['t'], { retry: false })
    const listener = vi.fn()
    const unsubscribe = subscribeToErrors(listener)
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    return { client, listener, unsubscribe, wrapper }
  }

  it('a les options par défaut attendues', () => {
    const { client, unsubscribe } = setup()
    unsubscribe()
    expect(client.getDefaultOptions().queries).toMatchObject({ staleTime: 300000, retry: 1 })
  })

  it('signale les erreurs de query', async () => {
    const { listener, unsubscribe, wrapper } = setup()
    renderHook(() => useQuery({ queryKey: ['t'], queryFn: () => Promise.reject(new Error('lecture')) }), { wrapper })
    await waitFor(() => expect(listener).toHaveBeenCalled())
    unsubscribe()
    expect(listener.mock.calls[0][0].source).toBe('query')
    expect(listener.mock.calls[0][0].error.message).toBe('lecture')
  })

  it('signale les erreurs de mutation', async () => {
    const { listener, unsubscribe, wrapper } = setup()
    const { result } = renderHook(
      () => useMutation({ mutationFn: () => Promise.reject(new Error('écriture')) }),
      { wrapper },
    )
    result.current.mutate()
    await waitFor(() => expect(listener).toHaveBeenCalled())
    unsubscribe()
    expect(listener.mock.calls[0][0].source).toBe('mutation')
  })
})
