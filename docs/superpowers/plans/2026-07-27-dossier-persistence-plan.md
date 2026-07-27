# Persistance des dossiers de vol — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist `FlightDossier` objects to localStorage automatically, so opening or editing a dossier survives a tab close/refresh, on the same implicit-save model already used for `Aircraft`.

**Architecture:** Add four new functions to the existing `src/lib/storage.ts` (`listDossiers`, `getDossier`, `saveDossier`, `deleteDossier`), mirroring the file's existing `listAircraft`/`getAircraft`/`saveAircraft`/`deleteAircraft` pattern exactly (same key-prefix + id-index scheme). Wire a single `useEffect` in `src/App.tsx`, keyed on `state.dossier`, that calls `saveDossier` on every change — this is the one choke point that makes every dossier-producing action (today's `OPEN_DOSSIER` and `UPDATE_DOSSIER`, and any future one) autosave without per-call-site wiring.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library (existing stack, no new dependencies).

## Global Constraints

- No debounce on writes — synchronous `localStorage.setItem`, consistent with `saveAircraft`.
- No new error handling / try-catch for corrupt or missing localStorage entries — match the existing best-effort pattern in `storage.ts` (`getAircraft`).
- Storage and import are keyed on `dossier.id`, never on `dossier.name`.
- Spec reference: `docs/superpowers/specs/2026-07-27-dossier-persistence-design.md`.

---

### Task 1: Dossier storage functions (`listDossiers`, `getDossier`, `saveDossier`, `deleteDossier`)

**Files:**
- Modify: `src/lib/storage.ts` — insert a new section right before the existing `// ── Dossier (JSON file) ──────────────────────────────────────────────────────` comment (i.e. right after `duplicateAircraft`, before `migrateDossier`).
- Test: `src/__tests__/lib/storage.test.ts` — append a new `describe('dossier storage (localStorage)', ...)` block at the end of the file.

