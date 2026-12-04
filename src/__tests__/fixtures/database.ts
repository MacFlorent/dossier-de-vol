import { ddvDatabase } from '@/lib/database'

/** Empties every store of the shared database singleton (test isolation). */
export async function resetDatabase(): Promise<void> {
  const db = await ddvDatabase.db
  const names = [...db.objectStoreNames]
  if (names.length === 0) return
  const tx = db.transaction(names, 'readwrite')
  await Promise.all([...names.map((name) => tx.objectStore(name).clear()), tx.done])
}
