import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aerodromeRepository } from '@/lib/database'
import type { Aerodrome } from '@/types/aerodrome'
import { mergeAerodromes } from '@/features/aerodromes/aerodromeFile'

export const aerodromeKeys = {
  all: ['aerodromes'] as const,
}

export function useAerodromeList() {
  return useQuery({ queryKey: aerodromeKeys.all, queryFn: () => aerodromeRepository.list() })
}

/**
 * Same query as the list (one cache entry), derived into a Map by ICAO code: the dossier tabs
 * look up several aerodromes on every render and the whole base fits in memory.
 * `data` stays `undefined` while loading.
 */
export function useAerodromeMap() {
  return useQuery({
    queryKey: aerodromeKeys.all,
    queryFn: () => aerodromeRepository.list(),
    select: (list) => new Map(list.map((a) => [a.icao, a] as const)),
  })
}

export function useSaveAerodrome() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (aerodrome: Aerodrome) => aerodromeRepository.save(aerodrome),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aerodromeKeys.all }),
  })
}

export function useDeleteAerodrome() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (icao: string) => aerodromeRepository.delete(icao),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aerodromeKeys.all }),
  })
}

/** Merges imported aerodromes into the stored base (all-or-nothing). */
export function useImportAerodromes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (incoming: Aerodrome[]) => {
      const { toSave, added, updated } = mergeAerodromes(await aerodromeRepository.list(), incoming)
      await aerodromeRepository.saveMany(toSave)
      return { added, updated }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aerodromeKeys.all }),
  })
}
