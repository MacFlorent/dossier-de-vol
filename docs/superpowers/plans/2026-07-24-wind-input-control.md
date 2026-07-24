# Contrôle de saisie du vent réutilisable — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the duplicated direction/force number-input pairs (in `SegmentCard` and `AerodromeWeatherCard`) with a single reusable `WindInput` control, backed by a shared `Wind` type, plus a `WindDialModal` that lets the user set both values at once by dragging an arrow on a compass rose.

**Architecture:** A `Wind` type (`{ directionDeg, speedKt }`) is introduced in `src/types/index.ts` and threaded through the existing wind-calculation functions (`headwindKt`, `crosswindKt`, `computeSegmentWind`, `solveWindTriangle`). A new pure-math module (`windDial.ts`) converts between pointer position and `Wind`. Two new UI components — `WindDialModal` (SVG compass + pointer-drag arrow, built on the existing `Modal`) and `WindInput` (compact bordered field with two inline number sub-fields + an icon that opens the modal) — are built on top of that math and then swapped into the two existing call sites.

**Tech Stack:** React 19 + TypeScript, Tailwind v4 (CSS custom properties for design tokens), Vitest + Testing Library, native Pointer Events (no gesture library).

## Global Constraints

- No new npm dependency — drag interaction uses native Pointer Events on an inline SVG.
- Compass dial max scale: **30 kt** (distance from center caps at this value); direction/force are free-drag, rounded to the nearest integer only for display/commit — no snapping.
- Arrow is not drawn while `speedKt` rounds to 0.
- Modal has no editable numeric fields — only the drag gesture and a live read-only text readout (e.g. `270° / 18 kt`); precise keyboard entry stays in the compact `WindInput` control.
- Live update: every `pointermove` during drag calls `onChange` immediately — no separate "confirm" step.
- Only use CSS custom properties already defined in `src/index.css` (`--bg-card`, `--bg-inset`, `--border-strong`, `--border`, `--amber`, `--text-1`, `--text-dim`, `--text-muted`) — do not invent new tokens.
- Spec: `docs/superpowers/specs/2026-07-24-wind-input-control-design.md`.

---

### Task 1: `Wind` type + align calc function signatures

**Files:**
- Modify: `src/types/index.ts:98-105` (add `Wind`, retype `FlightSegment.wind`)
- Modify: `src/lib/aviation/coordinates.ts:28-45` (`headwindKt`, `crosswindKt`)
- Modify: `src/lib/aviation/windTriangle.ts` (`solveWindTriangle`, `computeSegmentWind`, `computeSegmentTiming`)
- Test: `src/__tests__/aviation/headwind.test.ts`
- Test: `src/__tests__/aviation/windTriangle.test.ts`

**Interfaces:**
- Produces: `export interface Wind { directionDeg: number; speedKt: number }` in `src/types/index.ts`, importable as `import type { Wind } from '../../types'` (or relative equivalent).
- Produces: `headwindKt(wind: Wind, runwayHeadingMag: number): number`, `crosswindKt(wind: Wind, runwayHeadingMag: number): number` from `src/lib/aviation/coordinates.ts`.
- Produces: `solveWindTriangle(tc: number, tas: number, wind: Wind): WindCorrectionResult`, `computeSegmentWind(headingMag: number, tas: number, wind: Wind): SegmentWindResult` from `src/lib/aviation/windTriangle.ts` (unchanged: `computeSegmentTiming(segment: FlightSegment, tas: number): SegmentTimingResult`).

- [ ] **Step 1: Update the two test files to call the new (not-yet-existing) `Wind`-based signatures**

Replace `src/__tests__/aviation/headwind.test.ts` with:

```ts
import { describe, it, expect } from 'vitest'
import { headwindKt, crosswindKt } from '../../../src/lib/aviation/coordinates'

describe('headwindKt', () => {
  it('full headwind when wind aligns with runway', () => {
    expect(headwindKt({ directionDeg: 270, speedKt: 20 }, 270)).toBe(20)
  })
  it('full tailwind when wind is opposite', () => {
    expect(headwindKt({ directionDeg: 90, speedKt: 20 }, 270)).toBe(-20)
  })
  it('zero component when wind is 90° off', () => {
    expect(headwindKt({ directionDeg: 0, speedKt: 20 }, 270)).toBeCloseTo(0, 0)
  })
  it('partial headwind at 45°', () => {
    expect(headwindKt({ directionDeg: 225, speedKt: 20 }, 270)).toBeCloseTo(14, 0)
  })
  it('wraps correctly across 360°', () => {
    expect(headwindKt({ directionDeg: 350, speedKt: 15 }, 10)).toBeCloseTo(14, 0)
  })
})

describe('crosswindKt', () => {
  it('zero component when wind aligns with runway', () => {
    expect(crosswindKt({ directionDeg: 270, speedKt: 20 }, 270)).toBeCloseTo(0, 0)
  })
  it('full crosswind from the right at 90°', () => {
    expect(crosswindKt({ directionDeg: 0, speedKt: 20 }, 270)).toBeCloseTo(20, 0)
  })
  it('full crosswind from the left at -90°', () => {
    expect(crosswindKt({ directionDeg: 180, speedKt: 20 }, 270)).toBeCloseTo(-20, 0)
  })
  it('partial crosswind at 45°', () => {
    expect(crosswindKt({ directionDeg: 225, speedKt: 20 }, 270)).toBeCloseTo(-14, 0)
  })
})
```

Replace `src/__tests__/aviation/windTriangle.test.ts` with:

