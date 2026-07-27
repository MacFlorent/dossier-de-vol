# Refonte de l'écran d'accueil — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recenter the home screen on dossiers — create, resume, or load one from a file — dropping the inline fleet-management section, and move the aérodromes link into the app's persistent top bar.

**Architecture:** Add `duplicateDossier` to `storage.ts`. Add a new `NewDossierModal` component (aircraft list, no confirm step, unlike `ChangeAircraftModal`). Add an optional "Aérodromes" link to `AppChrome`'s sticky top bar. Rewrite `HomeScreen.tsx` entirely: action row (`+ Nouveau dossier`, `↑ Charger un json`) + a searchable "Dossiers" list with per-row open/delete/duplicate/export actions and same-name+date collision disambiguation.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library (existing stack, no new dependencies).

## Global Constraints

- This plan assumes `docs/superpowers/plans/2026-07-27-dossier-persistence-plan.md` has already landed on `master` — `listDossiers`, `getDossier`, `saveDossier`, `deleteDossier`, and the `App.tsx` autosave effect already exist. Don't re-implement them.
- Dossier list has no cap/pagination — full list + client-side name search, same pattern as `AerodromeScreen`.
- Dossier identity/dedup stays id-based (`duplicateDossier` generates a new id, never reuses one).
- **Known transient gap, by design:** this plan removes the fleet-management UI from the home screen entirely (list, edit, duplicate, delete, import/export) without yet giving it a new home — that's the next plan (`2026-07-27-aircraft-referentiel-screen-plan.md`), which also adds the "Avions" link to `AppChrome`. Land that plan promptly afterward; don't ship this phase alone for an extended period, since between the two there is no UI path to create or edit an aircraft.
- Spec reference: `docs/superpowers/specs/2026-07-27-home-screen-redesign-design.md`.

---

### Task 1: `duplicateDossier` in storage

**Files:**
- Modify: `src/lib/storage.ts` — add right after the `deleteDossier` function from the persistence plan.
- Test: `src/__tests__/lib/storage.test.ts` — append to the `describe('dossier storage (localStorage)', ...)` block.

**Interfaces:**
- Consumes: `FlightDossier` type.
- Produces: `duplicateDossier(dossier: FlightDossier): FlightDossier` — new id, `name` suffixed with " (copie)", fresh `createdAt`/`updatedAt`. Relied on by Task 4 (HomeScreen).

- [ ] **Step 1: Write the failing tests**

Append inside the existing `describe('dossier storage (localStorage)', ...)` block in `src/__tests__/lib/storage.test.ts`:

```ts
  it('duplicateDossier returns a copy with a new id and " (copie)" suffix', () => {
    const d = makeDossier({ id: 'original-id', name: 'Tour Bretagne' })
    const copy = duplicateDossier(d)
    expect(copy.id).not.toBe('original-id')
    expect(copy.name).toBe('Tour Bretagne (copie)')
  })

  it('duplicateDossier does NOT save to localStorage', () => {
    const d = makeDossier()
    duplicateDossier(d)
    expect(listDossiers()).toHaveLength(0)
  })

  it('duplicateDossier preserves branches, fuelInputs and aircraft', () => {
    const d = makeDossier()
    const copy = duplicateDossier(d)
    expect(copy.branches).toEqual(d.branches)
    expect(copy.fuelInputs).toEqual(d.fuelInputs)
    expect(copy.aircraft).toEqual(d.aircraft)
  })
```

