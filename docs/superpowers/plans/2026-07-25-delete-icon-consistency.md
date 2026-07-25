# Delete Icon Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace every `✕`-glyph delete button in the app with a shared trash-icon button, and add a delete-vol icon to flight tabs on the Vols page.

**Architecture:** One new component, `DeleteIconButton` (wraps the existing unused `TrashIcon` SVG, owns an optional `window.confirm()` step), swapped in at every one of the app's ~10 delete call sites. `FlightTabStrip` gains a `confirmMessage` field per tab item and uses `DeleteIconButton` internally, which is what lets the Vols page wire a confirmed delete directly onto each vol's tab.

**Tech Stack:** React + TypeScript, Vitest + Testing Library (`@testing-library/react`, `@testing-library/user-event`). No new dependencies.

## Global Constraints

- No new dependencies — reuse the existing hand-rolled `TrashIcon` in `src/components/ui/icons.tsx`.
- Every delete affordance in the app uses the new shared `DeleteIconButton` (`src/components/ui/DeleteIconButton.tsx`) — no bespoke `✕`-glyph buttons remain anywhere.
- Only the Vols-page tab delete (deleting a branch/vol) gains a confirmation dialog it didn't have before. Every other location keeps its existing confirm/no-confirm behavior — deleting an aircraft and deleting an aérodrome from the base already confirmed, everything else still doesn't.
- All UI copy is French, matching existing strings exactly where they're reused (e.g. `Supprimer cet avion ?`, `Supprimer ${icao} de la base ?`).
- `FlightTabStrip`'s delete-button aria-label changes from `Fermer ${label}` to `Supprimer ${label}` — update every test that queries `/fermer/i`.
- Spec: `docs/superpowers/specs/2026-07-25-delete-icon-consistency-design.md`.

---

### Task 1: `DeleteIconButton` shared component

**Files:**
- Create: `src/components/ui/DeleteIconButton.tsx`
- Test: `src/__tests__/components/DeleteIconButton.test.tsx`

**Interfaces:**
- Consumes: `TrashIcon` from `src/components/ui/icons.tsx` (existing, `{ size?: number }` props, default `size = 13`).
- Produces: `DeleteIconButton({ onDelete: () => void, ariaLabel: string, confirmMessage?: string, disabled?: boolean, size?: number, className?: string })`, named export from `src/components/ui/DeleteIconButton.tsx`. Every later task imports this.

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/components/DeleteIconButton.test.tsx`:

```tsx
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'