**Interfaces:**
- Consumes: `FlightDossier` type (`src/types/index.ts`), the existing `migrateDossier(d: unknown): FlightDossier` function already defined later in the same file (function declarations are hoisted, so call order in the file doesn't matter).
- Produces: `listDossiers(): FlightDossier[]`, `getDossier(id: string): FlightDossier | null`, `saveDossier(dossier: FlightDossier): void`, `deleteDossier(id: string): void` — these four names/signatures are relied on by Task 2 of this plan and by the Home-screen-redesign and aircraft-référentiel plans that follow.

- [ ] **Step 1: Write the failing tests**

Change the two import lines at the top of `src/__tests__/lib/storage.test.ts` from:

```ts
import { importFleet, duplicateAircraft, saveAircraft, listAircraft, getAircraft } from '../../lib/storage'
import type { Aircraft } from '../../types'
```

to:

```ts
import { importFleet, duplicateAircraft, saveAircraft, listAircraft, getAircraft, saveDossier, getDossier, listDossiers, deleteDossier } from '../../lib/storage'
import type { Aircraft, FlightDossier } from '../../types'
```

Then append at the end of the file:

```ts
const makeDossier = (overrides: Partial<FlightDossier> = {}): FlightDossier => ({
  id: 'dossier-1',
  name: 'Tour Bretagne',
  date: '2026-07-12',
  departureTime: '09:00',
  aircraft: {
    id: 'ac-1', name: 'DR400', registration: 'F-GABC', snapshotAt: '2026-07-01T00:00:00.000Z',
    characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
    massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
    performance: {
      toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
    },
  },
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

describe('dossier storage (localStorage)', () => {
  afterEach(() => localStorage.clear())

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
    localStorage.setItem('dossier-de-vol:dossier:index', JSON.stringify(['legacy-1']))

    const migrated = getDossier('legacy-1')!
    expect(migrated.branches).toHaveLength(1)
    expect((migrated as FlightDossier & { route?: unknown }).route).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/lib/storage.test.ts`
Expected: FAIL — `saveDossier`, `getDossier`, `listDossiers`, `deleteDossier` are not exported from `../../lib/storage`.

- [ ] **Step 3: Implement the storage functions**

In `src/lib/storage.ts`, insert this new section immediately before the line `// ── Dossier (JSON file) ──────────────────────────────────────────────────────`:

```ts
// ── Dossier (localStorage) ────────────────────────────────────────────────────

const DOSSIER_KEY_PREFIX = 'dossier-de-vol:dossier:'
const DOSSIER_INDEX_KEY = 'dossier-de-vol:dossier:index'

export function listDossiers(): FlightDossier[] {
  const raw = localStorage.getItem(DOSSIER_INDEX_KEY)
  if (!raw) return []
  const ids: string[] = JSON.parse(raw)
  return ids
    .flatMap(id => {
      const d = getDossier(id)
      return d ? [d] : []
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function getDossier(id: string): FlightDossier | null {
  const raw = localStorage.getItem(DOSSIER_KEY_PREFIX + id)
  if (!raw) return null
  return migrateDossier(JSON.parse(raw))
}

export function saveDossier(dossier: FlightDossier): void {
  localStorage.setItem(DOSSIER_KEY_PREFIX + dossier.id, JSON.stringify(dossier))
  const raw = localStorage.getItem(DOSSIER_INDEX_KEY)
  const ids: string[] = raw ? JSON.parse(raw) : []
  if (!ids.includes(dossier.id)) {
    ids.push(dossier.id)
    localStorage.setItem(DOSSIER_INDEX_KEY, JSON.stringify(ids))
  }
}

export function deleteDossier(id: string): void {
  localStorage.removeItem(DOSSIER_KEY_PREFIX + id)
  const raw = localStorage.getItem(DOSSIER_INDEX_KEY)
  if (!raw) return
  const ids: string[] = JSON.parse(raw)
  localStorage.setItem(DOSSIER_INDEX_KEY, JSON.stringify(ids.filter(i => i !== id)))
}
```

Also add `FlightDossier` to the file's top import: change
`import type { Aircraft, AircraftMassBalance, FlightDossier, WeightStation } from '../types'`
— this import already includes `FlightDossier`, so no change needed here (verify before editing; only edit if it's missing).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/lib/storage.test.ts`
Expected: PASS (all tests in the file, old and new).

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage.ts src/__tests__/lib/storage.test.ts
git commit -m "feat: persist dossiers to localStorage (list/get/save/delete)"
```

---

### Task 2: Autosave wiring in `App.tsx`

**Files:**
- Modify: `src/App.tsx`
- Test: `src/__tests__/App.test.tsx` (new file)

**Interfaces:**
- Consumes: `saveDossier(dossier: FlightDossier): void`, `listDossiers(): FlightDossier[]`, `getDossier(id: string): FlightDossier | null` from Task 1.
- Produces: no new exports — this is a behavioral wire-up inside the `App` component. Later plans (home screen redesign) will read dossiers back out via `listDossiers`/`getDossier`/`deleteDossier`.

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/App.test.tsx`:

```tsx
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { saveAircraft, getDossier, listDossiers } from '../lib/storage'
import type { Aircraft } from '../types'

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 'ac-1', name: 'DR400', registration: 'F-GABC',
    characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
    massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
    performance: {
      toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
    },
    ...overrides,
  }
}

afterEach(() => localStorage.clear())

describe('App — dossier autosave', () => {
  it('persists a dossier to localStorage as soon as it is created', async () => {
    saveAircraft(makeAircraft())
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau dossier' }))
    const stored = listDossiers()
    expect(stored).toHaveLength(1)
    expect(stored[0].aircraft.registration).toBe('F-GABC')
  })

  it('persists updates when the dossier is edited', async () => {
    saveAircraft(makeAircraft())
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau dossier' }))
    const [created] = listDossiers()

    await userEvent.click(screen.getByText(created.name))
    const input = screen.getByDisplayValue(created.name)
    await userEvent.clear(input)
    await userEvent.type(input, 'Nouveau nom{Enter}')

    const updated = getDossier(created.id)
    expect(updated?.name).toBe('Nouveau nom')
  })
})
```

> Note: at this point in the project, `HomeScreen` still has its original per-aircraft `Nouveau dossier` button (the home-screen redesign plan hasn't landed yet) — the test relies on that button existing.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/App.test.tsx`
Expected: FAIL — `listDossiers()` returns an empty array (nothing persists `state.dossier` yet).

- [ ] **Step 3: Add the autosave effect**

In `src/App.tsx`, change the React import from:

```ts
import { useReducer } from 'react'
```

to:

```ts
import { useReducer, useEffect } from 'react'
```

Change the storage import from:

```ts
import { duplicateAircraft, getAircraft } from './lib/storage'
```

to:

```ts
import { duplicateAircraft, getAircraft, saveDossier } from './lib/storage'
```

Immediately after `const [state, dispatch] = useReducer(reducer, initialState)` inside `export function App()`, add:

```tsx
  useEffect(() => {
    if (state.dossier) saveDossier(state.dossier)
  }, [state.dossier])
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/App.test.tsx`
Expected: PASS.

- [ ] **Step 5: Run the full test suite**

Run: `npx vitest run`
Expected: PASS — no regressions in `storage.test.ts`, `HomeScreen.test.tsx`, or any other existing test.

- [ ] **Step 6: Commit**

```bash
git add src/App.tsx src/__tests__/App.test.tsx
git commit -m "feat: autosave the open dossier to localStorage on every change"
```

---

## Notes for the next phase

The home-screen-redesign plan (next phase) will build its "Dossiers" list on top of `listDossiers()`/`deleteDossier()`, and will add a `duplicateDossier()` function of its own to `storage.ts`. It will also update `src/__tests__/App.test.tsx` written here, because it changes how a dossier is created from the home screen (a `NewDossierModal` replaces the per-aircraft `Nouveau dossier` button used by the test above).
