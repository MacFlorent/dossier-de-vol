# VFR Redesign — visual restyle design

## Context

The app ("dossier de vol") is functionally complete. This is a pure visual redesign: change the look and presentation of every screen, without altering data model, calculations, or feature set. The target look comes from a Claude Design mock (`VFR Redesign.dc.html`, project `Application planification VFR`, https://claude.ai/design/p/2737618e-3ff2-4dd7-9bb6-2df9c5b539e4) — a light "paper" aesthetic (warm cream background, near-white cards, amber accent, IBM Plex Sans/Mono) replacing the current dark "cockpit panel" theme (`#0e1217` navy, amber accents). The mock also happens to address several items already logged in `docs/functional/notes_generales.md` (info avion en avant-plan, carbu tab presentation, home page as intro).

The mock covers: Home screen, the dossier header (AppChrome), and the four dossier tabs (Branches/Fuel/W&B/Perf) at three device widths (desktop/tablet/mobile), plus a map modal. It does not cover the Aircraft Editor screen, Aerodrome DB screen, or the various modals (Change Aircraft, Fleet Import, Add/Edit Perf Aerodrome).

## Scope decisions

These were confirmed during brainstorming and bound the rest of this document:

1. **Responsive**: full implementation, not just a desktop restyle. The app gains a real mobile/desktop breakpoint (bottom tab bar on mobile, top tab row on desktop), which is new behavior, not just a skin.
2. **Print**: untouched. `DossierPrintSheet.tsx` and the `@media print` block in `index.css` already force black-on-white independent of the screen theme; the redesign doesn't touch them.
3. **Theme**: full replace. Dark mode is dropped entirely; the new light theme becomes the only theme. No theme-switcher, no dark-mode fallback values to maintain.
4. **Feature parity**: the mock is a visual/layout style guide, not a feature spec. Every current action (fleet Export/Import, Dupliquer, delete aircraft, ICAO-autocomplete aerodrome search, role-cycle badges, etc.) is preserved even where the mock's simplified illustration omits it.
5. **Unmocked screens**: extended to the whole app. Aircraft Editor, Aerodrome DB, and all modals move to the new theme too (via the shared primitives they already build on), so the app doesn't end up half-light/half-dark.
6. **Map placement**: BranchesPanel's Leaflet map moves from always-inline to a "Voir la carte" button that opens it in a modal, per the mock — this frees vertical space for the aerodrome/segment lists.

## A. Design tokens & typography

Replace the palette in `src/index.css` (all values as `oklch()`, taken directly from the mock):

| Token | Current | New |
|---|---|---|
| `--bg-app` / `--bg-page` | `#0e1217` / `#2a2e35` | `oklch(0.93 0.012 75)` (warm cream) |
| `--bg-card` | `#13181f` | `oklch(0.99 0.005 75)` (near-white) |
| `--bg-inset` | `#0c1116` | `oklch(0.93 0.012 75)` (recedes to page bg — repurposed as the "grouped panel" color, see note below) |
| `--border` | `#1c222b` | `oklch(0.85 0.015 75)` |
| `--border-strong` | `#2a323d` | `oklch(0.75 0.02 75)` |
| `--text-1` | `#e8edf2` | `oklch(0.2 0.02 260)` |
| `--text-2` | `#cfd6dd` | `oklch(0.3 0.02 260)` |
| `--text-muted` | `#9aa7b4` | `oklch(0.5 0.02 260)` |
| `--text-dim` | `#687482` | `oklch(0.58 0.02 260)` |
| `--amber` | `#f0a93b` | `oklch(0.58 0.16 50)` |
| `--amber-btn` | `#f5b54a` | `oklch(0.58 0.16 50)` (same as `--amber`) |
| `--amber-dark` (hover) | `#c87f1e` | `oklch(0.4 0.16 50)` |
| `--blue` (DEP role) | `#4d8df0` | `oklch(0.45 0.1 250)` |
| `--green` (ARR role) | `#46c98a` | `oklch(0.5 0.13 150)` |
| `--red` | `#f0604d` | `oklch(0.55 0.18 25)` — derived; the mock has no error/danger state to source this from, chosen to sit in the same muted-oklch family as the rest of the palette |

**Note on `--bg-inset`**: in the current dark theme, `Input`/`Select` read their field background directly from `--bg-inset`, and it's darker than `--bg-card`. In the mock, form fields (segment dist/heading/wind, M&C litres, etc.) use the same near-white as cards (`oklch(0.99 0.005 75)`), while a *different* set of elements — grouped/recessed panels like "Temps complémentaires," "Réserve réglementaire," and the M&C results table header cells — use the page-cream color. So this redesign repoints `--bg-inset` to mean "recessed group panel," and `Input`/`Select` switch from `bg-[var(--bg-inset)]` to `bg-[var(--bg-card)]` in their own component classes (a component-level change, not just a token value swap) so fields stay white/near-white rather than turning cream.

Typography: keep IBM Plex Sans (body/UI) and IBM Plex Mono (all numeric/data values) — already loaded. Widen the Sans weight range to include 700 (the mock uses bold headings); Mono's existing 400/500/600 already covers the mock's usage.

Radius convention: 6px for buttons/inputs/badges, 8–10px for cards/panels, fully round for the small timeline/nav dots.

Elevation: cards stay flat and bordered, no drop shadow, preserving today's flat panel feel — just lighter. Modals are the one exception, keeping a subtle shadow since they float above content.

## B. Shared UI primitives + icons

All 8 primitives in `src/components/ui/` are restyled in place, keeping their existing props/API so every consuming screen inherits the new look without per-screen prop changes:

- **Button** — same 4 variants (primary/secondary/ghost/danger). `primary` becomes an amber-filled pill; `secondary`/`ghost` become outlined/transparent; `danger` keeps a red outline. Any icon added is decorative (`aria-hidden`) and sits alongside the existing text label — never replaces it, so accessible names stay stable except where noted under Testing.
- **Card** — flat, bordered, `oklch(0.99 0.005 75)` background, 8–10px radius, no shadow. `inset` variant now recedes to the page background rather than darkening.
- **Input / Select** — bordered boxes on near-white background (replacing today's dark inset field), mono font for numeric fields, amber focus ring retained.
- **Badge** — same 5 variants, lighter tints of the new palette. Aerodrome role badges (DEP/ARR/ALT) keep solid-color-on-white per the mock.
- **Modal** — light scrim + white card, subtle shadow.
- **TabBar / FlightTabStrip** — move from underline-active-tab to the mock's pill-style tabs: active tab gets a filled/bordered pill, inactive tabs are plain text. Used for both dossier top-level tabs and branch tabs.
- **SegmentCard / SegmentsSection** — adopt the mock's dot-and-connecting-line timeline down the left side of the segment list (colored dot per segment, vertical line to the next). Collapse/expand behavior unchanged; the expand/collapse affordance switches from `▸`/`▾` text to the mock's chevron icon.

**Icons**: adopt the mock's inline-SVG outline icon set (2px stroke) for the handful of places using Unicode glyphs today (✕, ↓, ↑, ▸/▾) — print, download/JSON, map pin, chevron, trash, close. Icons are additive to existing text labels, never a replacement.

## C. Navigation & responsive behavior

`AppChrome` becomes device-adaptive at a single breakpoint: `md:` / 768px (matching the breakpoint convention already used sparingly elsewhere in the app, e.g. `WBPanel.tsx`, `AircraftEditorScreen.tsx`).

**Desktop (≥768px)**: brand row → identity block (name/date, aircraft+perf, "Changer avion") → 3-stat grid (Branches/Distance/Temps total) → a row combining the dossier tab row (pill tabs) on the left with Imprimer/JSON on the right, all within the sticky header — structurally close to what exists today.

**Mobile (<768px)**: same identity block and stat grid, but:
- Imprimer/JSON move into the identity block (right-aligned), since there's no top tab row to anchor them to.
- Dossier tabs move out of the header into a **fixed bottom tab bar** (one button per tab, icon/dot + label), shown only when a dossier is open (not on the home screen). The content area gets bottom padding so the last card isn't hidden behind the bar.

This bottom nav is the one genuinely new UI element in this redesign (everything else is restyling of existing elements) — it exists because of the "full responsive implementation" scope decision.

The home screen doesn't need new responsive treatment beyond its existing fleet-grid responsiveness; it stays a single reflowing column.

## D. Screen-by-screen changes

- **HomeScreen** — restyle only; already structurally close to the mock (fleet cards, aerodrome-DB teaser, drag-drop dossier zone). All current actions (Export/Import fleet, Dupliquer, delete) are kept, fitted into the new card layout.
- **BranchesPanel** — map moves behind a "Voir la carte" button that opens it in a modal (Scope decision 6). Aerodrome rows keep the current interaction model — click a role badge to cycle DEP/ARR/ALT, add via the searchable ICAO-autocomplete modal, remove via button — rather than adopting the mock's free-text inline-edit fields, which would drop the autocomplete. Segments adopt the new dot-and-line timeline from Section B.
- **FuelPanel / WBPanel / PerfPanel** — same fields, layout, and calculations; restyled via the reworked primitives. Adopt the mock's stat-grid presentation for grouped summary numbers where the current UI already groups similar data (distance/time/endurance in Fuel; mass/moment/CG table in W&B).
- **AircraftEditorScreen, AerodromeScreen, and modals** (ChangeAircraftModal, FleetImportModal, AddPerfAerodromeModal, AerodromeQuickEditModal, AddAerodromeModal) — no explicit mock; these inherit the new look automatically wherever they already use the shared primitives (Scope decision 5). Bespoke inline-styled bits (e.g. the role-cycle chip row in `AddAerodromeModal`, weather/terrain cards in `PerfPanel`) get manually ported to the new tokens for consistency.
- **Print** — untouched (Scope decision 2).

## Testing

The existing vitest/testing-library suite needs updates wherever it asserts on things this restyle changes directly:
- Button accessible names that drop a glyph, e.g. `getByRole('button', { name: '↓ JSON' })` → `'JSON'` (see `AppChrome.test.tsx`).
- `BranchesPanel` tests that currently find the map rendered inline — these need to click "Voir la carte" first once the map moves behind the modal.

This is expected fallout from a visual/interaction change, not new risk. The implementation plan should enumerate the specific test files touched; this design doc only flags the categories of breakage to expect.

## Out of scope

- Data model, calculations, storage format, and validation logic — unchanged.
- Print output (`DossierPrintSheet.tsx`, `@media print` CSS).
- Dark mode / theme switching — dropped, not preserved as an option.
- Any functionality not already present in the app today.