```ts
import { solveWindTriangle, computeSegmentWind, computeSegmentTiming } from '../../lib/aviation/windTriangle'
import type { FlightSegment } from '../../types'

function makeSegment(overrides: Partial<FlightSegment> = {}): FlightSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMag: 270, wind: null, ...overrides }
}

describe('solveWindTriangle', () => {
  it('no wind: wca=0, gs=tas, th=tc', () => {
    const r = solveWindTriangle(90, 100, { directionDeg: 0, speedKt: 0 })
    expect(r.wca).toBeCloseTo(0, 5)
    expect(r.gs).toBe(100)
    expect(r.th).toBeCloseTo(90, 0)
  })

  it('direct headwind: gs ≈ tas - windSpeed', () => {
    const r = solveWindTriangle(0, 100, { directionDeg: 0, speedKt: 20 })
    expect(r.gs).toBeCloseTo(80, 0)
    expect(r.wca).toBeCloseTo(0, 1)
  })

  it('direct tailwind: gs ≈ tas + windSpeed', () => {
    const r = solveWindTriangle(0, 100, { directionDeg: 180, speedKt: 20 })
    expect(r.gs).toBeCloseTo(120, 0)
    expect(r.wca).toBeCloseTo(0, 1)
  })

  it('crosswind from right: wca > 0', () => {
    const r = solveWindTriangle(0, 100, { directionDeg: 90, speedKt: 20 })
    expect(r.wca).toBeGreaterThan(0)
  })

  it('wca is negative for wind from left', () => {
    const r = solveWindTriangle(0, 100, { directionDeg: 270, speedKt: 20 })
    expect(r.wca).toBeLessThan(0)
  })
})

describe('computeSegmentWind', () => {
  it('no wind (speed=0): gs=TAS, wca=0', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 0, speedKt: 0 })
    expect(r.gs).toBe(120)
    expect(r.wca).toBe(0)
  })

  it('direct headwind reduces GS', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 270, speedKt: 20 })
    expect(r.gs).toBeCloseTo(100, 1)
    expect(r.wca).toBeCloseTo(0, 1)
  })

  it('direct tailwind increases GS', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 90, speedKt: 20 })
    expect(r.gs).toBeCloseTo(140, 1)
    expect(r.wca).toBeCloseTo(0, 1)
  })

  it('crosswind from right gives positive WCA', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 0, speedKt: 20 })
    expect(r.wca).toBeGreaterThan(0)
  })

  it('crosswind from left gives negative WCA', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 180, speedKt: 20 })
    expect(r.wca).toBeLessThan(0)
  })

  it('GS can be negative with extreme headwind', () => {
    const r = computeSegmentWind(270, 20, { directionDeg: 270, speedKt: 30 })
    expect(r.gs).toBeLessThan(0)
  })

  it('pure crosswind: no headwind component', () => {
    const r = computeSegmentWind(0, 100, { directionDeg: 90, speedKt: 10 })
    expect(r.gs).toBeCloseTo(100, 1)
    expect(r.wca).not.toBe(0)
  })
})

describe('computeSegmentTiming', () => {
  it('no wind: gs=tas, wca=0, timeMin = distanceNm / tas * 60', () => {
    const r = computeSegmentTiming(makeSegment({ distanceNm: 120 }), 120)
    expect(r.gs).toBe(120)
    expect(r.wca).toBe(0)
    expect(r.timeMin).toBeCloseTo(60, 1)
  })

  it('with wind: delegates to computeSegmentWind for gs/wca', () => {
    const seg = makeSegment({ distanceNm: 120, headingMag: 270, wind: { directionDeg: 270, speedKt: 20 } })
    const r = computeSegmentTiming(seg, 120)
    expect(r.gs).toBeCloseTo(100, 1)
    expect(r.timeMin).toBeCloseTo(72, 1)
  })

  it('timeMin is Infinity when gs is exactly 0', () => {
    const seg = makeSegment({ headingMag: 270, wind: { directionDeg: 270, speedKt: 120 } })
    const r = computeSegmentTiming(seg, 120)
    expect(r.gs).toBe(0)
    expect(r.timeMin).toBe(Infinity)
  })
})
```

- [ ] **Step 2: Run the tests to confirm they fail (signature mismatch)**

Run: `npx vitest run src/__tests__/aviation/headwind.test.ts src/__tests__/aviation/windTriangle.test.ts`
Expected: FAIL — TypeScript errors / assertion failures, since `headwindKt`/`crosswindKt`/`solveWindTriangle`/`computeSegmentWind` still take two positional numbers, not a `Wind` object.

- [ ] **Step 3: Add the `Wind` type and retype `FlightSegment.wind`**

In `src/types/index.ts`, immediately before `export type FlightSegmentRole` (currently line 96), add:

```ts
export interface Wind {
  directionDeg: number  // °M, direction d'où vient le vent
  speedKt: number
}

```

Then change line 104 (`wind: { directionDeg: number; speedKt: number } | null`) to:

```ts
  wind: Wind | null              // Direction °M
```

- [ ] **Step 4: Update `coordinates.ts` to take `Wind`**

In `src/lib/aviation/coordinates.ts`, add the import at the top:

```ts
import type { Wind } from '../../types'
```

Replace `headwindKt` and `crosswindKt` (current lines 27-45) with:

```ts
/** Composante de vent face à une piste (kt). Positif = vent de face, négatif = vent de dos. */
export function headwindKt(wind: Wind, runwayHeadingMag: number): number {
  const angle = ((wind.directionDeg - runwayHeadingMag) + 360) % 360
  return Math.round(wind.speedKt * Math.cos(angle * Math.PI / 180))
}

/** Composante de vent traversier par rapport à une piste (kt). Positif = vent de droite, négatif = vent de gauche. */
export function crosswindKt(wind: Wind, runwayHeadingMag: number): number {
  const angle = ((wind.directionDeg - runwayHeadingMag) + 360) % 360
  return Math.round(wind.speedKt * Math.sin(angle * Math.PI / 180))
}
```

- [ ] **Step 5: Update `windTriangle.ts` to take `Wind`**

Replace the full contents of `src/lib/aviation/windTriangle.ts` with:

