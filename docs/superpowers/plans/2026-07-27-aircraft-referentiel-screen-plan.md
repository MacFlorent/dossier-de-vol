# Écran référentiel avion — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the fleet its own management screen, mirroring `AerodromeScreen`'s shell (search, toolbar, card list), reachable from a new "Avions" link in `AppChrome`'s top bar — closing the transient gap left by the home-screen redesign plan.

**Architecture:** New `AircraftScreen.tsx` in `src/features/fleet/` (alongside the existing `FleetImportModal.tsx`), reusing `listAircraft`/`deleteAircraft`/`downloadFleet`/`importFleet` from `storage.ts` unchanged. Add `'aircraft-db'` to the `Screen` union and a new `OPEN_AIRCRAFT_DB` action in `App.tsx`'s reducer. Add an "Avions" link to `AppChrome` (same optional-prop pattern as the existing "Aérodromes" link). Retarget `AircraftEditorScreen`'s `onSave`/`onCancel` to return to `'aircraft-db'` instead of `'home'`.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library (existing stack, no new dependencies).

## Global Constraints

- This plan assumes both prior plans have already landed on `master`:
  `docs/superpowers/plans/2026-07-27-dossier-persistence-plan.md` and
  `docs/superpowers/plans/2026-07-27-home-screen-redesign-plan.md`.
  In particular, `HomeScreen` no longer has fleet-management props, `App.tsx`'s storage import is `{ getAircraft, saveDossier }` (no `duplicateAircraft`), and `AppChrome` already has an optional `onOpenAerodromeDb` prop rendered next to `← Accueil` inside a `<div className="ml-auto flex items-center gap-2">` wrapper.
- `AircraftEditorScreen.tsx` itself is **not** touched in this plan — it stays a full dedicated page, unchanged, only its return-screen target changes.
- Spec reference: `docs/superpowers/specs/2026-07-27-aircraft-referentiel-screen-design.md`.

---

### Task 1: `AircraftScreen` component

**Files:**
- Create: `src/features/fleet/AircraftScreen.tsx`
- Test: `src/__tests__/fleet/AircraftScreen.test.tsx` (new directory, mirrors `src/features/fleet/`)

**Interfaces:**
- Consumes: `listAircraft`, `deleteAircraft`, `downloadFleet` (`src/lib/storage.ts`), `TEMPLATES` (`src/lib/templates/index.ts`), `totalFuelCapacity` (`src/lib/aviation/wbCalc.ts`), `FleetImportModal` (`src/features/fleet/FleetImportModal.tsx`, already exists, unchanged).
- Produces: `AircraftScreen({ onNewAircraft: () => void, onEditAircraft: (id: string) => void, onDuplicateAircraft: (ac: Aircraft) => void })` — relied on by Task 3 (`App.tsx` wiring).

- [ ] **Step 1: Write the failing tests**

Create `src/__tests__/fleet/AircraftScreen.test.tsx`:

```tsx
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AircraftScreen } from '../../features/fleet/AircraftScreen'
import { saveAircraft } from '../../lib/storage'
import type { Aircraft } from '../../types'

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

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('AircraftScreen', () => {
  it('lists fleet aircraft with registration/speed/fuel-burn summary', () => {
    saveAircraft(makeAircraft())
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    expect(screen.getByText('DR400')).toBeInTheDocument()
    expect(screen.getByText(/F-GABC · 120kt · 30L\/h/)).toBeInTheDocument()
  })

  it('filters by name or registration via the search box', async () => {
    saveAircraft(makeAircraft({ id: 'ac-1', name: 'DR400', registration: 'F-GABC' }))
    saveAircraft(makeAircraft({ id: 'ac-2', name: 'Cessna 172', registration: 'F-GXYZ' }))
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText('Rechercher nom ou immatriculation...'), 'cessna')
    expect(screen.queryByText('DR400')).not.toBeInTheDocument()
    expect(screen.getByText('Cessna 172')).toBeInTheDocument()
  })

  it('calls onEditAircraft when "Modifier" is clicked', async () => {
    saveAircraft(makeAircraft())
    const onEditAircraft = vi.fn()
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={onEditAircraft} onDuplicateAircraft={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Modifier' }))
    expect(onEditAircraft).toHaveBeenCalledWith('ac-1')
  })

  it('calls onDuplicateAircraft with the aircraft when "Dupliquer" is clicked', async () => {
    saveAircraft(makeAircraft())
    const onDuplicateAircraft = vi.fn()
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={onDuplicateAircraft} />)
    await userEvent.click(screen.getByRole('button', { name: 'Dupliquer' }))
    expect(onDuplicateAircraft).toHaveBeenCalledWith(expect.objectContaining({ id: 'ac-1' }))
  })

  it('deletes an aircraft via its delete button after confirmation', async () => {
    saveAircraft(makeAircraft())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer dr400/i }))
    expect(screen.queryByText('DR400')).not.toBeInTheDocument()
  })

  it('shows an empty-fleet state with a link to create the first aircraft', () => {
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    expect(screen.getByText('Aucun avion configuré')).toBeInTheDocument()
  })

  it('calls onNewAircraft when "+ Nouvel avion" is clicked', async () => {
    saveAircraft(makeAircraft())
    const onNewAircraft = vi.fn()
    render(<AircraftScreen onNewAircraft={onNewAircraft} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouvel avion' }))
    expect(onNewAircraft).toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/fleet/AircraftScreen.test.tsx`
