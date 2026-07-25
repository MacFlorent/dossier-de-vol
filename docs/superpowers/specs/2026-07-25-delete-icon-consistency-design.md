# Delete icon consistency — design

## Context

Every "delete this item" affordance in the app currently renders as a literal `✕` (U+2715) text glyph inside a `<button>`, styled ad hoc per call site. A `TrashIcon` SVG already exists in `src/components/ui/icons.tsx` but is unused anywhere in the app. Two admin screens (delete aircraft, delete aérodrome from the base) wrap their `✕` in `Button variant="danger"` and gate it behind `window.confirm()`; everywhere else deletion is immediate with no confirmation.

This change replaces the `✕` glyph with the trash icon everywhere, using one uniform visual style, and adds a trash icon to flight ("vol") tabs on the Vols page — currently that page instead shows a full-width "Supprimer vol" text button below the tab strip, with no delete affordance on the tab itself.

## Goals

- Replace `✕` with `TrashIcon` across every delete affordance in the app (not just the three sites originally named) for visual consistency.
- One uniform button style everywhere — including the two admin screens, which drop their red-bordered `Button variant="danger"` wrapper in favor of the same discreet gray→red-on-hover icon button used elsewhere.
- Add a trash icon directly on each vol's tab on the Vols page, replacing the current "Supprimer vol" text button. Since deleting a vol discards all its segments/aérodromes/notes, this action gains a confirmation dialog it didn't have before.
- No other behavior changes: everywhere else keeps its current confirm/no-confirm behavior, just with the new icon.

## New component: `DeleteIconButton`

`src/components/ui/DeleteIconButton.tsx`:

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

- `confirmMessage` is optional; when provided the button owns the confirm dialog instead of the caller. This lets `HomeScreen.handleDelete` and `AerodromeScreen.handleDelete` drop their internal `confirm()` calls — the confirmation text moves to `confirmMessage`.
- `stopPropagation` on both click and keydown is built in, so the component can be dropped inside `FlightTabStrip`'s clickable tab `<div>` without each caller re-implementing propagation handling. It's harmless in non-nested contexts.
- `size` defaults to 13 (matching the existing icon set's default sizing); callers in denser contexts (tab strip) pass a smaller value.

## `FlightTabStrip` changes

- The `branches` prop item type gains an optional `confirmMessage?: string`, alongside the existing `closable?: boolean`.
- The inline `✕` button (lines 55-65) is replaced with:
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
- The aria-label wording changes from `Fermer ${b.label}` to `Supprimer ${b.label}` — it's now consistently a delete action, not a "close".

## Vols page (`BranchesPanel.tsx`)

This is the behavioral change:

- The tabs passed to `FlightTabStrip` gain `closable: branches.length > 1` and `confirmMessage: `Supprimer le vol "${b.label}" ?`` per branch.
- `onClose={branches.length > 1 ? deleteBranch : undefined}` is wired onto `FlightTabStrip`.
- The `{!isOnly && <Button variant="danger" size="sm" onClick={onDelete}>Supprimer vol</Button>}` block is removed from `BranchView`, along with the `isOnly` and `onDelete` props threaded into it (now unused).

Result: a vol is deleted via a trash icon directly on its tab — the same visual language as the aérodrome tabs on the Performances page — gated behind a confirm dialog since it discards the whole branch. A single remaining vol has no delete affordance (same guard as today).

## Performances page (`PerfPanel.tsx`)

Aérodrome tabs get the trash icon automatically via the `FlightTabStrip` change above. No `confirmMessage` is passed, so behavior stays immediate (no confirm), matching today.

## Remaining call sites

All swap their `✕` for `DeleteIconButton`, preserving existing `disabled` guards and aria-labels, with no new confirmation added (except the two admin screens, which keep their existing confirm text — just moved into `confirmMessage` instead of the handler):

| Location | Change |
|---|---|
| `SegmentCard.tsx:62-67` | `✕` → `DeleteIconButton`, same `disabled={isAlternate \|\| isLastEnroute}`, no confirm |
| `BranchesPanel.tsx:239-240` (aérodrome within a vol) | `✕` → `DeleteIconButton`, no confirm |
| `FuelPanel.tsx:183-184` (phase supplémentaire) | `✕` → `DeleteIconButton`, no confirm |
| `AerodromeEditForm.tsx:45-46` (ligne de piste) | `✕` → `DeleteIconButton`, no confirm |
| `AircraftEditorScreen.tsx:374-382` (ligne régime) | `✕` → `DeleteIconButton`, same `disabled={regimes.length === 1}`, no confirm |
| `AircraftEditorScreen.tsx:470-476` (ligne station) | `✕` → `DeleteIconButton`, no confirm |
| `HomeScreen.tsx:161-163` (suppression avion) | `Button variant="danger"` → `DeleteIconButton` with `confirmMessage="Supprimer cet avion ?"`; `handleDelete` drops its internal `confirm()` |
| `AerodromeScreen.tsx:37` (suppression aérodrome, admin) | `Button variant="danger"` → `DeleteIconButton` with `confirmMessage={`Supprimer ${icao} de la base ?`}`; `handleDelete` drops its internal `confirm()` |

## Out of scope

- `Modal.tsx`'s `×` close button is a dialog dismiss, not an item deletion — left untouched.
- `Button.tsx`'s `variant="danger"` is not removed; it simply stops being used for delete actions after this change (it may still serve other non-delete danger actions).
- No changes to underlying deletion logic (`deleteBranch`, `deleteAircraft`, `deleteAerodromeFromDb`, `removeAerodrome`, `removeExtra`, etc.) beyond the two admin handlers losing their inline `confirm()` call.

## Testing

- Existing tests referencing the `✕` glyph or old aria-labels (`Fermer ${label}`) will need updating to match the new markup/labels.
- New behavior to cover: vol tab delete triggers `confirm()` and is a no-op if cancelled; vol tab has no delete affordance when it's the only branch.