```ts
import { normAngle } from './coordinates'
import type { FlightSegment, Wind } from '../../types'

export interface WindCorrectionResult {
  wca: number   // wind correction angle (°), positif = droite
  gs: number    // vitesse sol (kt)
  th: number    // cap vrai corrigé (°V)
}

/**
 * Calcule le cap à tenir et la vitesse sol depuis un triangle des vitesses.
 * @param tc   Cap vrai de la route (°V)
 * @param tas  Vitesse air vraie (kt)
 * @param wind Vent vrai (direction d'où il vient en °V, vitesse en kt)
 */
export function solveWindTriangle(
  tc: number,
  tas: number,
  wind: Wind,
): WindCorrectionResult {
  const wd = ((wind.directionDeg - tc + 180) % 360) - 180  // vent relatif à la route
  const wdRad = (wd * Math.PI) / 180

  const sinWca = (wind.speedKt * Math.sin(wdRad)) / tas
  const wca = Math.asin(Math.max(-1, Math.min(1, sinWca))) * (180 / Math.PI)

  const gs = tas * Math.cos(wca * (Math.PI / 180)) - wind.speedKt * Math.cos(wdRad)

  return {
    wca: Math.round(wca * 10) / 10,
    gs: Math.max(1, Math.round(gs)),
    th: normAngle(tc + wca),
  }
}

export interface SegmentWindResult {
  gs: number   // vitesse sol (kt) — peut être négative
  wca: number  // angle de correction vent (°), positif = à droite
}

/**
 * Calcule GS et WCA pour un segment depuis le cap magnétique et le vent magnétique.
 * Tous les angles en °M. GS non bornée (une GS négative signale une erreur de saisie).
 */
export function computeSegmentWind(
  headingMag: number,
  tas: number,
  wind: Wind,
): SegmentWindResult {
  if (wind.speedKt === 0) return { gs: tas, wca: 0 }
  const angleRad = ((wind.directionDeg - headingMag) * Math.PI) / 180
  const headwindComponent = wind.speedKt * Math.cos(angleRad)
  const gs = tas - headwindComponent
  const sinWca = (wind.speedKt * Math.sin(angleRad)) / tas
  const wca = Math.asin(Math.max(-1, Math.min(1, sinWca))) * (180 / Math.PI)
  return {
    gs: Math.round(gs * 10) / 10,
    wca: Math.round(wca * 10) / 10,
  }
}

export interface SegmentTimingResult {
  gs: number    // vitesse sol (kt)
  wca: number   // angle de correction vent (°)
  timeMin: number  // durée du segment (min), Infinity si gs = 0
}

/**
 * Calcule GS, WCA et durée pour un segment depuis son cap/distance et le vent saisi.
 * Ne dépend d'aucune donnée carburant — utilisable sans FuelInputs/CruiseRegime.
 */
export function computeSegmentTiming(segment: FlightSegment, tas: number): SegmentTimingResult {
  let gs = tas
  let wca = 0
  if (segment.wind) {
    const r = computeSegmentWind(segment.headingMag, tas, segment.wind)
    gs = r.gs
    wca = r.wca
  }
  const timeMin = gs !== 0 ? (segment.distanceNm / gs) * 60 : Infinity
  return { gs, wca, timeMin }
}
```

- [ ] **Step 6: Run the tests to confirm they pass**

Run: `npx vitest run src/__tests__/aviation/headwind.test.ts src/__tests__/aviation/windTriangle.test.ts`
Expected: PASS (24 tests: 9 in `headwind.test.ts`, 15 in `windTriangle.test.ts` — counts per the files above)

- [ ] **Step 7: Type-check the whole project**

Run: `npx tsc -b`
Expected: FAILS — `AerodromeWeatherCard.tsx`, `AerodromeTerrainCard.tsx` still call `headwindKt`/`crosswindKt` with two positional numbers, and `PerfPanel.tsx`/tests still use `windDirDeg`/`windSpeedKt`. This is expected; those call sites are fixed in Task 6. Confirm the errors are ONLY in those files (not in `windTriangle.ts`/`coordinates.ts`/`types/index.ts` themselves), which tells you Steps 3-5 are internally correct.

- [ ] **Step 8: Commit**

```bash
git add src/types/index.ts src/lib/aviation/coordinates.ts src/lib/aviation/windTriangle.ts src/__tests__/aviation/headwind.test.ts src/__tests__/aviation/windTriangle.test.ts
git commit -m "refactor: introduce shared Wind type, align wind calc signatures"
```

---

### Task 2: `windDial.ts` — pointer ↔ wind math

**Files:**
- Create: `src/lib/aviation/windDial.ts`
- Test: `src/__tests__/aviation/windDial.test.ts`

**Interfaces:**
- Consumes: `Wind` from `src/types/index.ts` (Task 1).
- Produces: `pointToWind(dx: number, dy: number, radiusPx: number, maxSpeedKt: number): Wind` and `windToPoint(wind: Wind, radiusPx: number, maxSpeedKt: number): { x: number; y: number }`, both from `src/lib/aviation/windDial.ts`. Consumed by `WindDialModal` in Task 3.

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/aviation/windDial.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { pointToWind, windToPoint } from '../../lib/aviation/windDial'

describe('pointToWind', () => {
  it('maps a point straight up to due north at max speed', () => {
    expect(pointToWind(0, -80, 80, 30)).toEqual({ directionDeg: 0, speedKt: 30 })
  })

  it('maps a point to the right to due east', () => {
    expect(pointToWind(80, 0, 80, 30)).toEqual({ directionDeg: 90, speedKt: 30 })
  })

  it('maps a point straight down to due south', () => {
    expect(pointToWind(0, 80, 80, 30)).toEqual({ directionDeg: 180, speedKt: 30 })
  })

  it('maps a point to the left to due west', () => {
    expect(pointToWind(-80, 0, 80, 30)).toEqual({ directionDeg: 270, speedKt: 30 })
  })

  it('scales distance to speed proportionally', () => {
    expect(pointToWind(0, -40, 80, 30).speedKt).toBe(15)
  })

  it('caps speed at maxSpeedKt when the point is beyond the radius', () => {
    expect(pointToWind(0, -500, 80, 30).speedKt).toBe(30)
  })

  it('returns speedKt 0 at the exact center regardless of direction', () => {
    expect(pointToWind(0, 0, 80, 30).speedKt).toBe(0)
  })
})

