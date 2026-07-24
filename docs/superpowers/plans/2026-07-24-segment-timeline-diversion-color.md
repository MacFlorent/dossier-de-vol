# Segment Timeline Route Color & Diversion Point Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recolor the segment timeline (points + lines) to a rose-violet "route" color matching the aviation GPS active-course color, add a matching "alt"-colored point for the diversion segment on both the Vols and Carbu pages, make the diversion segment's name non-editable with a formatted label, and apply the same route color to the Leaflet map's route line.

**Architecture:** Extract the existing inline dot/line timeline markup from `SegmentsSection` into a small reusable `TimelineDot` component parameterized by color, so it can be reused for the diversion point on both pages. Add a pure `formatAlternateLabel` helper for the diversion label. Wire both into `BranchesPanel.tsx` (Vols) and `FuelPanel.tsx` (Carbu), plus recolor the Leaflet route polyline in `BranchesPanel.tsx`.

**Tech Stack:** React 19, TypeScript, Tailwind CSS v4 (CSS custom properties in `index.css`), Vitest + React Testing Library, react-leaflet.

## Global Constraints

- New route color: CSS variable `--route: oklch(0.667 0.295 322.15)` (≈ `#D946EF`), added to `src/index.css:18` alongside `--amber`/`--blue`/`--green`/`--red`.
- Diversion point color: reuse the existing `var(--amber)` ("alt" color) — no new variable.
- Diversion label format: `Déroutement planifié {OACI} {nom aérodrome}`, or `Déroutement planifié {OACI}` when the aerodrome name is unknown (custom/free-text aerodrome not in the database).
- `FlightSegment.name` stays in the data model unchanged (still required, still defaulted to `'Déroutement'` by `syncAlternateSegment`) — it is simply no longer displayed/edited for `ALTERNATE` segments.
- Leaflet route polyline color changes from `#c1652f` to a hex constant matching `--route` (`#D946EF`); the `ALTERNATE` marker keeps `#c1652f` (already a close hex match for `--amber`); `DEP`/`ARR`/`OVERFLY` markers are unchanged.
- No diversion polyline is added to the map — the diversion marker stays an isolated point.

---

## Task 1: `TimelineDot` shared component

**Files:**
- Create: `src/components/ui/TimelineDot.tsx`
- Test: `src/__tests__/components/TimelineDot.test.tsx`

**Interfaces:**
- Produces: `TimelineDot({ color, connected }: { color: string; connected: boolean })` — renders a colored dot (`data-testid="segment-timeline-dot"`), and a colored connecting line below it (`data-testid="segment-timeline-line"`) only when `connected` is `true`. Both dot and line use `color` as inline `backgroundColor`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/__tests__/components/TimelineDot.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TimelineDot } from '../../components/ui/TimelineDot'

