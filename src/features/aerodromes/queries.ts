import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aerodromeRepository } from '@/lib/database'
import type { Aerodrome } from '@/types/aerodrome'
import { normalizeIcao } from '@/lib/aerodrome'
import { mergeAerodromes } from '@/features/aerodromes/aerodromeFile'

export const aerodromeKeys = {
  all: ['aerodromes'] as const,
}

// Module-level: TanStack Query memoizes `select` by function identity, so an inline arrow would
// rebuild the Map on every render.
const toAerodromeMap = (list: Aerodrome[]) => new Map(list.map((a) => [a.icao, a] as const))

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
    select: toAerodromeMap,
  })
}

/**
 * Looks an aerodrome up in the map of useAerodromeMap by its normalized ICAO code (the key of the
 * store), so an identifier typed as "lf xx" finds LFXX. `undefined` while the map is loading.
 */
export function findAerodrome(map: Map<string, Aerodrome> | undefined, icao: string): Aerodrome | undefined {
  return map?.get(normalizeIcao(icao))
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