describe('windToPoint', () => {
  it('is the inverse of pointToWind for due north at max speed', () => {
    const point = windToPoint({ directionDeg: 0, speedKt: 30 }, 80, 30)
    expect(point.x).toBeCloseTo(0, 5)
    expect(point.y).toBeCloseTo(-80, 5)
  })

  it('is the inverse of pointToWind for due east at half speed', () => {
    const point = windToPoint({ directionDeg: 90, speedKt: 15 }, 80, 30)
    expect(point.x).toBeCloseTo(40, 5)
    expect(point.y).toBeCloseTo(0, 5)
  })

  it('caps distance at radiusPx when speedKt exceeds maxSpeedKt', () => {
    const point = windToPoint({ directionDeg: 90, speedKt: 999 }, 80, 30)
    expect(point.x).toBeCloseTo(80, 5)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/aviation/windDial.test.ts`
Expected: FAIL with "Failed to resolve import ../../lib/aviation/windDial" (module doesn't exist yet)

- [ ] **Step 3: Write the implementation**

Create `src/lib/aviation/windDial.ts`:

```ts
import type { Wind } from '../../types'

/**
 * Convertit un déplacement pointeur (relatif au centre du cadran) en Wind.
 * 0° = nord (haut), sens horaire. La distance est plafonnée à radiusPx.
 */
export function pointToWind(dx: number, dy: number, radiusPx: number, maxSpeedKt: number): Wind {
  const distance = Math.min(Math.sqrt(dx * dx + dy * dy), radiusPx)
  const angle = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360
  const speedKt = Math.round((distance / radiusPx) * maxSpeedKt)
  return { directionDeg: Math.round(angle), speedKt }
}

/** Inverse de pointToWind : position (x, y) relative au centre du cadran pour un Wind donné. */
export function windToPoint(wind: Wind, radiusPx: number, maxSpeedKt: number): { x: number; y: number } {
  const distance = (Math.min(wind.speedKt, maxSpeedKt) / maxSpeedKt) * radiusPx
  const angleRad = (wind.directionDeg * Math.PI) / 180
  return {
    x: Math.sin(angleRad) * distance,
    y: -Math.cos(angleRad) * distance,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/aviation/windDial.test.ts`
Expected: PASS (10 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/aviation/windDial.ts src/__tests__/aviation/windDial.test.ts
git commit -m "feat: add pointToWind/windToPoint pure math for the wind dial"
```

---

### Task 3: `WindDialModal` component

**Files:**
- Create: `src/components/ui/WindDialModal.tsx`
- Test: `src/__tests__/components/WindDialModal.test.tsx`

**Interfaces:**
- Consumes: `Modal` from `./Modal` (existing: `{ open: boolean; onClose: () => void; title: string; children: ReactNode }`); `pointToWind`/`windToPoint` from `../../lib/aviation/windDial` (Task 2); `Wind` from `../../types` (Task 1).
- Produces: `WindDialModal({ open, onClose, value, onChange }: { open: boolean; onClose: () => void; value: Wind | null; onChange: (wind: Wind) => void })`, a named export from `src/components/ui/WindDialModal.tsx`. Consumed by `WindInput` in Task 4.

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/components/WindDialModal.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import { WindDialModal } from '../../components/ui/WindDialModal'

function stubRect(svg: Element) {
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON() { return {} },
  })
}

describe('WindDialModal', () => {
  it('does not render an arrow when value is null', () => {
    const { container } = render(<WindDialModal open value={null} onChange={vi.fn()} onClose={vi.fn()} />)
    expect(container.querySelector('line[data-testid="wind-arrow"]')).not.toBeInTheDocument()
  })

  it('does not render an arrow when speedKt is 0', () => {
    const { container } = render(
      <WindDialModal open value={{ directionDeg: 90, speedKt: 0 }} onChange={vi.fn()} onClose={vi.fn()} />
    )
    expect(container.querySelector('line[data-testid="wind-arrow"]')).not.toBeInTheDocument()
  })

  it('renders an arrow when speedKt is greater than 0', () => {
    const { container } = render(
      <WindDialModal open value={{ directionDeg: 90, speedKt: 15 }} onChange={vi.fn()} onClose={vi.fn()} />
    )
    expect(container.querySelector('line[data-testid="wind-arrow"]')).toBeInTheDocument()
  })

  it('calls onChange with the wind computed from the pointerdown position', () => {
    const onChange = vi.fn()
    const { container } = render(<WindDialModal open value={null} onChange={onChange} onClose={vi.fn()} />)
    const svg = container.querySelector('svg')!
    stubRect(svg)
    fireEvent.pointerDown(svg, { clientX: 180, clientY: 100, buttons: 1 })
    // center (100,100), dx=80, dy=0 → due east, at the 80px radius (max 30kt)
    expect(onChange).toHaveBeenCalledWith({ directionDeg: 90, speedKt: 30 })
  })

  it('keeps calling onChange on pointermove while dragging', () => {
    const onChange = vi.fn()
    const { container } = render(<WindDialModal open value={null} onChange={onChange} onClose={vi.fn()} />)
    const svg = container.querySelector('svg')!
    stubRect(svg)
    fireEvent.pointerDown(svg, { clientX: 100, clientY: 100, buttons: 1 })
    fireEvent.pointerMove(svg, { clientX: 100, clientY: 20, buttons: 1 })
    // dx=0, dy=-80 → due north
    expect(onChange).toHaveBeenLastCalledWith({ directionDeg: 0, speedKt: 30 })
  })

  it('ignores pointermove when no button is pressed', () => {
    const onChange = vi.fn()
    const { container } = render(<WindDialModal open value={null} onChange={onChange} onClose={vi.fn()} />)
    const svg = container.querySelector('svg')!
    stubRect(svg)
    fireEvent.pointerMove(svg, { clientX: 100, clientY: 20, buttons: 0 })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows the title "Vent"', () => {
    const { getByRole } = render(<WindDialModal open value={null} onChange={vi.fn()} onClose={vi.fn()} />)
    expect(getByRole('heading', { name: 'Vent' })).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/WindDialModal.test.tsx`
Expected: FAIL with "Failed to resolve import ../../components/ui/WindDialModal" (module doesn't exist yet)

- [ ] **Step 3: Write the implementation**

Create `src/components/ui/WindDialModal.tsx`:

```tsx
import { useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { Wind } from '../../types'
import { pointToWind, windToPoint } from '../../lib/aviation/windDial'
import { Modal } from './Modal'

const RADIUS_PX = 80
const MAX_SPEED_KT = 30
const CENTER = 100
const TICK_DEGREES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]
const CARDINALS: [string, number][] = [['N', 0], ['E', 90], ['S', 180], ['W', 270]]

interface WindDialModalProps {
  open: boolean
  onClose: () => void
  value: Wind | null
  onChange: (wind: Wind) => void
}

export function WindDialModal({ open, onClose, value, onChange }: WindDialModalProps) {
  const svgRef = useRef<SVGSVGElement>(null)

  const updateFromPointer = (e: { clientX: number; clientY: number }) => {
    const rect = svgRef.current!.getBoundingClientRect()
    const dx = e.clientX - (rect.left + rect.width / 2)
    const dy = e.clientY - (rect.top + rect.height / 2)
    onChange(pointToWind(dx, dy, RADIUS_PX, MAX_SPEED_KT))
  }

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    // jsdom does not implement pointer capture — guard so tests don't throw.
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    updateFromPointer(e)
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.buttons !== 1) return
    updateFromPointer(e)
  }

  const showArrow = value !== null && value.speedKt > 0
  const base = showArrow ? windToPoint(value, RADIUS_PX, MAX_SPEED_KT) : { x: 0, y: 0 }

  return (
    <Modal open={open} onClose={onClose} title="Vent">
      <div className="flex flex-col items-center gap-3">
        <p className="text-sm font-mono text-[var(--text-1)]">
          {value ? `${value.directionDeg}° / ${value.speedKt} kt` : '— / — kt'}
        </p>
        <svg
          ref={svgRef}
          width={200}
          height={200}
          viewBox="0 0 200 200"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          className="touch-none cursor-pointer"
        >
          <circle cx={CENTER} cy={CENTER} r={RADIUS_PX} fill="var(--bg-inset)" stroke="var(--border-strong)" />
          {TICK_DEGREES.map(deg => {
            const rad = (deg * Math.PI) / 180
            const x1 = CENTER + Math.sin(rad) * (RADIUS_PX - 6)
            const y1 = CENTER - Math.cos(rad) * (RADIUS_PX - 6)
            const x2 = CENTER + Math.sin(rad) * RADIUS_PX
            const y2 = CENTER - Math.cos(rad) * RADIUS_PX
            return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--border-strong)" />
          })}
          {CARDINALS.map(([label, deg]) => {
            const rad = (deg * Math.PI) / 180
            const x = CENTER + Math.sin(rad) * (RADIUS_PX + 12)
            const y = CENTER - Math.cos(rad) * (RADIUS_PX + 12)
            return (
              <text key={label} x={x} y={y} textAnchor="middle" dominantBaseline="middle"
                fontSize="11" fill="var(--text-dim)">
                {label}
              </text>
            )
          })}
          {showArrow && (
            <line
              data-testid="wind-arrow"
              x1={CENTER + base.x} y1={CENTER + base.y}
              x2={CENTER} y2={CENTER}
              stroke="var(--amber)" strokeWidth={3} strokeLinecap="round"
              markerEnd="url(#wind-arrowhead)"
            />
          )}
          <defs>
            <marker id="wind-arrowhead" markerWidth={8} markerHeight={8} refX={4} refY={4} orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="var(--amber)" />
            </marker>
          </defs>
        </svg>
      </div>
    </Modal>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/WindDialModal.test.tsx`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/WindDialModal.tsx src/__tests__/components/WindDialModal.test.tsx
git commit -m "feat: add WindDialModal — drag-arrow compass for wind entry"
```

---

### Task 4: `WindInput` component (+ `CompassIcon`)

**Files:**
- Modify: `src/components/ui/icons.tsx` (add `CompassIcon`)
- Modify: `src/__tests__/components/icons.test.tsx` (cover `CompassIcon`)
- Create: `src/components/ui/WindInput.tsx`
- Test: `src/__tests__/components/WindInput.test.tsx`

**Interfaces:**
- Consumes: `WindDialModal` from `./WindDialModal` (Task 3); `Wind` from `../../types` (Task 1); new `CompassIcon` from `./icons`.
- Produces: `WindInput({ label, value, onChange }: { label?: string; value: Wind | null; onChange: (wind: Wind | null) => void })`, a named export from `src/components/ui/WindInput.tsx`. Consumed by `SegmentCard` (Task 5) and `AerodromeWeatherCard` (Task 6). The two number sub-fields have `aria-label="Direction du vent (°M)"` and `aria-label="Force du vent (kt)"`; the icon button has `aria-label="Régler le vent avec le cadran"`.

- [ ] **Step 1: Add `CompassIcon` test to the existing icons test file**

In `src/__tests__/components/icons.test.tsx`, update the import and the `it.each` table:

```tsx
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { PrintIcon, DownloadIcon, MapPinIcon, TrashIcon, CloseIcon, ChevronIcon, CompassIcon } from '../../components/ui/icons'

describe('icons', () => {
  it.each([
    ['PrintIcon', PrintIcon],
    ['DownloadIcon', DownloadIcon],
    ['MapPinIcon', MapPinIcon],
    ['TrashIcon', TrashIcon],
    ['CloseIcon', CloseIcon],
    ['ChevronIcon', ChevronIcon],
    ['CompassIcon', CompassIcon],
  ])('%s renders an aria-hidden svg', (_name, Icon) => {
    const { container } = render(<Icon />)
    const svg = container.querySelector('svg')
    expect(svg).toBeInTheDocument()
    expect(svg).toHaveAttribute('aria-hidden', 'true')
  })

  it('ChevronIcon rotates 180deg when direction is "up"', () => {
    const { container } = render(<ChevronIcon direction="up" />)
    expect(container.querySelector('svg')).toHaveStyle({ transform: 'rotate(180deg)' })
  })

  it('ChevronIcon does not rotate when direction is "down" (default)', () => {
    const { container } = render(<ChevronIcon />)
    expect(container.querySelector('svg')).not.toHaveStyle({ transform: 'rotate(180deg)' })
  })
})
```

- [ ] **Step 2: Write the failing `WindInput` test**

Create `src/__tests__/components/WindInput.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WindInput } from '../../components/ui/WindInput'

describe('WindInput', () => {
  it('shows empty fields when value is null', () => {
    render(<WindInput value={null} onChange={vi.fn()} />)
    expect(screen.getByLabelText(/direction du vent/i)).toHaveValue(null)
    expect(screen.getByLabelText(/force du vent/i)).toHaveValue(null)
  })

  it('shows the current direction and speed', () => {
    render(<WindInput value={{ directionDeg: 270, speedKt: 15 }} onChange={vi.fn()} />)
    expect(screen.getByLabelText(/direction du vent/i)).toHaveValue(270)
    expect(screen.getByLabelText(/force du vent/i)).toHaveValue(15)
  })

  it('does not call onChange while only one of the two fields has a value', () => {
    const onChange = vi.fn()
    render(<WindInput value={null} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '270' } })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('calls onChange with a complete Wind once both fields have a value', () => {
    const onChange = vi.fn()
    render(<WindInput value={null} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '270' } })
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '15' } })
    expect(onChange).toHaveBeenCalledWith({ directionDeg: 270, speedKt: 15 })
  })

  it('calls onChange(null) once both fields are cleared', () => {
    const onChange = vi.fn()
    render(<WindInput value={{ directionDeg: 270, speedKt: 15 }} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/direction du vent/i), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '' } })
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('opens the wind dial modal when the icon button is clicked', async () => {
    render(<WindInput value={null} onChange={vi.fn()} />)
    await userEvent.click(screen.getByLabelText(/régler le vent avec le cadran/i))
    expect(screen.getByRole('heading', { name: 'Vent' })).toBeInTheDocument()
  })

  it('uses a custom label when provided', () => {
    render(<WindInput label="Vent réel" value={null} onChange={vi.fn()} />)
    expect(screen.getByText('Vent réel')).toBeInTheDocument()
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/components/icons.test.tsx src/__tests__/components/WindInput.test.tsx`
Expected: FAIL — `icons.test.tsx` fails because `CompassIcon` isn't exported yet; `WindInput.test.tsx` fails because the module doesn't exist yet.

- [ ] **Step 4: Add `CompassIcon` to `icons.tsx`**

In `src/components/ui/icons.tsx`, append after `ChevronIcon`:

```tsx

export function CompassIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
    </svg>
  )
}
```

- [ ] **Step 5: Write the `WindInput` implementation**

Create `src/components/ui/WindInput.tsx`:

```tsx
import { useEffect, useState } from 'react'
import type { Wind } from '../../types'
import { WindDialModal } from './WindDialModal'
import { CompassIcon } from './icons'

interface WindInputProps {
  label?: string
  value: Wind | null
  onChange: (wind: Wind | null) => void
}

export function WindInput({ label = 'Vent', value, onChange }: WindInputProps) {
  const [dirText, setDirText] = useState(value?.directionDeg?.toString() ?? '')
  const [speedText, setSpeedText] = useState(value?.speedKt?.toString() ?? '')
  const [dialOpen, setDialOpen] = useState(false)

  useEffect(() => {
    setDirText(value?.directionDeg?.toString() ?? '')
    setSpeedText(value?.speedKt?.toString() ?? '')
  }, [value])

  const commit = (nextDirText: string, nextSpeedText: string) => {
    if (nextDirText === '' && nextSpeedText === '') {
      onChange(null)
      return
    }
    if (nextDirText === '' || nextSpeedText === '') return
    const directionDeg = Number(nextDirText)
    const speedKt = Number(nextSpeedText)
    if (Number.isNaN(directionDeg) || Number.isNaN(speedKt)) return
    onChange({ directionDeg, speedKt })
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">{label}</label>
      <div className="flex items-center gap-1 px-3 py-2 rounded-md bg-[var(--bg-card)] border border-[var(--border-strong)] focus-within:border-[var(--amber)] focus-within:ring-1 focus-within:ring-[var(--amber)]">
        <input
          aria-label="Direction du vent (°M)"
          type="number"
          value={dirText}
          placeholder="—"
          onChange={e => { setDirText(e.target.value); commit(e.target.value, speedText) }}
          className="w-14 bg-transparent text-sm font-mono text-[var(--text-1)] focus:outline-none"
        />
        <span className="text-[var(--text-dim)]">/</span>
        <input
          aria-label="Force du vent (kt)"
          type="number"
          value={speedText}
          placeholder="0"
          onChange={e => { setSpeedText(e.target.value); commit(dirText, e.target.value) }}
          className="w-14 bg-transparent text-sm font-mono text-[var(--text-1)] focus:outline-none"
        />
        <span className="text-xs text-[var(--text-dim)]">kt</span>
        <button
          type="button"
          aria-label="Régler le vent avec le cadran"
          onClick={() => setDialOpen(true)}
          className="ml-auto text-[var(--text-dim)] hover:text-[var(--amber)]"
        >
          <CompassIcon />
        </button>
      </div>
      <WindDialModal open={dialOpen} onClose={() => setDialOpen(false)} value={value} onChange={onChange} />
    </div>
  )
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/components/icons.test.tsx src/__tests__/components/WindInput.test.tsx`
Expected: PASS (9 tests in `icons.test.tsx`, 7 in `WindInput.test.tsx`)

- [ ] **Step 7: Commit**

```bash
git add src/components/ui/icons.tsx src/components/ui/WindInput.tsx src/__tests__/components/icons.test.tsx src/__tests__/components/WindInput.test.tsx
git commit -m "feat: add WindInput — compact direction/force control with dial trigger"
```

---

### Task 5: Integrate `WindInput` into `SegmentCard`

**Files:**
- Modify: `src/components/ui/SegmentCard.tsx:66-78`
- Test: `src/__tests__/components/SegmentCard.test.tsx:17-23`

**Interfaces:**
- Consumes: `WindInput` from `./WindInput` (Task 4).

- [ ] **Step 1: Update the failing assertion in the existing test**

In `src/__tests__/components/SegmentCard.test.tsx`, replace the `'renders distance, heading and wind inputs'` test (currently lines 17-23) with:

```tsx
  it('renders distance, heading and wind inputs', () => {
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={vi.fn()} />)
    expect(screen.getByLabelText(/Dist \(nm\)/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Cap°M/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/direction du vent/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/force du vent/i)).toBeInTheDocument()
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/SegmentCard.test.tsx`
Expected: FAIL on `'renders distance, heading and wind inputs'` — no element with label matching `/direction du vent/i` yet (the two old `Input` fields are still labeled "Vent °M"/"Force kt").

- [ ] **Step 3: Replace the two wind `Input` fields with `WindInput`**

In `src/components/ui/SegmentCard.tsx`, add the import:

```tsx
import { WindInput } from './WindInput'
```

Replace the grid block (currently lines 66-78):

```tsx
          <div className="grid grid-cols-2 gap-2 mb-2" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            <Input label="Dist (nm)" type="number" value={segment.distanceNm ?? ''}
              onChange={e => onChange({ ...segment, distanceNm: Number(e.target.value) })} />
            <Input label="Cap°M" type="number" value={segment.headingMag ?? ''}
              onChange={e => onChange({ ...segment, headingMag: Number(e.target.value) })} />
            <WindInput value={segment.wind} onChange={wind => onChange({ ...segment, wind })} />
          </div>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/components/SegmentCard.test.tsx`
Expected: PASS (all tests in the file)

- [ ] **Step 5: Type-check the project**

Run: `npx tsc -b`
Expected: Errors remaining only in `AerodromeWeatherCard.tsx`, `AerodromeTerrainCard.tsx`, `PerfPanel.tsx`, and their test files (fixed in Task 6).

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/SegmentCard.tsx src/__tests__/components/SegmentCard.test.tsx
git commit -m "refactor: use WindInput in SegmentCard"
```

---

### Task 6: Migrate `TerrainPerfInputs` to `wind: Wind | null`; integrate `WindInput` into `AerodromeWeatherCard`

**Files:**
- Modify: `src/types/index.ts:139-150` (`TerrainPerfInputs`)
- Modify: `src/features/perf/PerfPanel.tsx:16` (`DEFAULT_PERF`)
- Modify: `src/features/perf/AerodromeTerrainCard.tsx:18-25,44-46`
- Modify: `src/features/perf/AerodromeWeatherCard.tsx`
- Test: `src/__tests__/perf/AerodromeTerrainCard.test.tsx`
- Test: `src/__tests__/perf/AerodromeWeatherCard.test.tsx`

**Interfaces:**
- Consumes: `WindInput` from `../../components/ui/WindInput` (Task 4); `headwindKt`/`crosswindKt` now taking `Wind` (Task 1).

- [ ] **Step 1: Update the two test files' `makeInputs` factories and wind-related assertions**

In `src/__tests__/perf/AerodromeTerrainCard.test.tsx`, update `makeInputs` and the wind test:

```tsx
function makeInputs(overrides: Partial<TerrainPerfInputs> = {}): TerrainPerfInputs {
  return { surface: 'hard', windKt: 0, wind: null, ...overrides }
}
```

```tsx
  it('shows headwind and crosswind components on each runway button once wind is set', () => {
    render(
      <AerodromeTerrainCard {...baseProps} runways={runways}
        inputs={makeInputs({ wind: { directionDeg: 270, speedKt: 20 } })}
        onUpdate={vi.fn()} onEditReferential={vi.fn()} />
    )
    expect(screen.getByText(/27.*270°.*\+20kt face.*0kt trav\./)).toBeInTheDocument()
  })
```

In `src/__tests__/perf/AerodromeWeatherCard.test.tsx`, update `makeInputs` and the two wind-input tests:

```tsx
function makeInputs(overrides: Partial<TerrainPerfInputs> = {}): TerrainPerfInputs {
  return { surface: 'hard', windKt: 0, wind: null, ...overrides }
}
```

```tsx
  it('auto-selects the best-headwind runway once both direction and speed are known', () => {
    const onUpdate = vi.fn()
    render(
      <AerodromeWeatherCard {...baseProps} runways={runways}
        inputs={makeInputs({ wind: { directionDeg: 270, speedKt: 0 } })}
        onUpdate={onUpdate} />
    )
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '20' } })
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ selectedRunway: '27', windKt: 20, surface: 'hard', toda: 900, lda: 850 }))
  })

  it('does not re-select a runway once one was chosen manually, even if wind changes', async () => {
    const onUpdate = vi.fn()
    render(
      <AerodromeWeatherCard {...baseProps} runways={runways}
        inputs={makeInputs({ selectedRunway: '09', wind: { directionDeg: 270, speedKt: 20 } })}
        onUpdate={onUpdate} />
    )
    const speedInput = screen.getByLabelText(/force du vent/i)
    await userEvent.clear(speedInput)
    await userEvent.type(speedInput, '5')
    for (const call of onUpdate.mock.calls) {
      expect(call[0].selectedRunway).toBeUndefined()
    }
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/perf/AerodromeTerrainCard.test.tsx src/__tests__/perf/AerodromeWeatherCard.test.tsx`
Expected: FAIL — `wind` doesn't exist on `TerrainPerfInputs` yet (type error), and no element labeled `/force du vent/i` exists yet in `AerodromeWeatherCard` (still the old separate `Input` fields).

- [ ] **Step 3: Migrate the `TerrainPerfInputs` type**

In `src/types/index.ts`, replace lines 139-150 with:

```ts
export interface TerrainPerfInputs {
  surface: 'hard' | 'grass'
  windKt: number    // kt positif = face, négatif = arrière
  toda?: number     // m disponible (optionnel, pour validation)
  lda?: number      // m disponible (optionnel, pour validation)
  wind: Wind | null        // vent réel saisi (direction magnétique + vitesse)
  selectedRunway?: string  // piste active choisie (auto ou manuelle)
  elevation?: number       // élévation terrain saisie (survit au changement d'onglet)
  qnh?: number             // QNH saisi
  temp?: number            // température saisie
}
```

- [ ] **Step 4: Fix `PerfPanel.tsx`'s default value**

In `src/features/perf/PerfPanel.tsx:16`, change:

```ts
const DEFAULT_PERF: TerrainPerfInputs = { surface: 'hard', windKt: 0, toda: undefined, lda: undefined }
```

to:

```ts
const DEFAULT_PERF: TerrainPerfInputs = { surface: 'hard', windKt: 0, toda: undefined, lda: undefined, wind: null }
```

- [ ] **Step 5: Fix `AerodromeTerrainCard.tsx`**

Replace `handleRunwaySelect` (currently lines 18-25):

```tsx
  const handleRunwaySelect = (ident: string) => {
    const rwy = runways.find(r => r.ident === ident)
    if (!rwy) return
    const wkt = inputs.wind ? headwindKt(inputs.wind, rwy.headingMag) : inputs.windKt
    onUpdate({ selectedRunway: ident, windKt: wkt, surface: rwy.surface, toda: rwy.toda, lda: rwy.lda })
  }
```

Replace the `hw`/`xw` computation (currently lines 44-46):

```tsx
              const hw = inputs.wind ? headwindKt(inputs.wind, rwy.headingMag) : 0
              const xw = inputs.wind ? crosswindKt(inputs.wind, rwy.headingMag) : 0
```

- [ ] **Step 6: Fix `AerodromeWeatherCard.tsx`**

Replace the full contents of `src/features/perf/AerodromeWeatherCard.tsx` with:

```tsx
import type { RunwayInfo, TerrainPerfInputs, Wind } from '../../types'
import { headwindKt } from '../../lib/aviation/coordinates'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { WindInput } from '../../components/ui/WindInput'

interface Props {
  runways: RunwayInfo[]
  inputs: TerrainPerfInputs
  qnh: number
  temp: number
  pa: number
  da: number
  onUpdate: (changes: Partial<TerrainPerfInputs>) => void
}

function bestRunway(runways: RunwayInfo[], wind: Wind): RunwayInfo {
  return runways.reduce((best, r) =>
    headwindKt(wind, r.headingMag) > headwindKt(wind, best.headingMag) ? r : best
  )
}

export function AerodromeWeatherCard({ runways, inputs, qnh, temp, pa, da, onUpdate }: Props) {
  const updateWind = (wind: Wind | null) => {
    if (wind && !inputs.selectedRunway && runways.length > 0) {
      const rwy = bestRunway(runways, wind)
      onUpdate({
        wind,
        selectedRunway: rwy.ident,
        windKt: headwindKt(wind, rwy.headingMag),
        surface: rwy.surface,
        toda: rwy.toda,
        lda: rwy.lda,
      })
      return
    }
    onUpdate({ wind })
  }

  return (
    <Card padding="md">
      <h2 className="text-sm font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-4">Conditions</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3">
          <p className="text-xs text-[var(--text-dim)] uppercase tracking-wider">Météo</p>
          <div className="grid grid-cols-2 gap-2">
            <Input label="QNH (hPa)" type="number" value={qnh === 0 ? '' : qnh} placeholder="0"
              onChange={e => onUpdate({ qnh: e.target.value === '' ? 0 : Number(e.target.value) })} />
            <Input label="Temp (°C)" type="number" value={temp === 0 ? '' : temp} placeholder="0"
              onChange={e => onUpdate({ temp: e.target.value === '' ? 0 : Number(e.target.value) })} />
          </div>
          <dl className="text-xs text-[var(--text-dim)] flex gap-4">
            <div className="flex gap-1"><dt>Alt pression</dt><dd className="font-mono text-[var(--text-1)]">{Math.round(pa)} ft</dd></div>
            <div className="flex gap-1"><dt>Alt densité</dt><dd className="font-mono text-[var(--text-1)]">{Math.round(da)} ft</dd></div>
          </dl>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-[var(--text-dim)] uppercase tracking-wider">Vent réel</p>
          <WindInput value={inputs.wind} onChange={updateWind} />
          {runways.length === 0 && (
            <Input label="Vent (kt) — manuel" type="number" value={inputs.windKt === 0 ? '' : inputs.windKt} placeholder="0"
              hint="+face / −arrière"
              onChange={e => onUpdate({ windKt: e.target.value === '' ? 0 : Number(e.target.value) })} />
          )}
        </div>
      </div>
    </Card>
  )
}
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/perf/AerodromeTerrainCard.test.tsx src/__tests__/perf/AerodromeWeatherCard.test.tsx`
Expected: PASS (all tests in both files)

- [ ] **Step 8: Type-check and run the full test suite**

Run: `npx tsc -b`
Expected: PASS, no errors anywhere.

Run: `npx vitest run`
Expected: PASS, all tests in the project green.

- [ ] **Step 9: Commit**

```bash
git add src/types/index.ts src/features/perf/PerfPanel.tsx src/features/perf/AerodromeTerrainCard.tsx src/features/perf/AerodromeWeatherCard.tsx src/__tests__/perf/AerodromeTerrainCard.test.tsx src/__tests__/perf/AerodromeWeatherCard.test.tsx
git commit -m "refactor: migrate TerrainPerfInputs to wind: Wind | null, use WindInput in AerodromeWeatherCard"
```
