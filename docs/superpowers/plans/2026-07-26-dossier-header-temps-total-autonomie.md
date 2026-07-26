# Dossier Header "Temps total" + "Autonomie requise" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the "Temps brut" badge in the dossier header with "Temps total" (real per-branch flight time, summed) and add a new "Autonomie requise" badge (required endurance, summed across branches).

**Architecture:** `computeDossierTotals` (`src/lib/aviation/dossierTotals.ts`) is rewritten to delegate its per-branch math to the existing `computeBranchFuel` (`src/lib/aviation/fuelCalc.ts`) instead of re-deriving raw segment time itself — one function stays the single source of truth for branch-level flight/fuel numbers, consumed by both the Carbu tab and the dossier header. `AppChrome.tsx` then renders two new fields from the returned totals.

**Tech Stack:** React + TypeScript, Vitest + @testing-library/react.

## Global Constraints

- Badge labels are exact strings: `"Temps total"` and `"Autonomie requise"` (French, matching existing app copy).
- `DossierTotals.totalRawTimeMin` is removed entirely — no consumer needs it after this change.
- Branches without saved `fuelInputs` must fall back to `DEFAULT_FUEL_INPUTS` (already exported from `fuelCalc.ts`), same as `FuelPanel.tsx:35` — the badges must always be computable, never require prior Carbu-tab setup.
- All values are formatted via the existing `formatDuration` helper (`src/lib/format.ts`) — do not introduce a new formatter.

---

### Task 1: Rework `computeDossierTotals` to delegate to `computeBranchFuel`

**Files:**
- Modify: `src/lib/aviation/dossierTotals.ts`
- Test: `src/__tests__/aviation/dossierTotals.test.ts`

**Interfaces:**
- Consumes: `computeBranchFuel(branch: FlightBranch, fi: FuelInputs, regime: CruiseRegime): BranchFuelResult` and `DEFAULT_FUEL_INPUTS: FuelInputs`, both already exported from `src/lib/aviation/fuelCalc.ts`. `BranchFuelResult` has `totalDistanceNm: number`, `totalFlightTimeMin: number`, `requiredEnduranceMin: number` among its fields (see `fuelCalc.ts:24-38`).
- Produces: `computeDossierTotals(dossier: FlightDossier): DossierTotals` where
  ```ts
  export interface DossierTotals {
    branchCount: number
    totalDistanceNm: number
    totalFlightTimeMin: number
    totalRequiredEnduranceMin: number
  }
  ```
  Consumed by `AppChrome.tsx` in Task 2.

- [ ] **Step 1: Replace the test file with the rewritten test suite**

Overwrite `src/__tests__/aviation/dossierTotals.test.ts` with:

```ts
import { describe, it, expect } from 'vitest'
import { computeDossierTotals } from '../../lib/aviation/dossierTotals'
import type { FlightDossier, FlightBranch, FlightSegment, FuelInputs } from '../../types'

function makeSegment(overrides: Partial<FlightSegment> = {}): FlightSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMag: 270, wind: null, ...overrides }
}

function makeBranch(overrides: Partial<FlightBranch> = {}): FlightBranch {
  return { id: 'b1', label: 'Aller', aerodromes: [], segments: [makeSegment()], notes: '', ...overrides }
}

function makeDossier(branches: FlightBranch[], fuelInputs: Record<string, FuelInputs> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Test', date: '2026-07-19', departureTime: '',
    aircraft: {
      id: 'ac-1', name: 'DR400', registration: 'F-GABC', snapshotAt: '2026-07-19T00:00:00.000Z',
      characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
      massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
      performance: {
        toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
        ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      },
    },
    branches,
    fuelInputs,
    loading: {},
    perfRegulatory: 1.0,
    perfInputs: {},
    perfExtraAerodromes: [],
    notes: '',
    createdAt: '2026-07-19T00:00:00.000Z',
    updatedAt: '2026-07-19T00:00:00.000Z',
  }
}

describe('computeDossierTotals', () => {
  it('counts branches', () => {
    const dossier = makeDossier([makeBranch({ id: 'b1' }), makeBranch({ id: 'b2' })])
    expect(computeDossierTotals(dossier).branchCount).toBe(2)
  })

  it('sums ENROUTE distance across all branches', () => {
    const b1 = makeBranch({ id: 'b1', segments: [makeSegment({ distanceNm: 60 })] })
    const b2 = makeBranch({ id: 'b2', segments: [makeSegment({ distanceNm: 40 })] })
    const dossier = makeDossier([b1, b2])
    expect(computeDossierTotals(dossier).totalDistanceNm).toBe(100)
  })

  it('excludes ALTERNATE segments from distance', () => {
    const b1 = makeBranch({
      id: 'b1',
      segments: [makeSegment({ distanceNm: 60 }), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 30 })],
    })
    const dossier = makeDossier([b1])
    expect(computeDossierTotals(dossier).totalDistanceNm).toBe(60)
  })

  it('sums real flight time (raw + default taxi/landing) across branches using DEFAULT_FUEL_INPUTS when unset', () => {
    // Per branch: 120nm/120kt*60 = 60min raw; +10 taxi +15 landing, factor 1.0, no extras -> 85min. Two branches -> 170min.
    const dossier = makeDossier([makeBranch({ id: 'b1' }), makeBranch({ id: 'b2' })])
    expect(computeDossierTotals(dossier).totalFlightTimeMin).toBeCloseTo(170, 1)
  })

  it('accounts for wind in flight time', () => {
    // cap 270, vent du 270 a 20kt -> GS = 100; 120nm/100kt*60 = 72min raw; +10+15 default -> 97min.
    const b1 = makeBranch({ segments: [makeSegment({ wind: { directionDeg: 270, speedKt: 20 } })] })
    const dossier = makeDossier([b1])
    expect(computeDossierTotals(dossier).totalFlightTimeMin).toBeCloseTo(97, 1)
  })

  it('sums required endurance (flight time + day reserve) across branches', () => {
    // Per branch: 85min flight (see above) + 0 alternate + 30min day reserve = 115min. Two branches -> 230min.
    const dossier = makeDossier([makeBranch({ id: 'b1' }), makeBranch({ id: 'b2' })])
    expect(computeDossierTotals(dossier).totalRequiredEnduranceMin).toBeCloseTo(230, 1)
  })

  it('applies a branch\'s own fuelInputs (pilot factor, extras, night reserve) instead of the default', () => {
    const b1 = makeBranch({ id: 'b1' })
    const fuelInputs: Record<string, FuelInputs> = {
      b1: {
        pilotFactor: 10, taxiMin: 5, landingMin: 5, alternateLandingMin: 15,
        extras: [{ id: 'e1', label: 'Attente', durationMin: 20 }],
        reserveMode: 'night',
      },
    }
    const dossier = makeDossier([b1], fuelInputs)
    // raw 60min; (60+5+5)*1.1 + 20 = 97min flight; +0 alternate +45min night reserve = 142min.
    const totals = computeDossierTotals(dossier)
    expect(totals.totalFlightTimeMin).toBeCloseTo(97, 1)
    expect(totals.totalRequiredEnduranceMin).toBeCloseTo(142, 1)
  })

  it('returns zeros for a dossier with no branches', () => {
    const dossier = makeDossier([])
    expect(computeDossierTotals(dossier)).toEqual({
      branchCount: 0, totalDistanceNm: 0, totalFlightTimeMin: 0, totalRequiredEnduranceMin: 0,
    })
  })
})
```

- [ ] **Step 2: Run the test file to verify it fails**

Run: `npx vitest run src/__tests__/aviation/dossierTotals.test.ts`
Expected: FAIL — `totalFlightTimeMin` / `totalRequiredEnduranceMin` are `undefined` (the current implementation still returns `totalRawTimeMin`), so the `toBeCloseTo`/`toEqual` assertions fail.

- [ ] **Step 3: Rewrite the implementation**

Replace the full contents of `src/lib/aviation/dossierTotals.ts` with:

```ts
import { computeBranchFuel, DEFAULT_FUEL_INPUTS } from './fuelCalc'
import type { FlightDossier } from '../../types'

export interface DossierTotals {
  branchCount: number
  totalDistanceNm: number
  totalFlightTimeMin: number
  totalRequiredEnduranceMin: number
}

export function computeDossierTotals(dossier: FlightDossier): DossierTotals {
  const regime = dossier.aircraft.characteristics.regimes[0]
  let totalDistanceNm = 0
  let totalFlightTimeMin = 0
  let totalRequiredEnduranceMin = 0

  for (const branch of dossier.branches) {
    const fi = dossier.fuelInputs[branch.id] ?? DEFAULT_FUEL_INPUTS
    const result = computeBranchFuel(branch, fi, regime)
    totalDistanceNm += result.totalDistanceNm
    totalFlightTimeMin += result.totalFlightTimeMin
    totalRequiredEnduranceMin += result.requiredEnduranceMin
  }

  return { branchCount: dossier.branches.length, totalDistanceNm, totalFlightTimeMin, totalRequiredEnduranceMin }
}
```

- [ ] **Step 4: Run the test file to verify it passes**