describe('DeleteIconButton', () => {
  afterEach(() => vi.restoreAllMocks())

  it('renders a button with the given aria-label', () => {
    render(<DeleteIconButton ariaLabel="Supprimer segment" onDelete={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Supprimer segment' })).toBeInTheDocument()
  })

  it('renders a trash icon svg instead of text', () => {
    render(<DeleteIconButton ariaLabel="Supprimer segment" onDelete={vi.fn()} />)
    const button = screen.getByRole('button', { name: 'Supprimer segment' })
    expect(button.querySelector('svg')).toBeInTheDocument()
    expect(button).not.toHaveTextContent('✕')
  })

  it('calls onDelete when clicked and no confirmMessage is set', async () => {
    const onDelete = vi.fn()
    render(<DeleteIconButton ariaLabel="Supprimer segment" onDelete={onDelete} />)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer segment' }))
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('calls onDelete when confirmMessage is set and window.confirm returns true', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onDelete = vi.fn()
    render(<DeleteIconButton ariaLabel="Supprimer avion" onDelete={onDelete} confirmMessage="Supprimer cet avion ?" />)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer avion' }))
    expect(window.confirm).toHaveBeenCalledWith('Supprimer cet avion ?')
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('does not call onDelete when confirmMessage is set and window.confirm returns false', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const onDelete = vi.fn()
    render(<DeleteIconButton ariaLabel="Supprimer avion" onDelete={onDelete} confirmMessage="Supprimer cet avion ?" />)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer avion' }))
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('is disabled when disabled is true', () => {
    render(<DeleteIconButton ariaLabel="Supprimer segment" onDelete={vi.fn()} disabled />)
    expect(screen.getByRole('button', { name: 'Supprimer segment' })).toBeDisabled()
  })

  it('stops propagation so a clickable parent is not also triggered', async () => {
    const onDelete = vi.fn()
    const onParentClick = vi.fn()
    render(
      <div onClick={onParentClick}>
        <DeleteIconButton ariaLabel="Supprimer segment" onDelete={onDelete} />
      </div>
    )
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer segment' }))
    expect(onDelete).toHaveBeenCalledOnce()
    expect(onParentClick).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/DeleteIconButton.test.tsx`
Expected: FAIL — `Cannot find module '../../components/ui/DeleteIconButton'`

- [ ] **Step 3: Write the implementation**

Create `src/components/ui/DeleteIconButton.tsx`:

```tsx
import { TrashIcon } from './icons'

interface DeleteIconButtonProps {
  onDelete: () => void
  ariaLabel: string
  confirmMessage?: string
  disabled?: boolean
  size?: number
  className?: string
}

export function DeleteIconButton({ onDelete, ariaLabel, confirmMessage, disabled, size = 13, className = '' }: DeleteIconButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={e => {
        e.stopPropagation()
        if (confirmMessage && !window.confirm(confirmMessage)) return
        onDelete()
      }}
      onKeyDown={e => e.stopPropagation()}
      className={`text-[var(--text-dim)] hover:text-[var(--red)] disabled:opacity-30 px-1 ${className}`}
    >
      <TrashIcon size={size} />
    </button>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/DeleteIconButton.test.tsx`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/DeleteIconButton.tsx src/__tests__/components/DeleteIconButton.test.tsx
git commit -m "feat: add shared DeleteIconButton component"
```

---

### Task 2: `FlightTabStrip` — use `DeleteIconButton`, rename aria-label, add `confirmMessage`

**Files:**
- Modify: `src/components/ui/FlightTabStrip.tsx`
- Modify: `src/__tests__/components/FlightTabStrip.test.tsx`
- Modify: `src/__tests__/perf/PerfPanel.test.tsx` (it renders `FlightTabStrip` for aérodrome tabs and asserts on the same `/fermer/i` label)

**Interfaces:**
- Consumes: `DeleteIconButton` from Task 1 (`./DeleteIconButton`).
- Produces: `FlightTabStripProps['branches']` items become `{ id: string; label: string; closable?: boolean; confirmMessage?: string }`. Task 3 (`BranchesPanel`) relies on `confirmMessage` and `closable` to add the Vols-page delete-vol behavior. `PerfPanel.tsx` itself needs no code change — it never sets `confirmMessage`, so its aérodrome tabs keep deleting immediately — but its test file asserts on the label text and must be updated alongside `FlightTabStrip.test.tsx`.

- [ ] **Step 1: Update the test file**

In `src/__tests__/components/FlightTabStrip.test.tsx`, change the import line to add `afterEach`:

```tsx
import { describe, it, expect, vi, afterEach } from 'vitest'
```

Replace these five existing tests (the ones currently querying `/fermer/i`):

```tsx
  it('does not render a close button when onClose is omitted', () => {
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: true }]} activeId="b1" onSelect={vi.fn()} />)
    expect(screen.queryByLabelText(/fermer/i)).not.toBeInTheDocument()
  })

  it('does not render a close button on a non-closable tab even with onClose provided', () => {
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: false }]} activeId="b1" onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(screen.queryByLabelText(/fermer/i)).not.toBeInTheDocument()
  })

  it('renders a close button and calls onClose with the tab id when closable', async () => {
    const onClose = vi.fn()
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: true }]} activeId="b1" onSelect={vi.fn()} onClose={onClose} />)
    await userEvent.click(screen.getByLabelText(/fermer/i))
    expect(onClose).toHaveBeenCalledWith('b1')
  })

  it('clicking the close button does not trigger onSelect', async () => {
    const onSelect = vi.fn()
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: true }]} activeId="b1" onSelect={onSelect} onClose={vi.fn()} />)
    await userEvent.click(screen.getByLabelText(/fermer/i))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('pressing Enter on the close button does not trigger onSelect', () => {
    const onSelect = vi.fn()
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: true }]} activeId="b1" onSelect={onSelect} onClose={vi.fn()} />)
    fireEvent.keyDown(screen.getByLabelText(/fermer/i), { key: 'Enter' })
    expect(onSelect).not.toHaveBeenCalled()
  })
```

with:

```tsx
  it('does not render a close button when onClose is omitted', () => {
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: true }]} activeId="b1" onSelect={vi.fn()} />)
    expect(screen.queryByLabelText(/supprimer/i)).not.toBeInTheDocument()
  })

  it('does not render a close button on a non-closable tab even with onClose provided', () => {
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: false }]} activeId="b1" onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(screen.queryByLabelText(/supprimer/i)).not.toBeInTheDocument()
  })

  it('renders a close button as a trash icon and calls onClose with the tab id when closable', async () => {
    const onClose = vi.fn()
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: true }]} activeId="b1" onSelect={vi.fn()} onClose={onClose} />)
    const button = screen.getByLabelText(/supprimer/i)
    expect(button.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(button)
    expect(onClose).toHaveBeenCalledWith('b1')
  })

  it('clicking the close button does not trigger onSelect', async () => {
    const onSelect = vi.fn()
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: true }]} activeId="b1" onSelect={onSelect} onClose={vi.fn()} />)
    await userEvent.click(screen.getByLabelText(/supprimer/i))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('pressing Enter on the close button does not trigger onSelect', () => {
    const onSelect = vi.fn()
    render(<FlightTabStrip branches={[{ id: 'b1', label: 'LFPN', closable: true }]} activeId="b1" onSelect={onSelect} onClose={vi.fn()} />)
    fireEvent.keyDown(screen.getByLabelText(/supprimer/i), { key: 'Enter' })
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('passes confirmMessage through and blocks onClose when the user cancels', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const onClose = vi.fn()
    render(
      <FlightTabStrip
        branches={[{ id: 'b1', label: 'LFPN', closable: true, confirmMessage: 'Supprimer LFPN ?' }]}
        activeId="b1" onSelect={vi.fn()} onClose={onClose}
      />
    )
    await userEvent.click(screen.getByLabelText(/supprimer/i))
    expect(window.confirm).toHaveBeenCalledWith('Supprimer LFPN ?')
    expect(onClose).not.toHaveBeenCalled()
  })
```

- [ ] **Step 2: Update `PerfPanel.test.tsx`, which asserts on the same label**

In `src/__tests__/perf/PerfPanel.test.tsx`, replace:

```tsx
  it('does not show a close button on automatic (DEP/ARR/DVRT) tabs', () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    render(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.queryByLabelText(/fermer/i)).not.toBeInTheDocument()
  })
```

with:

```tsx
  it('does not show a close button on automatic (DEP/ARR/DVRT) tabs', () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    render(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.queryByLabelText(/supprimer/i)).not.toBeInTheDocument()
  })
```

and replace:

```tsx
  it('shows a close button on a manually-added extra aerodrome tab and removes it on click', async () => {
    const onUpdateExtraAerodromes = vi.fn()
    render(<PerfPanel dossier={makeDossier({ perfExtraAerodromes: ['LFPN'] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={onUpdateExtraAerodromes} />)
    await userEvent.click(screen.getByLabelText(/fermer/i))
    expect(onUpdateExtraAerodromes).toHaveBeenCalledWith([])
  })
```

with:

```tsx
  it('shows a close button on a manually-added extra aerodrome tab and removes it on click', async () => {
    const onUpdateExtraAerodromes = vi.fn()
    render(<PerfPanel dossier={makeDossier({ perfExtraAerodromes: ['LFPN'] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={onUpdateExtraAerodromes} />)
    const button = screen.getByLabelText(/supprimer/i)
    expect(button.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(button)
    expect(onUpdateExtraAerodromes).toHaveBeenCalledWith([])
  })
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/components/FlightTabStrip.test.tsx src/__tests__/perf/PerfPanel.test.tsx`
Expected: FAIL — the renamed-label tests in both files can't find `/supprimer/i` (button still says `Fermer …`), and the new `confirmMessage` test fails because `FlightTabStrip` doesn't support that field yet.

- [ ] **Step 4: Update `FlightTabStrip.tsx`**

Add the import at the top:

```tsx
import { DeleteIconButton } from './DeleteIconButton'
```

Change the `branches` prop type:

```tsx
  branches: { id: string; label: string; closable?: boolean; confirmMessage?: string }[]
```

Replace the close-button block:

```tsx
          {onClose && b.closable && (
            <button
              type="button"
              aria-label={`Fermer ${b.label}`}
              onClick={e => { e.stopPropagation(); onClose(b.id) }}
              onKeyDown={e => e.stopPropagation()}
              className="opacity-80 hover:opacity-100 text-xs px-0.5"
            >
              ✕
            </button>
          )}
```

with:

```tsx
          {onClose && b.closable && (
            <DeleteIconButton
              ariaLabel={`Supprimer ${b.label}`}
              onDelete={() => onClose(b.id)}
              confirmMessage={b.confirmMessage}
              size={11}
            />
          )}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/components/FlightTabStrip.test.tsx src/__tests__/perf/PerfPanel.test.tsx`
Expected: PASS (all tests in both files)

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/FlightTabStrip.tsx src/__tests__/components/FlightTabStrip.test.tsx src/__tests__/perf/PerfPanel.test.tsx
git commit -m "feat: use DeleteIconButton in FlightTabStrip, support per-tab confirmMessage"
```

---

### Task 3: Vols page (`BranchesPanel`) — delete-vol icon on tabs, aérodrome-row icon swap

**Files:**
- Modify: `src/features/branches/BranchesPanel.tsx`
- Modify: `src/__tests__/branches/BranchesPanel.test.tsx`

**Interfaces:**
- Consumes: `DeleteIconButton` from Task 1, `FlightTabStrip`'s `confirmMessage`/`closable` support from Task 2.
- Produces: no new exports; `BranchViewProps` loses `isOnly` and `onDelete`.

- [ ] **Step 1: Update the test file**

In `src/__tests__/branches/BranchesPanel.test.tsx`, change the import line:

```tsx
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
```

Replace these two tests:

```tsx
    it('does not show Supprimer vol when there is only one branch', () => {
      render(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.queryByText(/Supprimer vol/i)).not.toBeInTheDocument()
    })

    it('shows Supprimer vol with multiple branches', () => {
      const branches = [makeBranch({ id: 'b1' }), makeBranch({ id: 'b2', label: 'Retour' })]
      render(<BranchesPanel branches={branches} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByText(/Supprimer vol/i)).toBeInTheDocument()
    })
```

with:

```tsx
    it('does not show a delete-vol icon on the tab when there is only one branch', () => {
      render(<BranchesPanel branches={[makeBranch({ label: 'Aller' })]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.queryByLabelText(/supprimer aller/i)).not.toBeInTheDocument()
    })

    it('shows a delete-vol icon on the tab with multiple branches', () => {
      const branches = [makeBranch({ id: 'b1', label: 'Aller' }), makeBranch({ id: 'b2', label: 'Retour' })]
      render(<BranchesPanel branches={branches} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByLabelText(/supprimer aller/i)).toBeInTheDocument()
    })
```

Replace the `deleting a branch` describe block:

```tsx
  describe('deleting a branch', () => {
    it('removes a branch when Supprimer vol is clicked', async () => {
      const onUpdate = vi.fn()
      const branches = [makeBranch({ id: 'b1' }), makeBranch({ id: 'b2', label: 'Retour' })]
      render(<BranchesPanel branches={branches} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.click(screen.getByText(/Supprimer vol/i))
      expect(onUpdate.mock.calls[0][0]).toHaveLength(1)
    })
  })
```

with:

```tsx
  describe('deleting a branch', () => {
    afterEach(() => vi.restoreAllMocks())

    it('removes a branch when its tab delete icon is clicked and confirmed', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const onUpdate = vi.fn()
      const branches = [makeBranch({ id: 'b1', label: 'Aller' }), makeBranch({ id: 'b2', label: 'Retour' })]
      render(<BranchesPanel branches={branches} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.click(screen.getByLabelText(/supprimer aller/i))
      expect(window.confirm).toHaveBeenCalledWith('Supprimer le vol "Aller" ?')
      expect(onUpdate.mock.calls[0][0]).toHaveLength(1)
    })

    it('does not remove a branch when the delete confirmation is cancelled', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false)
      const onUpdate = vi.fn()
      const branches = [makeBranch({ id: 'b1', label: 'Aller' }), makeBranch({ id: 'b2', label: 'Retour' })]
      render(<BranchesPanel branches={branches} aircraft={aircraftStub} onUpdate={onUpdate} />)
      await userEvent.click(screen.getByLabelText(/supprimer aller/i))
      expect(onUpdate).not.toHaveBeenCalled()
    })
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/branches/BranchesPanel.test.tsx`
Expected: FAIL — no `Supprimer vol` text button exists to replace yet, and `Supprimer aller` label doesn't exist yet either (the current implementation has no delete affordance on the tab at all).

- [ ] **Step 3: Update `BranchesPanel.tsx`**

Add the import:

```tsx
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'
```

Remove `isOnly` and `onDelete` from `BranchViewProps`:

```tsx
interface BranchViewProps {
  branch: FlightBranch
  speedKt: number
  onChange: (branch: FlightBranch) => void
}
```

Update the `BranchView` function signature:

```tsx
function BranchView({ branch, speedKt, onChange }: BranchViewProps) {
```

Remove the "Supprimer vol" button block entirely:

```tsx
      <div className="flex-1 overflow-auto p-4 space-y-6">
        {!isOnly && (
          <div className="flex justify-end">
            <Button variant="danger" size="sm" onClick={onDelete}>Supprimer vol</Button>
          </div>
        )}
        {/* Aérodromes */}
```

becomes:

```tsx
      <div className="flex-1 overflow-auto p-4 space-y-6">
        {/* Aérodromes */}
```

Replace the aérodrome-row delete button:

```tsx
                <button onClick={() => removeAerodrome(a.id)} aria-label="Supprimer aérodrome"
                  className="text-[var(--text-dim)] hover:text-[var(--red)] text-sm px-1">✕</button>
```

with:

```tsx
                <DeleteIconButton ariaLabel="Supprimer aérodrome" onDelete={() => removeAerodrome(a.id)} />
```

Update the `FlightTabStrip` usage inside `BranchesPanel` (the outer component, near the bottom of the file):

```tsx
      <FlightTabStrip
        branches={branches}
        activeId={activeId}
        onSelect={setActiveId}
        onRename={(id, label) => {
          const b = branches.find(x => x.id === id)
          if (b) updateBranch({ ...b, label })
        }}
        onAdd={addBranch}
      />
      {activeBranch && (
        <BranchView branch={activeBranch} isOnly={branches.length === 1}
          speedKt={speedKt} onChange={updateBranch} onDelete={() => deleteBranch(activeBranch.id)} />
      )}
```

with:

```tsx
      <FlightTabStrip
        branches={branches.map(b => ({
          id: b.id,
          label: b.label,
          closable: branches.length > 1,
          confirmMessage: `Supprimer le vol "${b.label}" ?`,
        }))}
        activeId={activeId}
        onSelect={setActiveId}
        onRename={(id, label) => {
          const b = branches.find(x => x.id === id)
          if (b) updateBranch({ ...b, label })
        }}
        onAdd={addBranch}
        onClose={branches.length > 1 ? deleteBranch : undefined}
      />
      {activeBranch && (
        <BranchView branch={activeBranch} speedKt={speedKt} onChange={updateBranch} />
      )}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/branches/BranchesPanel.test.tsx`
Expected: PASS (all tests)

- [ ] **Step 5: Run the full test suite to catch any other regressions**

Run: `npx vitest run`
Expected: PASS (no other test references the removed "Supprimer vol" text or the old `Fermer` label outside the files already updated)

- [ ] **Step 6: Commit**

```bash
git add src/features/branches/BranchesPanel.tsx src/__tests__/branches/BranchesPanel.test.tsx
git commit -m "feat: move vol deletion to a confirmed trash icon on its tab"
```

---

### Task 4: `SegmentCard` — trash icon for segment removal

**Files:**
- Modify: `src/components/ui/SegmentCard.tsx`
- Modify: `src/__tests__/components/SegmentCard.test.tsx`

**Interfaces:**
- Consumes: `DeleteIconButton` from Task 1.

- [ ] **Step 1: Add a failing test**

In `src/__tests__/components/SegmentCard.test.tsx`, add after the `'calls onRemove when the remove button is clicked and enabled'` test:

```tsx
  it('renders the remove button as a trash icon, not a text glyph', () => {
    render(<SegmentCard segment={makeSegment()} tas={120} isLastEnroute={false} onChange={vi.fn()} onRemove={vi.fn()} />)
    const button = screen.getByRole('button', { name: /supprimer segment/i })
    expect(button.querySelector('svg')).toBeInTheDocument()
    expect(button).not.toHaveTextContent('✕')
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/SegmentCard.test.tsx`
Expected: FAIL — button still renders `✕`, no `svg`.

- [ ] **Step 3: Update `SegmentCard.tsx`**

Add the import:

```tsx
import { DeleteIconButton } from './DeleteIconButton'
```

Replace:

```tsx
        <button
          type="button"
          onClick={onRemove}
          disabled={isAlternate || isLastEnroute}
          aria-label="Supprimer segment"
          className="text-[var(--text-dim)] hover:text-[var(--red)] disabled:opacity-30 text-sm px-1">✕</button>
```

with:

```tsx
        <DeleteIconButton
          ariaLabel="Supprimer segment"
          onDelete={onRemove ?? (() => {})}
          disabled={isAlternate || isLastEnroute}
        />
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/components/SegmentCard.test.tsx`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/SegmentCard.tsx src/__tests__/components/SegmentCard.test.tsx
git commit -m "feat: use DeleteIconButton for segment removal"
```

---

### Task 5: `FuelPanel` — trash icon for removing a "phase supplémentaire"

**Files:**
- Modify: `src/features/fuel/FuelPanel.tsx`
- Modify: `src/__tests__/fuel/FuelPanel.test.tsx`

**Interfaces:**
- Consumes: `DeleteIconButton` from Task 1.

- [ ] **Step 1: Add a failing test**

In `src/__tests__/fuel/FuelPanel.test.tsx`, add inside the `'Bloc 3 — Temps complémentaires'` describe block:

```tsx
    it('shows the remove button for an existing phase supplémentaire as a trash icon and removes it', async () => {
      const onUpdate = vi.fn()
      const dossier = makeDossier([makeBranch()], {
        b1: makeFuelInputs({ extras: [{ id: 'e1', label: 'Attente', durationMin: 5 }] }),
      })
      render(<FuelPanel dossier={dossier} onUpdate={onUpdate} onUpdateBranches={vi.fn()} />)
      const removeButton = screen.getByRole('button', { name: /supprimer phase/i })
      expect(removeButton.querySelector('svg')).toBeInTheDocument()
      await userEvent.click(removeButton)
      const last = onUpdate.mock.calls.at(-1)![0] as Record<string, FuelInputs>
      expect(last['b1'].extras).toHaveLength(0)
    })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/fuel/FuelPanel.test.tsx`
Expected: FAIL — no button with accessible name matching `/supprimer phase/i` (current button has no `aria-label` at all).

- [ ] **Step 3: Update `FuelPanel.tsx`**

Add the import:

```tsx
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'
```

Replace:

```tsx
            <button onClick={() => removeExtra(extra.id)}
              className="text-[var(--text-dim)] hover:text-[var(--red)] text-sm">✕</button>
```

with:

```tsx
            <DeleteIconButton ariaLabel="Supprimer phase supplémentaire" onDelete={() => removeExtra(extra.id)} />
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/fuel/FuelPanel.test.tsx`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/features/fuel/FuelPanel.tsx src/__tests__/fuel/FuelPanel.test.tsx
git commit -m "feat: use DeleteIconButton for removing a phase supplémentaire"
```

---

### Task 6: `AerodromeEditForm` (`RunwayEditor`) — trash icon for removing a runway row

**Files:**
- Modify: `src/features/aerodromes/AerodromeEditForm.tsx`
- Modify: `src/__tests__/aerodromes/AerodromeEditForm.test.tsx`

**Interfaces:**
- Consumes: `DeleteIconButton` from Task 1.

- [ ] **Step 1: Add a failing test**

In `src/__tests__/aerodromes/AerodromeEditForm.test.tsx`, add after the `'adds a runway via the RunwayEditor and calls onChange'` test:

```tsx
  it('removes a runway via the RunwayEditor and calls onChange', async () => {
    const onChange = vi.fn()
    const draft = makeAerodrome({ runways: [{ ident: '07', headingMag: 70, lengthFt: 3000, surface: 'hard' }] })
    render(<AerodromeEditForm draft={draft} onChange={onChange} />)
    const removeButton = screen.getByRole('button', { name: /supprimer piste 1/i })
    expect(removeButton.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(removeButton)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ runways: [] }))
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/aerodromes/AerodromeEditForm.test.tsx`
Expected: FAIL — no button with accessible name `/supprimer piste 1/i` (current button has no `aria-label`).

- [ ] **Step 3: Update `AerodromeEditForm.tsx`**

Add the import:

```tsx
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'
```

Replace, inside `RunwayEditor`:

```tsx
            <button onClick={() => remove(i)}
              className="text-[var(--text-dim)] hover:text-[var(--red)] text-sm px-1">✕</button>
```

with:

```tsx
            <DeleteIconButton ariaLabel={`Supprimer piste ${i + 1}`} onDelete={() => remove(i)} />
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/aerodromes/AerodromeEditForm.test.tsx`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/features/aerodromes/AerodromeEditForm.tsx src/__tests__/aerodromes/AerodromeEditForm.test.tsx
git commit -m "feat: use DeleteIconButton for removing a runway row"
```

---

### Task 7: `AircraftEditorScreen` — trash icon for removing a régime row and a station row

**Files:**
- Modify: `src/screens/AircraftEditorScreen.tsx`
- Modify: `src/__tests__/screens/AircraftEditorScreen.test.tsx`

**Interfaces:**
- Consumes: `DeleteIconButton` from Task 1.

- [ ] **Step 1: Add failing tests**

In `src/__tests__/screens/AircraftEditorScreen.test.tsx`, add a new describe block at the end of the file (before the final closing of the outer `describe`... actually append after the existing describe block, as a sibling):

```tsx
describe('AircraftEditorScreen — delete icons', () => {
  it('removes a régime row via its trash icon delete button', async () => {
    render(<AircraftEditorScreen editingAircraftId={null} onSave={vi.fn()} onCancel={vi.fn()} />)
    await userEvent.click(screen.getByText('+ Ajouter régime'))
    const removeButtons = screen.getAllByRole('button', { name: /supprimer ce régime/i })
    expect(removeButtons).toHaveLength(2)
    expect(removeButtons[0]).not.toBeDisabled()
    expect(removeButtons[0].querySelector('svg')).toBeInTheDocument()
    await userEvent.click(removeButtons[0])
    expect(screen.getAllByRole('button', { name: /supprimer ce régime/i })).toHaveLength(1)
  })

  it('removes a station row via its trash icon delete button', async () => {
    render(<AircraftEditorScreen editingAircraftId={null} onSave={vi.fn()} onCancel={vi.fn()} />)
    await userEvent.click(screen.getByText('+ Ajouter station'))
    await userEvent.type(screen.getByPlaceholderText('Pilote'), 'Avant')
    const removeButton = screen.getByRole('button', { name: /supprimer station 1/i })
    expect(removeButton.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(removeButton)
    expect(screen.queryByPlaceholderText('Pilote')).not.toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/screens/AircraftEditorScreen.test.tsx`
Expected: FAIL — no buttons with accessible names `/supprimer ce régime/i` or `/supprimer station 1/i` (current buttons have no `aria-label`; the régime one only has a `title`).

- [ ] **Step 3: Update `AircraftEditorScreen.tsx`**

Add the import:

```tsx
import { DeleteIconButton } from '../components/ui/DeleteIconButton'
```

Replace the régime-row delete button:

```tsx
                      <td className="py-1.5">
                        <button
                          className="text-[var(--text-dim)] hover:text-[var(--red)] text-xs px-1 disabled:opacity-30"
                          onClick={() => removeRegime(idx)}
                          disabled={regimes.length === 1}
                          title="Supprimer ce régime"
                        >
                          ✕
                        </button>
                      </td>
```

with:

```tsx
                      <td className="py-1.5">
                        <DeleteIconButton
                          ariaLabel="Supprimer ce régime"
                          onDelete={() => removeRegime(idx)}
                          disabled={regimes.length === 1}
                        />
                      </td>
```

Replace the station-row delete button:

```tsx
                        <td className="py-1.5">
                          <button
                            className="text-[var(--text-dim)] hover:text-[var(--red)] text-xs px-1"
                            onClick={() => removeStation(idx)}
                          >
                            ✕
                          </button>
                        </td>
```

with:

```tsx
                        <td className="py-1.5">
                          <DeleteIconButton ariaLabel={`Supprimer station ${idx + 1}`} onDelete={() => removeStation(idx)} />
                        </td>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/screens/AircraftEditorScreen.test.tsx`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/screens/AircraftEditorScreen.tsx src/__tests__/screens/AircraftEditorScreen.test.tsx
git commit -m "feat: use DeleteIconButton for aircraft régime/station row removal"
```

---

### Task 8: `HomeScreen` — trash icon + button-owned confirm for deleting an aircraft

**Files:**
- Modify: `src/screens/HomeScreen.tsx`
- Create: `src/__tests__/screens/HomeScreen.test.tsx`

**Interfaces:**
- Consumes: `DeleteIconButton` from Task 1; real `saveAircraft`/`listAircraft`/`deleteAircraft` from `src/lib/storage.ts` (localStorage-backed, cleared in `afterEach` — same pattern as `AircraftEditorScreen.test.tsx`).

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/screens/HomeScreen.test.tsx`:

```tsx
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HomeScreen } from '../../screens/HomeScreen'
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

describe('HomeScreen — delete aircraft', () => {
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

  it('renders the delete button as a trash icon and does not delete when cancelled', async () => {
    saveAircraft(makeAircraft())
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(
      <HomeScreen
        onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()}
        onNewDossier={vi.fn()} onOpenDossier={vi.fn()} onOpenAerodromeDb={vi.fn()}
      />
    )
    const deleteButton = screen.getByRole('button', { name: /supprimer dr400/i })
    expect(deleteButton.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(deleteButton)
    expect(window.confirm).toHaveBeenCalledWith('Supprimer cet avion ?')
    expect(screen.getByText('DR400')).toBeInTheDocument()
  })

  it('deletes the aircraft when the confirmation is accepted', async () => {
    saveAircraft(makeAircraft())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(
      <HomeScreen
        onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()}
        onNewDossier={vi.fn()} onOpenDossier={vi.fn()} onOpenAerodromeDb={vi.fn()}
      />
    )
    await userEvent.click(screen.getByRole('button', { name: /supprimer dr400/i }))
    expect(screen.queryByText('DR400')).not.toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/screens/HomeScreen.test.tsx`
Expected: FAIL — no button with accessible name `/supprimer dr400/i` (current button's accessible name is just `✕`).

- [ ] **Step 3: Update `HomeScreen.tsx`**

Add the import:

```tsx
import { DeleteIconButton } from '../components/ui/DeleteIconButton'
```

Replace `handleDelete`:

```tsx
  const handleDelete = useCallback((id: string) => {
    if (confirm('Supprimer cet avion ?')) {
      deleteAircraft(id)
      setAircraft(listAircraft())
    }
  }, [])
```

with:

```tsx
  const handleDelete = useCallback((id: string) => {
    deleteAircraft(id)
    setAircraft(listAircraft())
  }, [])
```

Replace:

```tsx
                  <Button variant="danger" size="sm" onClick={() => handleDelete(ac.id)}>
                    ✕
                  </Button>
```

with:

```tsx
                  <DeleteIconButton
                    ariaLabel={`Supprimer ${ac.name}`}
                    onDelete={() => handleDelete(ac.id)}
                    confirmMessage="Supprimer cet avion ?"
                  />
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/screens/HomeScreen.test.tsx`
Expected: PASS (both tests)

- [ ] **Step 5: Commit**

```bash
git add src/screens/HomeScreen.tsx src/__tests__/screens/HomeScreen.test.tsx
git commit -m "feat: use DeleteIconButton for aircraft deletion on HomeScreen"
```

---

### Task 9: `AerodromeScreen` — trash icon + button-owned confirm for deleting an aérodrome from the base

**Files:**
- Modify: `src/features/aerodromes/AerodromeScreen.tsx`
- Create: `src/__tests__/aerodromes/AerodromeScreen.test.tsx`

**Interfaces:**
- Consumes: `DeleteIconButton` from Task 1; real `upsertAerodrome`/`getAerodromeDb`/`deleteAerodromeFromDb` from `src/lib/icao/aerodromeDb.ts` (localStorage-backed, cleared in `afterEach`).

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/aerodromes/AerodromeScreen.test.tsx`:

```tsx
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AerodromeScreen } from '../../features/aerodromes/AerodromeScreen'
import { upsertAerodrome } from '../../lib/icao/aerodromeDb'

function seedAerodrome() {
  upsertAerodrome({ icao: 'LFPN', name: 'Toussus', lat: 48.75, lng: 2.11, elevationFt: 538, runways: [], updatedAt: '' })
}

describe('AerodromeScreen — delete aerodrome', () => {
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

  it('renders the delete button as a trash icon and does not delete when cancelled', async () => {
    seedAerodrome()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<AerodromeScreen />)
    const deleteButton = screen.getByRole('button', { name: /supprimer lfpn/i })
    expect(deleteButton.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(deleteButton)
    expect(window.confirm).toHaveBeenCalledWith('Supprimer LFPN de la base ?')
    expect(screen.getByText('LFPN')).toBeInTheDocument()
  })

  it('deletes the aerodrome when the confirmation is accepted', async () => {
    seedAerodrome()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<AerodromeScreen />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer lfpn/i }))
    expect(screen.queryByText('LFPN')).not.toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/aerodromes/AerodromeScreen.test.tsx`
Expected: FAIL — no button with accessible name `/supprimer lfpn/i` (current button's accessible name is just `✕`).

- [ ] **Step 3: Update `AerodromeScreen.tsx`**

Add the import:

```tsx
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'
```

Replace `handleDelete`:

```tsx
  const handleDelete = useCallback((icao: string) => {
    if (confirm(`Supprimer ${icao} de la base ?`)) {
      deleteAerodromeFromDb(icao)
      refresh()
    }
  }, [])
```

with:

```tsx
  const handleDelete = useCallback((icao: string) => {
    deleteAerodromeFromDb(icao)
    refresh()
  }, [])
```

Replace, inside `AerodromeCard`:

```tsx
        <Button variant="danger" size="sm" onClick={onDelete}>✕</Button>
```

with:

```tsx
        <DeleteIconButton
          ariaLabel={`Supprimer ${aerodrome.icao}`}
          onDelete={onDelete}
          confirmMessage={`Supprimer ${aerodrome.icao} de la base ?`}
        />
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/aerodromes/AerodromeScreen.test.tsx`
Expected: PASS (both tests)

- [ ] **Step 5: Commit**

```bash
git add src/features/aerodromes/AerodromeScreen.tsx src/__tests__/aerodromes/AerodromeScreen.test.tsx
git commit -m "feat: use DeleteIconButton for aerodrome deletion on AerodromeScreen"
```

---

### Task 10: Full regression pass

**Files:** none (verification only)

- [ ] **Step 1: Run the entire test suite**

Run: `npx vitest run`
Expected: PASS — every test file in the project passes, including all files touched in Tasks 1–9.

- [ ] **Step 2: Grep for any remaining `✕` delete glyphs**

Run: `git grep -n "✕" -- 'src/**/*.tsx'`
Expected: no remaining hits inside `<button>...✕</button>` delete affordances. (`Modal.tsx`'s `×` — a different character, U+00D7 — is out of scope per the design and should be the only close-style glyph left.)

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors (confirms `BranchViewProps`, `FlightTabStripProps`, and all removed/added props are consistent).