Expected: FAIL — module `../../features/fleet/AircraftScreen` doesn't exist.

- [ ] **Step 3: Implement `AircraftScreen`**

Create `src/features/fleet/AircraftScreen.tsx`:

```tsx
import { useState, useCallback, useRef } from 'react'
import type { Aircraft } from '../../types'
import { listAircraft, deleteAircraft, downloadFleet } from '../../lib/storage'
import { TEMPLATES } from '../../lib/templates'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'
import { FleetImportModal } from './FleetImportModal'
import { totalFuelCapacity } from '../../lib/aviation/wbCalc'

interface Props {
  onNewAircraft: () => void
  onEditAircraft: (id: string) => void
  onDuplicateAircraft: (ac: Aircraft) => void
}

export function AircraftScreen({ onNewAircraft, onEditAircraft, onDuplicateAircraft }: Props) {
  const [aircraft, setAircraft] = useState(() => listAircraft())
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [importModal, setImportModal] = useState<Aircraft[] | null>(null)
  const fleetFileInputRef = useRef<HTMLInputElement>(null)

  const refresh = () => setAircraft(listAircraft())

  const handleDelete = useCallback((id: string) => {
    deleteAircraft(id)
    refresh()
  }, [])

  const handleFleetFile = useCallback((file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string)
        if (data.version !== 1 || !Array.isArray(data.aircraft) || data.aircraft.length === 0) {
          setError('Fichier de flotte invalide (version manquante ou liste vide)')
          return
        }
        setImportModal(data.aircraft as Aircraft[])
      } catch {
        setError('Fichier invalide — JSON malformé')
      }
    }
    reader.readAsText(file)
  }, [])

  const filtered = aircraft.filter(a =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.registration.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-lg font-semibold text-[var(--text-1)] mb-6">Flotte</h1>

      {error && (
        <div className="mb-4 p-3 rounded border border-[var(--red)] bg-[var(--red)]/10 text-[var(--red)] text-sm">
          {error} <button className="ml-2 underline" onClick={() => setError(null)}>Fermer</button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher nom ou immatriculation..."
          className="flex-1 min-w-48 text-sm bg-[var(--bg-card)] border border-[var(--border)] rounded px-3 py-1.5 text-[var(--text-1)] focus:border-[var(--amber)] focus:outline-none"
        />
        <Button variant="ghost" size="sm" onClick={downloadFleet} disabled={aircraft.length === 0}>↓ Exporter</Button>
        <Button variant="ghost" size="sm" onClick={() => fleetFileInputRef.current?.click()}>↑ Importer</Button>
        <input
          ref={fleetFileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleFleetFile(file)
            e.target.value = ''
          }}
        />
        <Button variant="secondary" size="sm" onClick={onNewAircraft}>+ Nouvel avion</Button>
      </div>

      {aircraft.length === 0 ? (
        <Card padding="lg" className="text-center">
          <p className="text-[var(--text-muted)] mb-4">Aucun avion configuré</p>
          <p className="text-[var(--text-dim)] text-xs mb-4">
            Templates disponibles : {TEMPLATES.map(t => t.label).join(', ')}
          </p>
          <Button onClick={onNewAircraft}>Configurer un avion</Button>
        </Card>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-dim)]">{filtered.length} avion{filtered.length !== 1 ? 's' : ''}</p>
          <div className="grid gap-3">
            {filtered.map((ac) => (
              <Card key={ac.id} padding="md" className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="font-medium text-[var(--text-1)]">{ac.name}</div>
                  <div className="text-sm text-[var(--text-muted)]">
                    {ac.registration} · {ac.characteristics.regimes[0].speed}kt · {ac.characteristics.regimes[0].fuelBurn}L/h · {totalFuelCapacity(ac.massBalance)}L
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => onEditAircraft(ac.id)}>Modifier</Button>
                  <Button variant="ghost" size="sm" onClick={() => onDuplicateAircraft(ac)}>Dupliquer</Button>
                  <DeleteIconButton
                    ariaLabel={`Supprimer ${ac.name}`}
                    onDelete={() => handleDelete(ac.id)}
                    confirmMessage="Supprimer cet avion ?"
                  />
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {importModal && (
        <FleetImportModal
          aircraft={importModal}
          onComplete={() => { setImportModal(null); refresh() }}
          onCancel={() => setImportModal(null)}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/fleet/AircraftScreen.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/fleet/AircraftScreen.tsx src/__tests__/fleet/AircraftScreen.test.tsx
git commit -m "feat: add AircraftScreen (fleet management, modeled on AerodromeScreen)"
```