Run: `npx vitest run src/__tests__/aviation/dossierTotals.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/aviation/dossierTotals.ts src/__tests__/aviation/dossierTotals.test.ts
git commit -m "$(cat <<'EOF'
refactor: compute dossier totals via computeBranchFuel

computeDossierTotals now delegates per-branch flight/fuel math to
computeBranchFuel instead of re-deriving raw segment time, and exposes
totalFlightTimeMin + totalRequiredEnduranceMin instead of totalRawTimeMin.
EOF
)"
```

---

### Task 2: Update the dossier header badges in `AppChrome.tsx`

**Files:**
- Modify: `src/components/AppChrome.tsx:185-189`
- Test: `src/__tests__/components/AppChrome.test.tsx:84-91`

**Interfaces:**
- Consumes: `DossierTotals` from Task 1 (`totalFlightTimeMin: number`, `totalRequiredEnduranceMin: number`), and the existing `StatBadge({ label, value }: { label: string; value: string })` component already defined at `AppChrome.tsx:31-38`.

- [ ] **Step 1: Update the existing badge test to expect the new labels/values**

In `src/__tests__/components/AppChrome.test.tsx`, replace the `'AppChrome — synthèse dossier'` block's first test (currently `'shows branch count, total distance and raw flight time badges'`, lines 85-91) with:

```ts
  it('shows branch count, total distance, total flight time and required endurance badges', () => {
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    // 1 branch, 120nm ENROUTE, 120nm/120kt*60=60min raw; default fuelInputs -> (60+10+15)*1.0 = 85min = "1h25"
    // requiredEnduranceMin = 85 + 0 alternate + 30 day reserve = 115min = "1h55"
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('120 nm')).toBeInTheDocument()
    expect(screen.getByText('1h25')).toBeInTheDocument()
    expect(screen.getByText('1h55')).toBeInTheDocument()
  })
```

(The surrounding `describe` block and the other tests in it — `onDownload`, `'Dossier' tab removed`, mobile tab bar — are unchanged.)

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/__tests__/components/AppChrome.test.tsx`
Expected: FAIL — the rendered badges still show `"Temps brut"` / `"1h00"` and there is no `"1h55"` text in the DOM.

- [ ] **Step 3: Update the badge row**

In `src/components/AppChrome.tsx`, replace lines 185-189:

```tsx
          {/* Row 2 — synthèse + actions (desktop) */}
          <div className="flex items-center gap-2 flex-wrap">
            <StatBadge label="Branches" value={String(totals.branchCount)} />
            <StatBadge label="Distance" value={`${totals.totalDistanceNm.toFixed(0)} nm`} />
            <StatBadge label="Temps brut" value={formatDuration(totals.totalRawTimeMin)} />
            {isDesktop && <div className="ml-auto"><PrintJsonActions onDownload={onDownload} /></div>}
          </div>
```

with:

```tsx
          {/* Row 2 — synthèse + actions (desktop) */}
          <div className="flex items-center gap-2 flex-wrap">
            <StatBadge label="Branches" value={String(totals.branchCount)} />
            <StatBadge label="Distance" value={`${totals.totalDistanceNm.toFixed(0)} nm`} />
            <StatBadge label="Temps total" value={formatDuration(totals.totalFlightTimeMin)} />
            <StatBadge label="Autonomie requise" value={formatDuration(totals.totalRequiredEnduranceMin)} />
            {isDesktop && <div className="ml-auto"><PrintJsonActions onDownload={onDownload} /></div>}
          </div>
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/__tests__/components/AppChrome.test.tsx`
Expected: PASS (all tests in the file)

- [ ] **Step 5: Run the full test suite and type-check**

Run: `npx vitest run`
Expected: PASS, no failures.

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/components/AppChrome.tsx src/__tests__/components/AppChrome.test.tsx
git commit -m "$(cat <<'EOF'
feat: show "Temps total" and "Autonomie requise" in dossier header

Replaces the raw-time-only "Temps brut" badge with the real total
flight time across all branches, and adds a new badge summing each
branch's required endurance (flight time + alternate + reserve).
EOF
)"
```

---

## Self-Review Notes

- **Spec coverage:** Périmètre §1 (rename badge to real total time) → Task 2. §2 (new required-endurance badge) → Task 2. Calcul agrégé section → Task 1. "Ce qui n'est pas couvert" items require no tasks (explicitly out of scope). All covered.
- **Placeholder scan:** none found — every step has concrete code/commands.
- **Type consistency:** `DossierTotals` fields (`totalFlightTimeMin`, `totalRequiredEnduranceMin`) defined in Task 1 match the names used in Task 2's JSX and test. `computeBranchFuel`/`DEFAULT_FUEL_INPUTS` import names match `fuelCalc.ts`'s actual exports (verified against source during design).