Update the storage import at the top of the file to include `duplicateDossier`:
`import { importFleet, duplicateAircraft, saveAircraft, listAircraft, getAircraft, saveDossier, getDossier, listDossiers, deleteDossier, duplicateDossier } from '../../lib/storage'`

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/lib/storage.test.ts`
Expected: FAIL — `duplicateDossier` is not exported.

- [ ] **Step 3: Implement `duplicateDossier`**

In `src/lib/storage.ts`, add immediately after `deleteDossier`:

```ts
export function duplicateDossier(dossier: FlightDossier): FlightDossier {
  const now = new Date().toISOString()
  return { ...dossier, id: crypto.randomUUID(), name: `${dossier.name} (copie)`, createdAt: now, updatedAt: now }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/lib/storage.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage.ts src/__tests__/lib/storage.test.ts
git commit -m "feat: add duplicateDossier to storage"
```

---

### Task 2: "Aérodromes" link in `AppChrome`'s top bar

**Files:**
- Modify: `src/components/AppChrome.tsx`
- Test: `src/__tests__/components/AppChrome.test.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: new optional prop `onOpenAerodromeDb?: () => void` on `AppChromeProps` — App.tsx (Task 4) will always pass it, but it stays optional so the many existing `AppChrome` tests that don't pass it keep compiling and passing unchanged.

- [ ] **Step 1: Write the failing tests**

Append to `src/__tests__/components/AppChrome.test.tsx`:

```tsx
describe('AppChrome — référentiels', () => {
  it('renders an Aérodromes link that calls onOpenAerodromeDb when clicked', () => {
    const onOpenAerodromeDb = vi.fn()
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onOpenAerodromeDb={onOpenAerodromeDb} />)
    fireEvent.click(screen.getByRole('button', { name: 'Aérodromes' }))
    expect(onOpenAerodromeDb).toHaveBeenCalled()
  })

  it('does not render the Aérodromes link when onOpenAerodromeDb is not provided', () => {
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Aérodromes' })).not.toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/components/AppChrome.test.tsx`
Expected: FAIL — no "Aérodromes" button exists yet.

- [ ] **Step 3: Add the prop and the link**

In `src/components/AppChrome.tsx`, change the props interface:

```ts
interface AppChromeProps {
  screen: Screen
  dossier: FlightDossier | null
  dossierTab: DossierTab
  onGoHome: () => void
  onSetTab: (tab: DossierTab) => void
  onDownload?: () => void
  onUpdateName?: (name: string) => void
  onUpdateDate?: (date: string) => void
  onChangeAircraft?: (newAircraftId: string) => void
  onOpenAerodromeDb?: () => void
}
```

Update the function signature to destructure it:

```ts
export function AppChrome({ screen, dossier, dossierTab, onGoHome, onSetTab, onDownload, onUpdateName, onUpdateDate, onChangeAircraft, onOpenAerodromeDb }: AppChromeProps) {
```

Replace the thin top bar's trailing block — this:

```tsx
        {screen !== 'home' && (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={onGoHome}>
            ← Accueil
          </Button>
        )}
```

with:

```tsx
        <div className="ml-auto flex items-center gap-2">
          {onOpenAerodromeDb && (
            <Button variant="ghost" size="sm" onClick={onOpenAerodromeDb}>
              Aérodromes
            </Button>
          )}
          {screen !== 'home' && (
            <Button variant="ghost" size="sm" onClick={onGoHome}>
              ← Accueil
            </Button>
          )}
        </div>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/components/AppChrome.test.tsx`
Expected: PASS — including all pre-existing tests in the file (they don't pass `onOpenAerodromeDb`, so the link simply doesn't render for them, and nothing else changed).

- [ ] **Step 5: Commit**

```bash
git add src/components/AppChrome.tsx src/__tests__/components/AppChrome.test.tsx
git commit -m "feat: add Aérodromes link to AppChrome's persistent top bar"
```

---

### Task 3: `NewDossierModal`

**Files:**
- Create: `src/features/dossier/NewDossierModal.tsx`
- Test: `src/__tests__/dossier/NewDossierModal.test.tsx`

**Interfaces:**
- Consumes: `listAircraft()` (`src/lib/storage.ts`), `totalFuelCapacity(massBalance)` (`src/lib/aviation/wbCalc.ts`), `formatDuration(min)` (`src/lib/format.ts`), `Modal` (`src/components/ui/Modal.tsx`).
- Produces: `NewDossierModal({ onSelect: (aircraftId: string) => void, onClose: () => void })` — a React component. Relied on by Task 4 (HomeScreen).

- [ ] **Step 1: Write the failing tests**

Create `src/__tests__/dossier/NewDossierModal.test.tsx`:

```tsx
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NewDossierModal } from '../../features/dossier/NewDossierModal'
import { saveAircraft } from '../../lib/storage'
import type { Aircraft } from '../../types'

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 'ac-1', name: 'DR400', registration: 'F-GABC',
    characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
    massBalance: {
      emptyWeight: 600, emptyArm: 800,
      stations: [{ name: 'Carburant', arm: 800, kind: 'fuel', capacityL: 120 }],
      envelopePoints: [],
    },
    performance: {
      toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
    },
    ...overrides,
  }
}

afterEach(() => localStorage.clear())

describe('NewDossierModal', () => {
  it('lists all fleet aircraft with speed and autonomie', () => {
    saveAircraft(makeAircraft())
    render(<NewDossierModal onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByText('DR400')).toBeInTheDocument()
    // 120L / 30L/h = 4h -> formatDuration(240) = "4h00"
    expect(screen.getByText(/120 kt · 4h00 autonomie/)).toBeInTheDocument()
  })

  it('calls onSelect immediately when an aircraft is clicked — no confirm step', async () => {
    saveAircraft(makeAircraft())
    const onSelect = vi.fn()
    render(<NewDossierModal onSelect={onSelect} onClose={vi.fn()} />)
    await userEvent.click(screen.getByText('DR400'))
    expect(onSelect).toHaveBeenCalledWith('ac-1')
  })

  it('shows an empty-fleet message when there is no aircraft', () => {
    render(<NewDossierModal onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByText(/Aucun avion dans la flotte/)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/dossier/NewDossierModal.test.tsx`
Expected: FAIL — module `../../features/dossier/NewDossierModal` doesn't exist.

- [ ] **Step 3: Implement `NewDossierModal`**

Create `src/features/dossier/NewDossierModal.tsx`:

```tsx
import { useMemo } from 'react'
import { listAircraft } from '../../lib/storage'
import { totalFuelCapacity } from '../../lib/aviation/wbCalc'
import { formatDuration } from '../../lib/format'
import { Modal } from '../../components/ui/Modal'

interface Props {
  onSelect: (aircraftId: string) => void
  onClose: () => void
}

export function NewDossierModal({ onSelect, onClose }: Props) {
  const fleet = useMemo(() => listAircraft(), [])

  return (
    <Modal open={true} onClose={onClose} title="Nouveau dossier — choisir un avion">
      {fleet.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">
          Aucun avion dans la flotte. Configurez-en un depuis l'écran « Avions » avant de créer un dossier.
        </p>
      ) : (
        <div className="space-y-1">
          {fleet.map(a => {
            const regime = a.characteristics.regimes[0]
            const autonomyMin = (totalFuelCapacity(a.massBalance) / regime.fuelBurn) * 60
            return (
              <button
                key={a.id}
                onClick={() => onSelect(a.id)}
                className="w-full text-left px-3 py-2 rounded hover:bg-[var(--bg-inset)] transition-colors"
              >
                <div className="text-sm font-medium text-[var(--text-1)]">{a.name}</div>
                <div className="text-xs text-[var(--text-muted)]">{a.registration}</div>
                <div className="text-xs text-[var(--text-dim)] font-mono mt-0.5">
                  {regime.speed} kt · {formatDuration(autonomyMin)} autonomie
                </div>
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/dossier/NewDossierModal.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/dossier/NewDossierModal.tsx src/__tests__/dossier/NewDossierModal.test.tsx
git commit -m "feat: add NewDossierModal for creating a dossier from the fleet"
```

---

### Task 4: Rewrite `HomeScreen` around dossiers

**Files:**
- Modify: `src/screens/HomeScreen.tsx` (full rewrite)
- Modify: `src/App.tsx` (trim `HomeScreen` props, re-wire `AppChrome`'s `onOpenAerodromeDb`, update `App.test.tsx`)
- Modify: `src/__tests__/screens/HomeScreen.test.tsx` (full rewrite)
- Modify: `src/__tests__/App.test.tsx` (update the two tests written in the persistence plan to use the new dossier-creation flow)

**Interfaces:**
- Consumes: `listDossiers`, `deleteDossier`, `duplicateDossier`, `downloadDossier`, `loadDossierFromFile` (`src/lib/storage.ts`), `NewDossierModal` (Task 3).
- Produces: `HomeScreen({ onOpenDossier: (dossier: FlightDossier) => void, onNewDossier: (aircraftId: string) => void })` — a narrower prop surface than before (drops `onNewAircraft`, `onEditAircraft`, `onDuplicateAircraft`, `onOpenAerodromeDb`).

- [ ] **Step 1: Write the failing tests**

Replace the entire contents of `src/__tests__/screens/HomeScreen.test.tsx` with:

```tsx
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HomeScreen } from '../../screens/HomeScreen'
import { saveDossier } from '../../lib/storage'
import type { FlightDossier } from '../../types'

function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Tour Bretagne', date: '2026-07-12', departureTime: '09:00',
    aircraft: {
      id: 'ac-1', name: 'DR400', registration: 'F-GABC', snapshotAt: '2026-07-01T00:00:00.000Z',
      characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
      massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
      performance: {
        toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
        ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      },
    },
    branches: [], fuelInputs: {}, loading: {}, perfRegulatory: 1, perfInputs: {}, perfExtraAerodromes: [],
    notes: '', createdAt: '2026-07-01T00:00:00.000Z', updatedAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('HomeScreen — dossiers', () => {
  it('lists saved dossiers with name and date', () => {
    saveDossier(makeDossier())
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    expect(screen.getByText('Tour Bretagne')).toBeInTheDocument()
    expect(screen.getByText('2026-07-12')).toBeInTheDocument()
  })

  it('opens a dossier when its row is clicked', async () => {
    saveDossier(makeDossier())
    const onOpenDossier = vi.fn()
    render(<HomeScreen onOpenDossier={onOpenDossier} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByText('Tour Bretagne'))
    expect(onOpenDossier).toHaveBeenCalledWith(expect.objectContaining({ id: 'd-1' }))
  })

  it('filters the list by name via the search box', async () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    saveDossier(makeDossier({ id: 'd-2', name: 'Local' }))
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'local')
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
    expect(screen.getByText('Local')).toBeInTheDocument()
  })

  it('shows a discreet id fragment only when name and date collide', () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Local', date: '2026-07-12' }))
    saveDossier(makeDossier({ id: 'd-2', name: 'Local', date: '2026-07-12' }))
    saveDossier(makeDossier({ id: 'd-3', name: 'Autre vol', date: '2026-07-13' }))
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    expect(screen.getByTitle('id: d-1')).toBeInTheDocument()
    expect(screen.getByTitle('id: d-2')).toBeInTheDocument()
    expect(screen.queryByTitle('id: d-3')).not.toBeInTheDocument()
  })

  it('deletes a dossier via its delete button after confirmation', async () => {
    saveDossier(makeDossier())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer tour bretagne/i }))
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
  })

  it('duplicates a dossier and opens the copy', async () => {
    saveDossier(makeDossier())
    const onOpenDossier = vi.fn()
    render(<HomeScreen onOpenDossier={onOpenDossier} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Dupliquer' }))
    expect(onOpenDossier).toHaveBeenCalledWith(expect.objectContaining({ name: 'Tour Bretagne (copie)' }))
  })

  it('exports a dossier via its export button without crashing', async () => {
    saveDossier(makeDossier())
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: '↓ Exporter' }))
    expect(screen.getByText('Tour Bretagne')).toBeInTheDocument()
  })

  it('opens the new-dossier modal when "+ Nouveau dossier" is clicked', async () => {
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    expect(screen.getByText(/Nouveau dossier — choisir un avion/)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/screens/HomeScreen.test.tsx`
Expected: FAIL — current `HomeScreen` still requires the old fleet-management props and has no dossier list.

- [ ] **Step 3: Rewrite `HomeScreen.tsx`**

Replace the entire contents of `src/screens/HomeScreen.tsx` with:

```tsx
import { useState, useCallback, useMemo, useRef } from 'react'
import { listDossiers, deleteDossier, duplicateDossier, downloadDossier, loadDossierFromFile } from '../lib/storage'
import type { FlightDossier } from '../types'
import { Button } from '../components/ui/Button'
import { DeleteIconButton } from '../components/ui/DeleteIconButton'
import { Card } from '../components/ui/Card'
import { NewDossierModal } from '../features/dossier/NewDossierModal'

interface HomeScreenProps {
  onOpenDossier: (dossier: FlightDossier) => void
  onNewDossier: (aircraftId: string) => void
}

function dossierRowKey(d: FlightDossier): string {
  return `${d.name}|${d.date}`
}

export function HomeScreen({ onOpenDossier, onNewDossier }: HomeScreenProps) {
  const [dossiers, setDossiers] = useState(() => listDossiers())
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [showNewModal, setShowNewModal] = useState(false)
  const jsonFileInputRef = useRef<HTMLInputElement>(null)

  const refresh = () => setDossiers(listDossiers())

  const handleDelete = useCallback((id: string) => {
    deleteDossier(id)
    refresh()
  }, [])

  const handleDuplicate = useCallback((dossier: FlightDossier) => {
    onOpenDossier(duplicateDossier(dossier))
  }, [onOpenDossier])

  const handleOpenFile = useCallback(async (file: File) => {
    try {
      const dossier = await loadDossierFromFile(file)
      onOpenDossier(dossier)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fichier invalide')
    }
  }, [onOpenDossier])

  const collisionKeys = useMemo(() => {
    const counts = new Map<string, number>()
    for (const d of dossiers) {
      const key = dossierRowKey(d)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key))
  }, [dossiers])

  const filtered = dossiers.filter(d => d.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="min-h-full p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-[var(--text-1)] mb-1">dossier de vol</h1>
        <p className="text-[var(--text-muted)] text-sm">Préparation de vol VFR</p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded border border-[var(--red)] bg-[var(--red)]/10 text-[var(--red)] text-sm">
          {error}
          <button className="ml-2 underline" onClick={() => setError(null)}>Fermer</button>
        </div>
      )}

      <div className="flex gap-2 flex-wrap mb-8">
        <Button variant="primary" size="sm" onClick={() => setShowNewModal(true)}>
          + Nouveau dossier
        </Button>
        <Button variant="ghost" size="sm" onClick={() => jsonFileInputRef.current?.click()}>
          ↑ Charger un json
        </Button>
        <input
          ref={jsonFileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleOpenFile(file)
            e.target.value = ''
          }}
        />
      </div>

      <section>
        <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
          <h2 className="text-sm font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            Dossiers ({dossiers.length})
          </h2>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher un dossier..."
            className="flex-1 min-w-48 max-w-xs text-sm bg-[var(--bg-card)] border border-[var(--border)] rounded px-3 py-1.5 text-[var(--text-1)] focus:border-[var(--amber)] focus:outline-none"
          />
        </div>

        {dossiers.length === 0 ? (
          <Card padding="lg" className="text-center">
            <p className="text-[var(--text-muted)]">Aucun dossier pour l'instant</p>
          </Card>
        ) : (
          <div className="grid gap-3">
            {filtered.map((d) => (
              <Card
                key={d.id}
                padding="md"
                className="flex items-center gap-4 cursor-pointer"
                onClick={() => onOpenDossier(d)}
              >
                <div className="flex-1">
                  <div className="font-medium text-[var(--text-1)]">
                    {d.name}
                    {collisionKeys.has(dossierRowKey(d)) && (
                      <span className="ml-2 text-[var(--text-dim)] text-xs font-mono" title={`id: ${d.id}`}>
                        #{d.id.slice(0, 6)}
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-[var(--text-muted)]">{d.date}</div>
                </div>
                <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                  <Button variant="ghost" size="sm" onClick={() => downloadDossier(d)}>
                    ↓ Exporter
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDuplicate(d)}>
                    Dupliquer
                  </Button>
                  <DeleteIconButton
                    ariaLabel={`Supprimer ${d.name}`}
                    onDelete={() => handleDelete(d.id)}
                    confirmMessage={`Supprimer le dossier "${d.name}" ?`}
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {showNewModal && (
        <NewDossierModal
          onSelect={(aircraftId) => {
            setShowNewModal(false)
            onNewDossier(aircraftId)
          }}
          onClose={() => setShowNewModal(false)}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 4: Run `HomeScreen` tests to verify they pass**

Run: `npx vitest run src/__tests__/screens/HomeScreen.test.tsx`
Expected: PASS.

- [ ] **Step 5: Update `App.tsx`'s use of `HomeScreen` and `AppChrome`**

In `src/App.tsx`, change the storage import from:

```ts
import { duplicateAircraft, getAircraft, saveDossier } from './lib/storage'
```

to:

```ts
import { getAircraft, saveDossier } from './lib/storage'
```

(`duplicateAircraft` becomes unused here — it moves to the next plan's `AircraftScreen`.)

Add `onOpenAerodromeDb` to the `<AppChrome ...>` call:

```tsx
      <AppChrome
        screen={state.screen}
        dossier={state.dossier}
        dossierTab={state.dossierTab}
        onGoHome={() => dispatch({ type: 'GO_HOME' })}
        onSetTab={(tab) => dispatch({ type: 'SET_TAB', tab })}
        onOpenAerodromeDb={() => dispatch({ type: 'OPEN_AERODROME_DB' })}
```

(keep the rest of the existing `AppChrome` props unchanged below this line).

Replace the entire `<HomeScreen ...>` block with:

```tsx
        {state.screen === 'home' && (
          <HomeScreen
            onNewDossier={(aircraftId) => {
              import('./lib/storage').then(({ getAircraft }) => {
                const aircraft = getAircraft(aircraftId)
                if (!aircraft) return
                const now = new Date()
                const branchId = crypto.randomUUID()
                const dossier: FlightDossier = {
                  id: crypto.randomUUID(),
                  name: `${aircraft.name} ${now.toISOString().slice(0, 10)}`,
                  date: now.toISOString().slice(0, 10),
                  departureTime: '',
                  aircraft: { ...aircraft, snapshotAt: now.toISOString() },
                  branches: [{
                    id: branchId,
                    label: 'Aller',
                    aerodromes: [],
                    segments: [{ id: crypto.randomUUID(), role: 'ENROUTE' as const, name: 'Vol', distanceNm: 0, headingMag: 0, wind: null }],
                    notes: '',
                  }],
                  fuelInputs: {
                    [branchId]: { ...DEFAULT_FUEL_INPUTS },
                  },
                  loading: Object.fromEntries(aircraft.massBalance.stations.map(s => [s.name, 0])),
                  perfRegulatory: 1.0,
                  perfInputs: {},
                  perfExtraAerodromes: [],
                  notes: '',
                  createdAt: now.toISOString(),
                  updatedAt: now.toISOString(),
                }
                dispatch({ type: 'OPEN_DOSSIER', dossier })
              })
            }}
            onOpenDossier={(dossier) => dispatch({ type: 'OPEN_DOSSIER', dossier })}
          />
        )}
```

(This is the same dossier-creation logic as before, just with the removed props gone from the `<HomeScreen>` call — `onNewAircraft`, `onEditAircraft`, `onDuplicateAircraft`, `onOpenAerodromeDb` are no longer passed since `HomeScreen` no longer accepts them.)

- [ ] **Step 6: Update `App.test.tsx`'s dossier-creation flow**

In `src/__tests__/App.test.tsx` (from the persistence plan), both tests currently do:

```tsx
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau dossier' }))
```

Replace both occurrences with:

```tsx
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    await userEvent.click(screen.getByText('DR400'))
```

(The old flow clicked a per-aircraft-card button that no longer exists; the new flow opens `NewDossierModal` and picks the aircraft by name.)

- [ ] **Step 7: Run the full test suite**

Run: `npx vitest run`
Expected: PASS — `HomeScreen.test.tsx`, `App.test.tsx`, `AppChrome.test.tsx`, and everything else.

- [ ] **Step 8: Commit**

```bash
git add src/screens/HomeScreen.tsx src/App.tsx src/__tests__/screens/HomeScreen.test.tsx src/__tests__/App.test.tsx
git commit -m "feat: redesign home screen around dossiers, drop inline fleet management"
```

---

## Notes for the next phase

The aircraft-référentiel-screen plan (next phase) reintroduces fleet management as its own screen, reachable via a new "Avions" link in `AppChrome` (same optional-prop pattern as `onOpenAerodromeDb` here), and re-adds the `duplicateAircraft` import to `App.tsx`.