---

### Task 2: "Avions" link in `AppChrome`'s top bar

**Files:**
- Modify: `src/components/AppChrome.tsx`
- Test: `src/__tests__/components/AppChrome.test.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: new optional prop `onOpenAircraftDb?: () => void` on `AppChromeProps`, rendered next to the existing `onOpenAerodromeDb` link. Relied on by Task 3 (`App.tsx` wiring).

- [ ] **Step 1: Write the failing tests**

Append to `src/__tests__/components/AppChrome.test.tsx`, inside (or right after) the existing `describe('AppChrome — référentiels', ...)` block added by the home-screen-redesign plan:

```tsx
  it('renders an Avions link that calls onOpenAircraftDb when clicked', () => {
    const onOpenAircraftDb = vi.fn()
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onOpenAircraftDb={onOpenAircraftDb} />)
    fireEvent.click(screen.getByRole('button', { name: 'Avions' }))
    expect(onOpenAircraftDb).toHaveBeenCalled()
  })

  it('does not render the Avions link when onOpenAircraftDb is not provided', () => {
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Avions' })).not.toBeInTheDocument()
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/components/AppChrome.test.tsx`
Expected: FAIL — no "Avions" button exists yet.

- [ ] **Step 3: Add the prop and the link**

In `src/components/AppChrome.tsx`, add `onOpenAircraftDb?: () => void` to `AppChromeProps`, right after `onOpenAerodromeDb?: () => void`:

```ts
  onOpenAerodromeDb?: () => void
  onOpenAircraftDb?: () => void
```

Add it to the function signature's destructuring, right after `onOpenAerodromeDb`:

```ts
export function AppChrome({ screen, dossier, dossierTab, onGoHome, onSetTab, onDownload, onUpdateName, onUpdateDate, onChangeAircraft, onOpenAerodromeDb, onOpenAircraftDb }: AppChromeProps) {
```

In the top-bar wrapper added by the previous plan, add the "Avions" button before "Aérodromes":

```tsx
        <div className="ml-auto flex items-center gap-2">
          {onOpenAircraftDb && (
            <Button variant="ghost" size="sm" onClick={onOpenAircraftDb}>
              Avions
            </Button>
          )}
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
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/AppChrome.tsx src/__tests__/components/AppChrome.test.tsx
git commit -m "feat: add Avions link to AppChrome's persistent top bar"
```

---

### Task 3: Wire `aircraft-db` screen into `App.tsx`

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `AircraftScreen` (Task 1), `onOpenAircraftDb` prop (Task 2).
- Produces: `Screen` type gains `'aircraft-db'`; reducer gains `OPEN_AIRCRAFT_DB`. No new exports consumed by later work — this is the last plan in the series.

- [ ] **Step 1: Add `'aircraft-db'` to the `Screen` union**

In `src/types/index.ts`, change:

```ts
export type Screen = 'home' | 'aircraft-editor' | 'dossier' | 'aerodrome-db'
```

to:

```ts
export type Screen = 'home' | 'aircraft-editor' | 'dossier' | 'aerodrome-db' | 'aircraft-db'
```

- [ ] **Step 2: Add the `OPEN_AIRCRAFT_DB` action to the reducer**

In `src/App.tsx`, add to the `AppAction` union, right after `| { type: 'OPEN_AERODROME_DB' }`:

```ts
  | { type: 'OPEN_AIRCRAFT_DB' }
```

Add to the `reducer` switch, right after the `case 'OPEN_AERODROME_DB':` case:

```ts
    case 'OPEN_AIRCRAFT_DB':
      return { ...state, screen: 'aircraft-db' }
```

- [ ] **Step 3: Re-add the `duplicateAircraft` import and wire `AircraftScreen` + retarget `AircraftEditorScreen`**

Change the storage import from:

```ts
import { getAircraft, saveDossier } from './lib/storage'
```

to:

```ts
import { duplicateAircraft, getAircraft, saveDossier } from './lib/storage'
```

Add the import for `AircraftScreen` near the other feature imports:

```ts
import { AircraftScreen } from './features/fleet/AircraftScreen'
```

Add `onOpenAircraftDb` to the `<AppChrome ...>` call, next to the existing `onOpenAerodromeDb`:

```tsx
        onOpenAerodromeDb={() => dispatch({ type: 'OPEN_AERODROME_DB' })}
        onOpenAircraftDb={() => dispatch({ type: 'OPEN_AIRCRAFT_DB' })}
```

Change `AircraftEditorScreen`'s `onSave`/`onCancel` from:

```tsx
        {state.screen === 'aircraft-editor' && (
          <AircraftEditorScreen
            editingAircraftId={state.editingAircraftId}
            prefillAircraft={state.prefillAircraft ?? undefined}
            onSave={() => dispatch({ type: 'GO_HOME' })}
            onCancel={() => dispatch({ type: 'GO_HOME' })}
          />
        )}
```

to:

```tsx
        {state.screen === 'aircraft-editor' && (
          <AircraftEditorScreen
            editingAircraftId={state.editingAircraftId}
            prefillAircraft={state.prefillAircraft ?? undefined}
            onSave={() => dispatch({ type: 'OPEN_AIRCRAFT_DB' })}
            onCancel={() => dispatch({ type: 'OPEN_AIRCRAFT_DB' })}
          />
        )}
```

Add the `AircraftScreen` render block, right after the `aerodrome-db` block:

```tsx
        {state.screen === 'aerodrome-db' && (
          <AerodromeScreen />
        )}
        {state.screen === 'aircraft-db' && (
          <AircraftScreen
            onNewAircraft={() => dispatch({ type: 'NEW_AIRCRAFT' })}
            onEditAircraft={(id) => dispatch({ type: 'EDIT_AIRCRAFT', id })}
            onDuplicateAircraft={(ac) => dispatch({ type: 'PREFILL_AIRCRAFT', aircraft: duplicateAircraft(ac) })}
          />
        )}
```

- [ ] **Step 4: Manual smoke test**

Run: `npm run dev`, open the app in a browser.
- Click "Avions" in the top bar → the fleet list renders (or the empty state, if no aircraft configured yet).
- Click "+ Nouvel avion", fill in a name/registration, click "Sauvegarder" → you land back on the fleet screen (not the home screen), and the new aircraft appears in the list.
- Click "Modifier" on an aircraft, click "Annuler" → you land back on the fleet screen.
- From the fleet screen, click "Aérodromes" → the aerodrome screen renders; click "← Accueil" → home screen renders, with the dossiers list intact.

- [ ] **Step 5: Run the full test suite**

Run: `npx vitest run`
Expected: PASS — every test file in the project, including `AircraftScreen.test.tsx`, `AppChrome.test.tsx`, `HomeScreen.test.tsx`, `App.test.tsx`, `AircraftEditorScreen.test.tsx`.

- [ ] **Step 6: Commit**

```bash
git add src/types/index.ts src/App.tsx
git commit -m "feat: wire AircraftScreen into App, retarget aircraft editor's return screen"
```