describe('TimelineDot', () => {
  it('renders a dot with the given color', () => {
    render(<TimelineDot color="var(--route)" connected={false} />)
    expect(screen.getByTestId('segment-timeline-dot')).toHaveStyle({ backgroundColor: 'var(--route)' })
  })

  it('does not render a connecting line when not connected', () => {
    render(<TimelineDot color="var(--route)" connected={false} />)
    expect(screen.queryByTestId('segment-timeline-line')).not.toBeInTheDocument()
  })

  it('renders a connecting line with the same color when connected', () => {
    render(<TimelineDot color="var(--amber)" connected={true} />)
    expect(screen.getByTestId('segment-timeline-line')).toHaveStyle({ backgroundColor: 'var(--amber)' })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/TimelineDot.test.tsx`
Expected: FAIL — cannot find module `../../components/ui/TimelineDot`

- [ ] **Step 3: Write minimal implementation**

```tsx
// src/components/ui/TimelineDot.tsx
interface TimelineDotProps {
  color: string
  connected: boolean
}

export function TimelineDot({ color, connected }: TimelineDotProps) {
  return (
    <div className="flex flex-col items-center pt-2" aria-hidden="true">
      <span data-testid="segment-timeline-dot" className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
      {connected && (
        <span data-testid="segment-timeline-line" className="w-px flex-1 my-0.5" style={{ backgroundColor: color }} />
      )}
    </div>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/TimelineDot.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/TimelineDot.tsx src/__tests__/components/TimelineDot.test.tsx
git commit -m "feat: add shared TimelineDot component for segment timeline"
```

---

## Task 2: Route color for the segment timeline

**Files:**
- Modify: `src/index.css:18` (insert `--route` variable)
- Modify: `src/components/ui/SegmentsSection.tsx:53-74` (use `TimelineDot`, add `connectToAlternate` prop)
- Test: `src/__tests__/components/SegmentsSection.test.tsx` (existing file — add new tests)

**Interfaces:**
- Consumes: `TimelineDot({ color, connected })` from Task 1.
- Produces: `SegmentsSectionProps` gains `connectToAlternate?: boolean` (default `false`). When `true`, the last `ENROUTE` row's `TimelineDot` renders `connected={true}` even though it's the last row, so the line flows into a diversion point rendered by the caller just below.

- [ ] **Step 1: Write the failing tests**

Add to `src/__tests__/components/SegmentsSection.test.tsx`, inside the existing `describe('SegmentsSection', ...)` block (after the last `it(...)`, before the closing `})`):

```tsx
  it('does not render a connecting line under the last dot by default', () => {
    render(<SegmentsSection branch={makeBranch([makeSegment()])} tas={120} onChange={vi.fn()} />)
    expect(screen.queryByTestId('segment-timeline-line')).not.toBeInTheDocument()
  })

  it('renders a connecting line under the last dot when connectToAlternate is true', () => {
    render(<SegmentsSection branch={makeBranch([makeSegment()])} tas={120} onChange={vi.fn()} connectToAlternate />)
    expect(screen.getByTestId('segment-timeline-line')).toBeInTheDocument()
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/components/SegmentsSection.test.tsx`
Expected: FAIL on the new `connectToAlternate` test — no `segment-timeline-line` rendered (prop doesn't exist yet)

- [ ] **Step 3: Add the CSS variable**

In `src/index.css`, insert after line 18 (`--amber: oklch(0.58 0.16 50);`):

```css
  --route: oklch(0.667 0.295 322.15);
```

So the block reads:

```css
  --amber: oklch(0.58 0.16 50);
  --route: oklch(0.667 0.295 322.15);
  --amber-btn: oklch(0.58 0.16 50);
```

- [ ] **Step 4: Update `SegmentsSection.tsx` to use `TimelineDot`**

Replace the full contents of `src/components/ui/SegmentsSection.tsx` with:

```tsx
import type { FlightBranch, FlightSegment } from '../../types'
import { SegmentCard } from './SegmentCard'
import { TimelineDot } from './TimelineDot'
import { Button } from './Button'

interface SegmentsSectionProps {
  branch: FlightBranch
  tas: number
  onChange: (branch: FlightBranch) => void
  connectToAlternate?: boolean
}

export function SegmentsSection({ branch, tas, onChange, connectToAlternate = false }: SegmentsSectionProps) {
  const enrouteSegments = branch.segments.filter(s => s.role === 'ENROUTE')

  const addSegment = () => {
    const newSeg: FlightSegment = {
      id: crypto.randomUUID(), role: 'ENROUTE', name: '',
      distanceNm: 0, headingMag: 0, wind: null,
    }
    const altIdx = branch.segments.findIndex(s => s.role === 'ALTERNATE')
    const segs = [...branch.segments]
    altIdx >= 0 ? segs.splice(altIdx, 0, newSeg) : segs.push(newSeg)
    onChange({ ...branch, segments: segs })
  }

  const removeSegment = (id: string) => {
    const seg = branch.segments.find(s => s.id === id)
    if (!seg || seg.role === 'ALTERNATE') return
    if (enrouteSegments.length <= 1) return
    onChange({ ...branch, segments: branch.segments.filter(s => s.id !== id) })
  }

  const moveSegment = (id: string, dir: -1 | 1) => {
    const idx = enrouteSegments.findIndex(s => s.id === id)
    if (idx < 0) return
    const swap = idx + dir
    if (swap < 0 || swap >= enrouteSegments.length) return
    const segs = [...branch.segments]
    const ai = segs.findIndex(s => s.id === enrouteSegments[idx].id)
    const bi = segs.findIndex(s => s.id === enrouteSegments[swap].id)
    ;[segs[ai], segs[bi]] = [segs[bi], segs[ai]]
    onChange({ ...branch, segments: segs })
  }

  const updateSegment = (seg: FlightSegment) =>
    onChange({ ...branch, segments: branch.segments.map(s => s.id === seg.id ? seg : s) })

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-[var(--text-dim)] uppercase tracking-wider">Segments</p>
        <Button variant="ghost" size="sm" onClick={addSegment}>+ Segment</Button>
      </div>
      {enrouteSegments.map((seg, idx) => (
        <div key={seg.id} className="flex gap-2.5">
          <TimelineDot color="var(--route)" connected={idx < enrouteSegments.length - 1 || connectToAlternate} />
          <div className="flex-1 mb-2.5">
            <SegmentCard
              segment={seg} tas={tas}
              isLastEnroute={enrouteSegments.length === 1}
              onRemove={() => removeSegment(seg.id)}
              onChange={updateSegment}
              onMoveUp={() => moveSegment(seg.id, -1)}
              onMoveDown={() => moveSegment(seg.id, 1)}
              canMoveUp={idx > 0}
              canMoveDown={idx < enrouteSegments.length - 1}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/components/SegmentsSection.test.tsx`
Expected: PASS (all tests, including the two new ones and the pre-existing `renders one timeline dot per ENROUTE segment`)

- [ ] **Step 6: Commit**

```bash
git add src/index.css src/components/ui/SegmentsSection.tsx src/__tests__/components/SegmentsSection.test.tsx
git commit -m "feat: recolor segment timeline to route color, add connectToAlternate"
```

---

## Task 3: `formatAlternateLabel` helper

**Files:**
- Modify: `src/lib/aviation/aerodromeRoles.ts` (append function)
- Test: `src/__tests__/aviation/aerodromeRoles.test.ts` (existing file — add new tests)

**Interfaces:**
- Produces: `formatAlternateLabel(icao: string, aerodromeName?: string): string` — returns `"Déroutement planifié {icao} {aerodromeName}"` if `aerodromeName` is provided, else `"Déroutement planifié {icao}"`.

- [ ] **Step 1: Write the failing tests**

Add to `src/__tests__/aviation/aerodromeRoles.test.ts`, inside `describe('aerodromeRoles', ...)`:

```ts
  it('formats the alternate label with OACI and aerodrome name', () => {
    expect(formatAlternateLabel('LFPO', 'Paris Orly')).toBe('Déroutement planifié LFPO Paris Orly')
  })

  it('formats the alternate label with only OACI when the aerodrome name is unknown', () => {
    expect(formatAlternateLabel('LFOB')).toBe('Déroutement planifié LFOB')
  })
```

Update the import line at the top of the file:

```ts
import { ROLE_LABELS, ROLE_COLORS, ROLE_CYCLE, formatAlternateLabel } from '../../lib/aviation/aerodromeRoles'
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/aviation/aerodromeRoles.test.ts`
Expected: FAIL — `formatAlternateLabel` is not exported

- [ ] **Step 3: Write minimal implementation**

Append to `src/lib/aviation/aerodromeRoles.ts`:

```ts
export function formatAlternateLabel(icao: string, aerodromeName?: string): string {
  return aerodromeName
    ? `Déroutement planifié ${icao} ${aerodromeName}`
    : `Déroutement planifié ${icao}`
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/aviation/aerodromeRoles.test.ts`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/aviation/aerodromeRoles.ts src/__tests__/aviation/aerodromeRoles.test.ts
git commit -m "feat: add formatAlternateLabel helper"
```

---

## Task 4: Non-editable diversion label in `SegmentCard`

**Files:**
- Modify: `src/components/ui/SegmentCard.tsx:23-49`
- Test: `src/__tests__/components/SegmentCard.test.tsx` (existing file — add new tests)

**Interfaces:**
- Consumes: nothing new from other tasks.
- Produces: `SegmentCardProps` gains `alternateLabel?: string`. For `segment.role === 'ALTERNATE'`, the header always renders static text — `alternateLabel ?? segment.name` — instead of the editable `<input>`, in both the collapsed and expanded states. This holds even when `alternateLabel` is not passed, so `ALTERNATE` segments are never editable regardless of whether the caller supplies a computed label.

- [ ] **Step 1: Write the failing tests**

Add to `src/__tests__/components/SegmentCard.test.tsx`, inside `describe('SegmentCard', ...)` (after the existing `'shows an ALT badge and disables remove/move for an ALTERNATE segment'` test):

```tsx
  it('renders the alternate label as static text and hides the name input when alternateLabel is provided', () => {
    render(<SegmentCard segment={makeSegment({ role: 'ALTERNATE', name: 'Déroutement' })} tas={120} isLastEnroute={false}
      onChange={vi.fn()} alternateLabel="Déroutement planifié LFPO Paris Orly" />)
    expect(screen.getByText('Déroutement planifié LFPO Paris Orly')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Nom du segment')).not.toBeInTheDocument()
  })

  it('falls back to the raw segment name when no alternateLabel is provided for an ALTERNATE segment', () => {
    render(<SegmentCard segment={makeSegment({ role: 'ALTERNATE', name: 'Déroutement' })} tas={120} isLastEnroute={false}
      onChange={vi.fn()} />)
    expect(screen.getByText('Déroutement')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Nom du segment')).not.toBeInTheDocument()
  })

  it('shows the alternate label in the collapsed summary', async () => {
    render(<SegmentCard segment={makeSegment({ role: 'ALTERNATE', name: 'Déroutement', distanceNm: 20 })} tas={120} isLastEnroute={false}
      onChange={vi.fn()} alternateLabel="Déroutement planifié LFPO Paris Orly" />)
    await userEvent.click(screen.getByRole('button', { name: /replier segment/i }))
    expect(screen.getByText(/Déroutement planifié LFPO Paris Orly · 20 nm/)).toBeInTheDocument()
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/components/SegmentCard.test.tsx`
Expected: FAIL — the alternate label text isn't rendered (component still shows the editable input for `ALTERNATE` segments)

- [ ] **Step 3: Write minimal implementation**

In `src/components/ui/SegmentCard.tsx`, update the props interface and the header section (lines 11-49):

```tsx
interface SegmentCardProps {
  segment: FlightSegment
  tas: number
  isLastEnroute: boolean
  onChange: (seg: FlightSegment) => void
  onRemove?: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
  canMoveUp?: boolean
  canMoveDown?: boolean
  alternateLabel?: string
}

export function SegmentCard({
  segment, tas, isLastEnroute, onChange, onRemove, onMoveUp, onMoveDown, canMoveUp, canMoveDown, alternateLabel,
}: SegmentCardProps) {
  const [collapsed, setCollapsed] = useState(false)
  const isAlternate = segment.role === 'ALTERNATE'
  const displayName = isAlternate ? (alternateLabel ?? segment.name) : segment.name
  const { gs, wca, timeMin } = computeSegmentTiming(segment, tas)

  return (
    <Card padding="sm" className={isAlternate ? 'border-[var(--amber)]/50 bg-[var(--amber)]/5' : ''}>
      <div className="flex items-center gap-2 mb-2">
        <button
          type="button"
          onClick={() => setCollapsed(c => !c)}
          aria-label={collapsed ? 'Déplier segment' : 'Replier segment'}
          className="text-[var(--text-dim)] hover:text-[var(--text-1)] px-1">
          <ChevronIcon direction={collapsed ? 'up' : 'down'} />
        </button>
        {isAlternate && <Badge variant="warning">ALT</Badge>}
        {collapsed ? (
          <span className="flex-1 text-sm text-[var(--text-1)] truncate">
            {displayName || 'Segment'} · {segment.distanceNm} nm · {gs.toFixed(0)} kt · {formatDuration(timeMin)}
          </span>
        ) : isAlternate ? (
          <span className="flex-1 text-sm font-medium text-[var(--text-1)] truncate">{displayName}</span>
        ) : (
          <input value={segment.name} onChange={e => onChange({ ...segment, name: e.target.value })}
            placeholder="Nom du segment"
            className="flex-1 text-sm font-medium bg-transparent border-b border-[var(--border)] focus:border-[var(--amber)] focus:outline-none text-[var(--text-1)]" />
        )}
```

The rest of the component (from `{!isAlternate && (` move/remove buttons onward) is unchanged.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/components/SegmentCard.test.tsx`
Expected: PASS (all tests, including pre-existing ones — `segment.name` editing for `ENROUTE` segments is untouched)

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/SegmentCard.tsx src/__tests__/components/SegmentCard.test.tsx
git commit -m "feat: make ALTERNATE segment name non-editable with formatted label"
```

---

## Task 5: Wire up the Vols page (`BranchesPanel.tsx`)

**Files:**
- Modify: `src/features/branches/BranchesPanel.tsx:1-34` (imports, `ROUTE_COLOR_HEX`)
- Modify: `src/features/branches/BranchesPanel.tsx:149,193,238-251` (alternate label, polyline color, timeline dot + card wiring)
- Test: `src/__tests__/branches/BranchesPanel.test.tsx` (existing file — update mock, add tests)

**Interfaces:**
- Consumes: `TimelineDot` (Task 1), `SegmentsSection`'s `connectToAlternate` prop (Task 2), `formatAlternateLabel` (Task 3), `SegmentCard`'s `alternateLabel` prop (Task 4).

- [ ] **Step 1: Update the Leaflet mock to capture the polyline color**

In `src/__tests__/branches/BranchesPanel.test.tsx`, replace lines 5-10:

```tsx
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="map">{children}</div>,
  TileLayer: () => null,
  Polyline: ({ color }: { color: string }) => <div data-testid="route-polyline" data-color={color} />,
  Marker: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Popup: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
```

- [ ] **Step 2: Write the failing tests**

Add to `src/__tests__/branches/BranchesPanel.test.tsx`, inside `describe('ALTERNATE segment auto-management', ...)` (after the existing two tests, before its closing `})`):

```tsx
    it('shows a formatted alternate label with OACI and aerodrome name', () => {
      const altAero = makeAerodrome('LFPO', 'ALTERNATE')
      const altSeg = makeSegment({ id: 'alt', role: 'ALTERNATE', name: 'Déroutement' })
      const branch = makeBranch({ aerodromes: [altAero], segments: [makeSegment(), altSeg] })
      render(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByText('Déroutement planifié LFPO Paris Orly')).toBeInTheDocument()
    })

    it('falls back to an OACI-only label when the alternate aerodrome is not in the database', () => {
      const altAero = makeAerodrome('LFOB', 'ALTERNATE')
      const altSeg = makeSegment({ id: 'alt', role: 'ALTERNATE', name: 'Déroutement' })
      const branch = makeBranch({ aerodromes: [altAero], segments: [makeSegment(), altSeg] })
      render(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByText('Déroutement planifié LFOB')).toBeInTheDocument()
    })
```

Add a new top-level `describe` block (after the `describe('ALTERNATE segment auto-management', ...)` block):

```tsx
  describe('map', () => {
    it('draws the route polyline in the route color', async () => {
      const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP'), makeAerodrome('LFPO', 'ARR')] })
      render(<BranchesPanel branches={[branch]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await userEvent.click(screen.getByText(/Voir la carte/i))
      expect(screen.getByTestId('route-polyline')).toHaveAttribute('data-color', '#D946EF')
    })
  })
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/branches/BranchesPanel.test.tsx`
Expected: FAIL on the three new tests — no formatted label rendered, polyline still `#c1652f`

- [ ] **Step 4: Update imports and add the route color constant**

In `src/features/branches/BranchesPanel.tsx`, update the imports (lines 14-17) and add `TimelineDot` + `formatAlternateLabel`:

```tsx
import { SegmentCard } from '../../components/ui/SegmentCard'
import { SegmentsSection } from '../../components/ui/SegmentsSection'
import { TimelineDot } from '../../components/ui/TimelineDot'
import { Modal } from '../../components/ui/Modal'
import { MapPinIcon } from '../../components/ui/icons'
```

Update the `ROLE_LABELS, ROLE_COLORS, ROLE_CYCLE` import (line 9) to also bring in `formatAlternateLabel`:

```tsx
import { ROLE_LABELS, ROLE_COLORS, ROLE_CYCLE, formatAlternateLabel, type AeroRole } from '../../lib/aviation/aerodromeRoles'
```

Add a route color constant right after the `ROLE_ICONS` declaration (after line 34):

```tsx
const ROUTE_COLOR_HEX = '#D946EF'
```

- [ ] **Step 5: Change the polyline color**

In `src/features/branches/BranchesPanel.tsx:193`, replace:

```tsx
              {routePositions.length >= 2 && <Polyline positions={routePositions} color="#c1652f" weight={2} opacity={0.8} />}
```

with:

```tsx
              {routePositions.length >= 2 && <Polyline positions={routePositions} color={ROUTE_COLOR_HEX} weight={2} opacity={0.8} />}
```

- [ ] **Step 6: Compute the alternate label and wire the timeline dot**

In `src/features/branches/BranchesPanel.tsx`, after line 149 (`const alternateSegment = branch.segments.find(s => s.role === 'ALTERNATE')`), add:

```tsx
  const alternateAero = branch.aerodromes.find(a => a.role === 'ALTERNATE')
  const alternateLabel = alternateAero
    ? formatAlternateLabel(alternateAero.identifier, getAerodrome(alternateAero.identifier)?.name)
    : undefined
```

Replace the "Segments" block (lines 238-251):

```tsx
        {/* Segments */}
        <div>
          <SegmentsSection branch={branch} tas={speedKt} onChange={onChange} connectToAlternate={!!alternateSegment} />
          {alternateSegment && (
            <div className="flex gap-2.5">
              <TimelineDot color="var(--amber)" connected={false} />
              <div className="flex-1 mb-2">
                <SegmentCard
                  segment={alternateSegment} tas={speedKt}
                  isLastEnroute={false}
                  onChange={updateSegment}
                  canMoveUp={false} canMoveDown={false}
                  alternateLabel={alternateLabel}
                />
              </div>
            </div>
          )}
        </div>
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/branches/BranchesPanel.test.tsx`
Expected: PASS (all tests)

- [ ] **Step 8: Commit**

```bash
git add src/features/branches/BranchesPanel.tsx src/__tests__/branches/BranchesPanel.test.tsx
git commit -m "feat: apply route color and diversion label/point on Vols page"
```

---

## Task 6: Wire up the Carbu page (`FuelPanel.tsx`)

**Files:**
- Modify: `src/features/fuel/FuelPanel.tsx:1-13` (imports)
- Modify: `src/features/fuel/FuelPanel.tsx:68-69,185-204` (alternate label, timeline dot + card wiring)
- Test: `src/__tests__/fuel/FuelPanel.test.tsx` (existing file — add aerodrome mock, add tests)

**Interfaces:**
- Consumes: `TimelineDot` (Task 1), `formatAlternateLabel` (Task 3), `SegmentCard`'s `alternateLabel` prop (Task 4). Does **not** use `connectToAlternate` — Bloc 2 and Bloc 4 stay separate cards, matching the "isolated point" behavior confirmed during design.

- [ ] **Step 1: Add the aerodrome database mock**

In `src/__tests__/fuel/FuelPanel.test.tsx`, replace lines 1-6:

```tsx
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockDb = [
  { icao: 'LFPO', name: 'Paris Orly', lat: 48.72, lng: 2.37, elevationFt: 291, runways: [], updatedAt: '' },
]
vi.mock('../../lib/icao/aerodromeDb', () => ({
  getAerodrome: (icao: string) => mockDb.find(a => a.icao === icao),
}))

import { FuelPanel } from '../../features/fuel/FuelPanel'
import type { FlightDossier, FlightBranch, FuelInputs, FlightSegment, Aircraft } from '../../types'
import { saveAircraft } from '../../lib/storage'
```

- [ ] **Step 2: Write the failing tests**

Add to `src/__tests__/fuel/FuelPanel.test.tsx`, inside `describe('Bloc 4 — Déroutement planifié', ...)` (after the existing two tests, before its closing `})`):

```tsx
    it('shows a formatted alternate label with OACI and aerodrome name', () => {
      const branch = makeBranch({
        aerodromes: [{ id: 'a1', identifier: 'LFPO', role: 'ALTERNATE' }],
        segments: [makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 20 })],
      })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      render(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByText('Déroutement planifié LFPO Paris Orly')).toBeInTheDocument()
    })

    it('does not render an editable name input for the alternate segment', () => {
      const branch = makeBranch({
        aerodromes: [{ id: 'a1', identifier: 'LFPO', role: 'ALTERNATE' }],
        segments: [makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 20 })],
      })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      render(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.queryByPlaceholderText('Nom du segment')).not.toBeInTheDocument()
    })
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/fuel/FuelPanel.test.tsx`
Expected: FAIL — no formatted label rendered (still the raw `'Déroutement'` name in an editable input)

- [ ] **Step 4: Update imports**

In `src/features/fuel/FuelPanel.tsx`, replace lines 1-13:

```tsx
import { useMemo, useState } from 'react'
import type { FlightDossier, FuelInputs, FuelExtra, FlightBranch, FlightSegment } from '../../types'
import { computeBranchFuel, DEFAULT_FUEL_INPUTS } from '../../lib/aviation/fuelCalc'
import { totalFuelCapacity } from '../../lib/aviation/wbCalc'
import { getAerodrome } from '../../lib/icao/aerodromeDb'
import { formatAlternateLabel } from '../../lib/aviation/aerodromeRoles'
import { FlightTabStrip } from '../../components/ui/FlightTabStrip'
import { formatDuration } from '../../lib/format'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { SegmentCard } from '../../components/ui/SegmentCard'
import { SegmentsSection } from '../../components/ui/SegmentsSection'
import { TimelineDot } from '../../components/ui/TimelineDot'
import { ChangeAircraftModal } from '../../components/ui/ChangeAircraftModal'
```

- [ ] **Step 5: Compute the alternate label**

In `src/features/fuel/FuelPanel.tsx`, after line 69 (`const alternateSegment = activeBranch.segments.find(s => s.role === 'ALTERNATE')`), add:

```tsx
  const alternateAero = activeBranch.aerodromes.find(a => a.role === 'ALTERNATE')
  const alternateLabel = alternateAero
    ? formatAlternateLabel(alternateAero.identifier, getAerodrome(alternateAero.identifier)?.name)
    : undefined
```

- [ ] **Step 6: Wire the timeline dot into Bloc 4**

Replace the "Bloc 4 — Déroutement planifié" block (lines 185-204):

```tsx
      {/* Bloc 4 — Déroutement planifié */}
      {alternateDetail && alternateSegment && (
        <Card padding="md">
          {sectionHeader('Déroutement planifié')}
          <div className="flex gap-2.5 mb-4">
            <TimelineDot color="var(--amber)" connected={false} />
            <div className="flex-1">
              <SegmentCard
                segment={alternateSegment} tas={regime.speed}
                isLastEnroute={false}
                onChange={updateSegment}
                canMoveUp={false} canMoveDown={false}
                alternateLabel={alternateLabel}
              />
            </div>
          </div>
          <div className="max-w-xs mb-2">
            <Input label="Intégration alt. (min)" type="number" value={fi.alternateLandingMin}
              onChange={e => update({ alternateLandingMin: Number(e.target.value) })} />
          </div>
          {subtotalRow('Temps de déroutement', formatDuration(result.totalAlternateTimeMin))}
          {subtotalRow('Essence déroutement', `${result.alternateFuelL.toFixed(1)} L`)}
        </Card>
      )}
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/fuel/FuelPanel.test.tsx`
Expected: PASS (all tests)

- [ ] **Step 8: Commit**

```bash
git add src/features/fuel/FuelPanel.tsx src/__tests__/fuel/FuelPanel.test.tsx
git commit -m "feat: apply diversion label/point on Carbu page"
```

---

## Task 7: Final verification

**Files:** none (verification only)

- [ ] **Step 1: Run the full test suite**

Run: `npx vitest run`
Expected: all test files PASS, no failures

- [ ] **Step 2: Type-check**

Run: `npx tsc -b`
Expected: no type errors

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: build succeeds with no errors

- [ ] **Step 4: Manual smoke check (optional but recommended)**

Run `npm run dev`, open the Vols page: confirm the segment timeline dots/lines are rose-violet, the diversion point is amber with a connecting line from the last segment, the diversion card shows the static "Déroutement planifié ..." label (no input), and the Leaflet map's route line is rose-violet. Open the Carbu page: confirm the same colors, and that the diversion point in Bloc 4 has no connecting line.

- [ ] **Step 5: Commit (only if smoke check required fixes)**

If Step 4 surfaces any visual issue, fix it, re-run Steps 1-3, then:

```bash
git add -A
git commit -m "fix: address smoke-test findings for segment timeline colors"
```
