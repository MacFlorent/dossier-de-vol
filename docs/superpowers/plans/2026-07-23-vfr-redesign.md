# VFR Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the entire app from its current dark "cockpit panel" theme to the light "paper" theme from the imported mock (`VFR Redesign.dc.html`), including a new responsive mobile/desktop navigation, without changing any data model, calculation, or feature.

**Architecture:** Retheme via the existing CSS-custom-property system (`src/index.css`) and the 8 shared `src/components/ui/` primitives that nearly every screen already builds on. Most screens need zero code changes — they inherit the new look automatically once the tokens and primitives change. A handful of screens get targeted, real changes: `AppChrome` gains a JS-driven responsive breakpoint (bottom tab bar on mobile), and `BranchesPanel` moves its inline Leaflet map behind a modal.

**Tech Stack:** React 19, TypeScript, Tailwind CSS v4 (CSS-first config, no `tailwind.config.js`), Vitest + Testing Library, react-leaflet.

## Global Constraints

- Full theme replace: dark mode is removed, not preserved as an option. No theme-switcher.
- Print output (`src/features/dossier/DossierPrintSheet.tsx`, the `@media print` block in `src/index.css`) is untouched.
- No feature removed or hidden: every current action (fleet export/import, duplicate, delete, ICAO-autocomplete aerodrome search, role-cycle badges, etc.) stays exactly as it works today — only its appearance changes.
- Icons are always additive to existing visible text labels or existing `aria-label`s — never a replacement for the accessible name, except the one case called out in Task 10 (JSON button) where the plan explicitly updates the test alongside the code.
- Colors are expressed as `oklch()` — copy values verbatim from `docs/superpowers/specs/2026-07-23-vfr-redesign-design.md` Section A, don't approximate or convert to hex.
- Responsive breakpoint is `(min-width: 768px)` for the desktop/mobile split, matching the `md:` convention already used elsewhere in the codebase (e.g. `src/features/wb/WBPanel.tsx:198`).

---

## File structure

**New files:**
- `src/lib/useMediaQuery.ts` — the responsive breakpoint hook.
- `src/components/ui/icons.tsx` — shared inline-SVG icon set (Print, Download, MapPin, Chevron), each `aria-hidden`. (The mock also has trash/close icons, but nothing in this plan's task list swaps a ✕ glyph for one — the existing ✕ remove-buttons across `SegmentCard`, `BranchesPanel`, `FlightTabStrip`, and `FuelPanel` already carry their accessible name via explicit `aria-label`s or surrounding text, same as the chevron case in Task 8, so leaving them as literal ✕ characters is visually consistent enough with the rest of the icon-only pieces not to warrant two more icon components with no other consumer.)
- `src/__tests__/index-css-tokens.test.ts` — characterization test for the new palette in `index.css`.
- `src/__tests__/components/icons.test.tsx`, `Button.test.tsx`, `Input.test.tsx`, `Select.test.tsx`, `Modal.test.tsx`, `Tabs.test.tsx`, `useMediaQuery.test.ts` — no dedicated test files exist today for these primitives; each gets one.

**Modified files (real code changes):**
- `src/index.css` — palette, font weights.
- `vite.config.ts` — PWA manifest `theme_color`/`background_color`.
- `src/components/ui/Button.tsx` — restyled variants, optional icon slot, drop the hardcoded `#0e1217` text color.
- `src/components/ui/Input.tsx` — field background moves from `--bg-inset` to `--bg-card`.
- `src/components/ui/Select.tsx` — replace dead Tailwind classes (`bg-elevated`, `border-border`, `text-text`, `text-danger`, `ring-brand`) with the real `var(--...)` tokens, matching `Input.tsx`.
- `src/components/ui/Modal.tsx` — replace dead classes (`bg-surface`, `border-border`, `text-text`, `text-muted`) with real tokens; lighter scrim.
- `src/components/ui/Tabs.tsx` — underline tab → pill tab.
- `src/components/ui/FlightTabStrip.tsx` — underline tab → pill tab, matching `Tabs.tsx`.
- `src/components/ui/SegmentsSection.tsx` — wrap each segment in a dot-and-line timeline column.
- `src/components/ui/SegmentCard.tsx` — swap the `▸`/`▾` collapse glyph for the shared chevron icon (accessible name unaffected, already carried by `aria-label`).
- `src/components/AppChrome.tsx` — device-adaptive nav (desktop top tab row vs. mobile bottom tab bar), icons on Imprimer/JSON.
- `src/features/branches/BranchesPanel.tsx` — map moves behind a "Voir la carte" modal; light Leaflet basemap and updated marker/route colors.
- `src/__tests__/setup.ts` — add a default `window.matchMedia` polyfill (desktop-matching) so existing tests don't need to know about the new hook.
- `src/__tests__/components/AppChrome.test.tsx` — update the JSON button's expected accessible name; add mobile-nav test cases.
- `src/__tests__/branches/BranchesPanel.test.tsx` — update the "renders the map" test to open the map modal first; add a test for the toggle itself.

**Files verified to need zero code changes** (they consume only the primitives above, or already use only `var(--...)` classes — confirmed by reading every file and grepping the whole `src/` tree for hardcoded hex colors and non-token Tailwind classes): `src/screens/HomeScreen.tsx`, `src/features/fuel/FuelPanel.tsx`, `src/features/wb/WBPanel.tsx`, `src/features/perf/PerfPanel.tsx`, `src/features/perf/AerodromeWeatherCard.tsx`, `src/features/perf/AerodromeTerrainCard.tsx`, `src/features/perf/PerfResultCard.tsx`, `src/features/perf/AddPerfAerodromeModal.tsx`, `src/features/perf/AerodromeQuickEditModal.tsx`, `src/screens/AircraftEditorScreen.tsx`, `src/features/aerodromes/AerodromeScreen.tsx`, `src/features/aerodromes/AerodromeEditForm.tsx`, `src/features/fleet/FleetImportModal.tsx`, `src/components/ui/Card.tsx`, `src/components/ui/Badge.tsx`, `src/components/ui/ChangeAircraftModal.tsx`. Task 12 verifies this holds once the tokens land.

---

### Task 1: Design tokens, typography & PWA manifest colors

**Files:**
- Modify: `src/index.css:1-24` (font imports + `:root` block)
- Modify: `vite.config.ts:18-19` (PWA manifest colors)
- Test: `src/__tests__/index-css-tokens.test.ts`

**Interfaces:**
- Produces: every `--bg-*`, `--border*`, `--text-*`, `--amber*`, `--blue`, `--green`, `--red` CSS custom property, consumed by every later task via Tailwind arbitrary-value classes like `bg-[var(--bg-card)]`.

- [ ] **Step 1: Write the failing characterization test**

```typescript
// src/__tests__/index-css-tokens.test.ts
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8')

describe('index.css design tokens', () => {
  it('uses the light paper palette, not the old dark palette', () => {
    expect(css).toContain('--bg-app: oklch(0.93 0.012 75)')
    expect(css).toContain('--bg-card: oklch(0.99 0.005 75)')
    expect(css).toContain('--bg-inset: oklch(0.93 0.012 75)')
    expect(css).toContain('--border: oklch(0.85 0.015 75)')
    expect(css).toContain('--border-strong: oklch(0.75 0.02 75)')
    expect(css).toContain('--text-1: oklch(0.2 0.02 260)')
    expect(css).toContain('--text-2: oklch(0.3 0.02 260)')
    expect(css).toContain('--text-muted: oklch(0.5 0.02 260)')
    expect(css).toContain('--text-dim: oklch(0.58 0.02 260)')
    expect(css).toContain('--amber: oklch(0.58 0.16 50)')
    expect(css).toContain('--amber-btn: oklch(0.58 0.16 50)')
    expect(css).toContain('--amber-dark: oklch(0.4 0.16 50)')
    expect(css).toContain('--blue: oklch(0.45 0.1 250)')
    expect(css).toContain('--green: oklch(0.5 0.13 150)')
    expect(css).toContain('--red: oklch(0.55 0.18 25)')
    expect(css).not.toContain('#0e1217')
    expect(css).not.toContain('#2a2e35')
  })

  it('loads IBM Plex Sans at weight 700 for the mock\'s bold headings', () => {
    expect(css).toMatch(/IBM\+Plex\+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/index-css-tokens.test.ts`
Expected: FAIL — current `index.css` still has the old hex values and the old font weight list (`0,400;0,500;0,600;1,400`, no `700`).

- [ ] **Step 3: Update `src/index.css`**

Replace lines 1–24 with:

```css
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap');
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap');

@import "tailwindcss";

:root {
  --bg-page: oklch(0.93 0.012 75);
  --bg-app: oklch(0.93 0.012 75);
  --bg-chrome: oklch(0.99 0.005 75);
  --bg-card: oklch(0.99 0.005 75);
  --bg-inset: oklch(0.93 0.012 75);
  --border: oklch(0.85 0.015 75);
  --border-strong: oklch(0.75 0.02 75);
  --text-1: oklch(0.2 0.02 260);
  --text-2: oklch(0.3 0.02 260);
  --text-muted: oklch(0.5 0.02 260);
  --text-dim: oklch(0.58 0.02 260);
  --amber: oklch(0.58 0.16 50);
  --amber-btn: oklch(0.58 0.16 50);
  --amber-dark: oklch(0.4 0.16 50);
  --blue: oklch(0.45 0.1 250);
  --green: oklch(0.5 0.13 150);
  --red: oklch(0.55 0.18 25);
}
```

Leave the rest of `src/index.css` (body/`#root` rules, `.font-mono`/`.text-amber` helpers, the `@media print` block) untouched — those already reference the custom properties by name and inherit the new values automatically.

- [ ] **Step 4: Update the PWA manifest colors in `vite.config.ts`**

In the `VitePWA({ manifest: { ... } })` block, change:

```typescript
        theme_color: 'oklch(0.58 0.16 50)',
        background_color: 'oklch(0.93 0.012 75)',
```

(replacing the old `'#f0a93b'` / `'#0e1217'`). Modern Chromium-based browsers accept `oklch()` as a valid manifest color per the CSS Color 4 spec, so this stays byte-for-byte consistent with the token values instead of an approximated hex.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/__tests__/index-css-tokens.test.ts`
Expected: PASS

- [ ] **Step 6: Run the full suite to confirm nothing else broke**

Run: `npx vitest run`
Expected: same pass/fail counts as before this task (token *values* changing shouldn't break any existing assertion — none of them check colors). Note any unexpected failures and fix before continuing.

- [ ] **Step 7: Commit**

```bash
git add src/index.css vite.config.ts src/__tests__/index-css-tokens.test.ts
git commit -m "feat: retheme design tokens to the light paper palette"
```

---

### Task 2: Shared icon set

**Files:**
- Create: `src/components/ui/icons.tsx`
- Test: `src/__tests__/components/icons.test.tsx`

**Interfaces:**
- Produces: `PrintIcon`, `DownloadIcon`, `MapPinIcon`, `TrashIcon`, `CloseIcon`, `ChevronIcon` — each `(props: { size?: number }) => JSX.Element`, rendering an `aria-hidden="true"` `<svg>`. `ChevronIcon` additionally accepts `{ direction?: 'down' | 'up' }` (default `'down'`).

- [ ] **Step 1: Write the failing test**

```typescript
// src/__tests__/components/icons.test.tsx
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { PrintIcon, DownloadIcon, MapPinIcon, TrashIcon, CloseIcon, ChevronIcon } from '../../components/ui/icons'

describe('icons', () => {
  it.each([
    ['PrintIcon', PrintIcon],
    ['DownloadIcon', DownloadIcon],
    ['MapPinIcon', MapPinIcon],
    ['TrashIcon', TrashIcon],
    ['CloseIcon', CloseIcon],
    ['ChevronIcon', ChevronIcon],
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

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/icons.test.tsx`
Expected: FAIL with "Failed to resolve import '../../components/ui/icons'"

- [ ] **Step 3: Create `src/components/ui/icons.tsx`**

```tsx
interface IconProps {
  size?: number
}

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  'aria-hidden': true as const,
}

export function PrintIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M6 9V2h12v7M6 18H4a1 1 0 01-1-1v-6a1 1 0 011-1h16a1 1 0 011 1v6a1 1 0 01-1 1h-2M6 14h12v8H6z" />
    </svg>
  )
}

export function DownloadIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16" />
    </svg>
  )
}

export function MapPinIcon({ size = 15 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <circle cx="12" cy="10" r="3" />
      <path d="M12 21s7-6.5 7-11a7 7 0 10-14 0c0 4.5 7 11 7 11z" />
    </svg>
  )
}

export function TrashIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M4 7h16M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3m2 0v13a1 1 0 01-1 1H8a1 1 0 01-1-1V7h10zM10 11v6M14 11v6" />
    </svg>
  )
}

export function CloseIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

interface ChevronIconProps extends IconProps {
  direction?: 'down' | 'up'
}

export function ChevronIcon({ size = 11, direction = 'down' }: ChevronIconProps) {
  return (
    <svg
      width={size}
      height={size}
      {...base}
      strokeWidth={2.5}
      style={direction === 'up' ? { transform: 'rotate(180deg)' } : undefined}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/icons.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/icons.tsx src/__tests__/components/icons.test.tsx
git commit -m "feat: add shared outline icon set for the redesign"
```

---

### Task 3: Button primitive restyle

**Files:**
- Modify: `src/components/ui/Button.tsx`
- Test: `src/__tests__/components/Button.test.tsx`

**Interfaces:**
- Consumes: nothing new (same `ButtonProps` as today — `variant`, `size`, `children`, rest spread onto `<button>`).
- Produces: same public API; `text-[#0e1217]` hardcoded color removed in favor of `text-[var(--text-1)]`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/__tests__/components/Button.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from '../../components/ui/Button'

describe('Button', () => {
  it('renders children and responds to clicks', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Imprimer</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Imprimer' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('does not use the old hardcoded dark text color on the primary variant', () => {
    render(<Button variant="primary">Nouveau dossier</Button>)
    expect(screen.getByRole('button')).not.toHaveClass('text-[#0e1217]')
  })

  it('is disabled when the disabled prop is set', () => {
    render(<Button disabled>Nouveau dossier</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/Button.test.tsx`
Expected: FAIL on the second test — `Button.tsx` still has `text-[#0e1217]` in the `primary` variant string.

- [ ] **Step 3: Update `src/components/ui/Button.tsx`**

```tsx
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'ghost' | 'danger' | 'secondary'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  children: ReactNode
}

export function Button({ variant = 'primary', size = 'md', className = '', children, ...props }: ButtonProps) {
  const base = 'inline-flex items-center justify-center font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed'

  const variants: Record<Variant, string> = {
    primary: 'bg-[var(--amber-btn)] text-[var(--text-1)] hover:bg-[var(--amber-dark)] hover:text-white focus:ring-[var(--amber)] font-semibold',
    secondary: 'bg-[var(--bg-card)] text-[var(--text-1)] border border-[var(--border-strong)] hover:border-[var(--amber)] hover:text-[var(--amber)]',
    ghost: 'text-[var(--text-muted)] hover:text-[var(--text-1)] hover:bg-[var(--bg-inset)]',
    danger: 'bg-transparent text-[var(--red)] border border-[var(--red)] hover:bg-[var(--red)] hover:text-white',
  }

  const sizes: Record<Size, string> = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2 text-sm gap-2',
    lg: 'px-5 py-2.5 text-base gap-2',
  }

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
```

(`rounded` → `rounded-md` matches the 6px radius convention from the spec; `primary`'s text color now reads `--text-1` instead of a hardcoded hex, and hover now darkens to `--amber-dark` with white text for clearer contrast on light backgrounds.)

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/Button.test.tsx`
Expected: PASS

- [ ] **Step 5: Run the full suite**

Run: `npx vitest run`
Expected: no new failures — every existing `Button` usage across the app passes the same props through.

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/Button.tsx src/__tests__/components/Button.test.tsx
git commit -m "feat: restyle Button for the light theme, drop hardcoded text color"
```

---

### Task 4: Input & Select primitives

**Files:**
- Modify: `src/components/ui/Input.tsx`
- Modify: `src/components/ui/Select.tsx`
- Test: `src/__tests__/components/Input.test.tsx`
- Test: `src/__tests__/components/Select.test.tsx`

**Interfaces:**
- Consumes: nothing new (same `InputProps`/`Select`'s `Props`).
- Produces: same public API. `Input`'s field now reads `bg-[var(--bg-card)]` instead of `bg-[var(--bg-inset)]` (per the spec's "Note on `--bg-inset`"). `Select` now uses real tokens instead of the dead `bg-elevated`/`border-border`/`text-text`/`text-danger`/`ring-brand` classes.

- [ ] **Step 1: Write the failing Input test**

```tsx
// src/__tests__/components/Input.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Input } from '../../components/ui/Input'

describe('Input', () => {
  it('renders a label wired to the field via htmlFor/id', () => {
    render(<Input label="Distance" value="" onChange={vi.fn()} />)
    expect(screen.getByLabelText('Distance')).toBeInTheDocument()
  })

  it('calls onChange when typed into', async () => {
    const onChange = vi.fn()
    render(<Input label="Distance" value="" onChange={onChange} />)
    await userEvent.type(screen.getByLabelText('Distance'), '5')
    expect(onChange).toHaveBeenCalled()
  })

  it('shows the error message and applies the red border class instead of hint', () => {
    render(<Input label="Distance" value="" onChange={vi.fn()} error="Requis" hint="ignored while error is set" />)
    expect(screen.getByText('Requis')).toBeInTheDocument()
    expect(screen.queryByText('ignored while error is set')).not.toBeInTheDocument()
  })

  it('uses the card background token, not the old inset token', () => {
    render(<Input label="Distance" value="" onChange={vi.fn()} />)
    expect(screen.getByLabelText('Distance')).toHaveClass('bg-[var(--bg-card)]')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/Input.test.tsx`
Expected: FAIL on the last test — `Input.tsx` still uses `bg-[var(--bg-inset)]`.

- [ ] **Step 3: Update `src/components/ui/Input.tsx`**

```tsx
import type { InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
}

export function Input({ label, error, hint, className = '', id, ...props }: InputProps) {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined)

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`
          w-full px-3 py-2 rounded-md text-sm text-[var(--text-1)] font-mono
          bg-[var(--bg-card)] border border-[var(--border-strong)]
          focus:outline-none focus:border-[var(--amber)] focus:ring-1 focus:ring-[var(--amber)]
          placeholder:text-[var(--text-dim)]
          disabled:opacity-50 disabled:cursor-not-allowed
          ${error ? 'border-[var(--red)]' : ''}
          ${className}
        `}
        {...props}
      />
      {error && <span className="text-xs text-[var(--red)]">{error}</span>}
      {hint && !error && <span className="text-xs text-[var(--text-dim)]">{hint}</span>}
    </div>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/Input.test.tsx`
Expected: PASS

- [ ] **Step 5: Write the failing Select test**

```tsx
// src/__tests__/components/Select.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Select } from '../../components/ui/Select'

const options = [{ value: 'a', label: 'Option A' }, { value: 'b', label: 'Option B' }]

describe('Select', () => {
  it('renders a label wired to the field and lists all options', () => {
    render(<Select label="Choix" options={options} onChange={vi.fn()} />)
    const select = screen.getByLabelText('Choix')
    expect(select).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Option A' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Option B' })).toBeInTheDocument()
  })

  it('calls onChange when a different option is selected', async () => {
    const onChange = vi.fn()
    render(<Select label="Choix" options={options} onChange={onChange} />)
    await userEvent.selectOptions(screen.getByLabelText('Choix'), 'b')
    expect(onChange).toHaveBeenCalled()
  })

  it('does not use the dead Tailwind theme classes from the old dark theme', () => {
    render(<Select label="Choix" options={options} onChange={vi.fn()} />)
    const select = screen.getByLabelText('Choix')
    expect(select).not.toHaveClass('bg-elevated')
    expect(select).not.toHaveClass('border-border')
    expect(select).not.toHaveClass('text-text')
  })

  it('shows the error message and applies the red border token', () => {
    render(<Select label="Choix" options={options} onChange={vi.fn()} error="Requis" />)
    expect(screen.getByText('Requis')).toBeInTheDocument()
    expect(screen.getByLabelText('Choix')).toHaveClass('border-[var(--red)]')
  })
})
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/Select.test.tsx`
Expected: FAIL — current `Select.tsx` has `bg-elevated`/`border-border`/`text-text`/`border-danger` (not `border-[var(--red)]`).

- [ ] **Step 7: Update `src/components/ui/Select.tsx`**

```tsx
import type { SelectHTMLAttributes } from 'react'

interface Option { value: string; label: string }

interface Props extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  options: Option[]
  error?: string
}

export function Select({ label, options, error, className = '', id, ...rest }: Props) {
  const selectId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={selectId} className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`
          w-full px-3 py-2 rounded-md text-sm text-[var(--text-1)]
          bg-[var(--bg-card)] border border-[var(--border-strong)]
          focus:outline-none focus:border-[var(--amber)] focus:ring-1 focus:ring-[var(--amber)]
          disabled:opacity-50 disabled:cursor-not-allowed
          ${error ? 'border-[var(--red)]' : ''}
          ${className}
        `}
        {...rest}
      >
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <p className="text-xs text-[var(--red)]">{error}</p>}
    </div>
  )
}
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/Select.test.tsx`
Expected: PASS

- [ ] **Step 9: Run the full suite**

Run: `npx vitest run`
Expected: no new failures.

- [ ] **Step 10: Commit**

```bash
git add src/components/ui/Input.tsx src/components/ui/Select.tsx src/__tests__/components/Input.test.tsx src/__tests__/components/Select.test.tsx
git commit -m "feat: restyle Input/Select for the light theme, fix Select's dead Tailwind classes"
```

---

### Task 5: Modal primitive restyle

**Files:**
- Modify: `src/components/ui/Modal.tsx`
- Test: `src/__tests__/components/Modal.test.tsx`

**Interfaces:**
- Consumes: nothing new (same `Props`: `open`, `onClose`, `title`, `children`).
- Produces: same public API. Uses real tokens instead of the dead `bg-surface`/`border-border`/`text-text`/`text-muted` classes.

- [ ] **Step 1: Write the failing test**

```tsx
// src/__tests__/components/Modal.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Modal } from '../../components/ui/Modal'

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(<Modal open={false} onClose={vi.fn()} title="Titre">contenu</Modal>)
    expect(screen.queryByText('Titre')).not.toBeInTheDocument()
  })

  it('renders the title and children when open', () => {
    render(<Modal open onClose={vi.fn()} title="Titre">contenu</Modal>)
    expect(screen.getByText('Titre')).toBeInTheDocument()
    expect(screen.getByText('contenu')).toBeInTheDocument()
  })

  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn()
    render(<Modal open onClose={onClose} title="Titre">contenu</Modal>)
    fireEvent.click(screen.getByText('×'))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('calls onClose on Escape', () => {
    const onClose = vi.fn()
    render(<Modal open onClose={onClose} title="Titre">contenu</Modal>)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('does not use the dead theme classes from the old dark theme', () => {
    render(<Modal open onClose={vi.fn()} title="Titre">contenu</Modal>)
    expect(screen.getByText('Titre').closest('div[class*="rounded-lg"]')).not.toHaveClass('bg-surface')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/Modal.test.tsx`
Expected: FAIL on the last test — current `Modal.tsx` uses `bg-surface`.

- [ ] **Step 3: Update `src/components/ui/Modal.tsx`**

```tsx
import type { ReactNode } from 'react'
import { useEffect } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

export function Modal({ open, onClose, title, children }: Props) {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[var(--text-1)]/40" onClick={onClose} />
      <div className="relative z-10 bg-[var(--bg-card)] border border-[var(--border)] rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
          <h3 className="text-sm font-semibold text-[var(--text-1)]">{title}</h3>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-1)] text-lg leading-none">×</button>
        </div>
        <div className="overflow-y-auto p-4 flex-1">{children}</div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/Modal.test.tsx`
Expected: PASS

- [ ] **Step 5: Run the full suite**

Run: `npx vitest run`
Expected: no new failures (`ChangeAircraftModal`, `FleetImportModal`, `AddPerfAerodromeModal`, `AerodromeQuickEditModal` each roll their own overlay markup rather than wrapping `Modal`, so they're unaffected by this change and already use `var(--...)` tokens — verified in Task 12).

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/Modal.tsx src/__tests__/components/Modal.test.tsx
git commit -m "feat: restyle Modal for the light theme, fix dead Tailwind classes"
```

---

### Task 6: TabBar pill restyle

**Files:**
- Modify: `src/components/ui/Tabs.tsx`
- Test: `src/__tests__/components/Tabs.test.tsx`

**Interfaces:**
- Consumes: nothing new (same `TabBarProps`/`TabPanelProps`).
- Produces: same public API. Active tab is now a filled amber pill instead of an amber underline.

- [ ] **Step 1: Write the failing test**

```tsx
// src/__tests__/components/Tabs.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TabBar } from '../../components/ui/Tabs'

const tabs = [{ key: 'a', label: 'Vols' }, { key: 'b', label: 'Carbu' }]

describe('TabBar', () => {
  it('renders a button per tab and calls onChange when clicked', async () => {
    const onChange = vi.fn()
    render(<TabBar tabs={tabs} active="a" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Carbu' }))
    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('renders a badge next to the tab label when provided', () => {
    render(<TabBar tabs={[{ key: 'a', label: 'Vols', badge: 2 }]} active="a" onChange={vi.fn()} />)
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('gives the active tab a filled pill instead of an underline', () => {
    render(<TabBar tabs={tabs} active="a" onChange={vi.fn()} />)
    const active = screen.getByRole('button', { name: 'Vols' })
    expect(active).not.toHaveClass('border-b-2')
    expect(active.className).toMatch(/bg-\[var\(--amber\)\]/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/Tabs.test.tsx`
Expected: FAIL on the third test — current `Tabs.tsx` uses `border-b-2` underline styling, no amber background fill.

- [ ] **Step 3: Update `src/components/ui/Tabs.tsx`**

```tsx
import type { ReactNode } from 'react'

interface Tab {
  key: string
  label: string
  badge?: string | number   // optional badge on tab
}

interface TabBarProps {
  tabs: Tab[]
  active: string
  onChange: (key: string) => void
  className?: string
}

export function TabBar({ tabs, active, onChange, className = '' }: TabBarProps) {
  return (
    <div className={`flex gap-1 ${className}`}>
      {tabs.map(tab => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={`
            px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors
            focus:outline-none
            ${active === tab.key
              ? 'bg-[var(--amber)] text-white'
              : 'text-[var(--text-muted)] hover:text-[var(--text-1)] hover:bg-[var(--bg-inset)]'
            }
          `}
        >
          {tab.label}
          {tab.badge !== undefined && (
            <span className="ml-1.5 px-1.5 py-0.5 text-xs bg-[var(--bg-inset)] rounded-full">
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

interface TabPanelProps {
  children: ReactNode
  className?: string
}

export function TabPanel({ children, className = '' }: TabPanelProps) {
  return <div className={`flex-1 overflow-auto ${className}`}>{children}</div>
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/Tabs.test.tsx`
Expected: PASS

- [ ] **Step 5: Run the full suite**

Run: `npx vitest run`
Expected: `AppChrome.test.tsx`'s `getByText('Vols')`/`getByText('Perf')` assertions still pass (text unchanged, only the wrapping button's classes changed).

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/Tabs.tsx src/__tests__/components/Tabs.test.tsx
git commit -m "feat: restyle TabBar with filled pill tabs instead of underline"
```

---

### Task 7: FlightTabStrip pill restyle

**Files:**
- Modify: `src/components/ui/FlightTabStrip.tsx`

**Interfaces:**
- Consumes: nothing new (same `FlightTabStripProps`).
- Produces: same public API. Active branch tab becomes a filled pill matching `Tabs.tsx`'s treatment, instead of a card-like raised tab.

`src/__tests__/components/FlightTabStrip.test.tsx` already exists and asserts only on text/role/behavior (verified by reading it — no className or DOM-shape assertions), so this task doesn't need new tests; the existing 15 tests are the regression guard.

- [ ] **Step 1: Confirm the existing test suite passes before changing anything**

Run: `npx vitest run src/__tests__/components/FlightTabStrip.test.tsx`
Expected: PASS (15 tests, all green, establishing the baseline).

- [ ] **Step 2: Update `src/components/ui/FlightTabStrip.tsx`**

```tsx
import { useState } from 'react'
import type { ReactNode } from 'react'

interface FlightTabStripProps {
  branches: { id: string; label: string; closable?: boolean }[]
  activeId: string
  onSelect: (id: string) => void
  onRename?: (id: string, label: string) => void
  onAdd?: () => void
  onClose?: (id: string) => void
  renderBadge?: (id: string) => ReactNode
  className?: string
}

export function FlightTabStrip({ branches, activeId, onSelect, onRename, onAdd, onClose, renderBadge, className = '' }: FlightTabStripProps) {
  const [editingId, setEditingId] = useState<string | null>(null)

  return (
    <div className={`flex items-center gap-1.5 px-3 py-2 overflow-x-auto ${className}`}>
      {branches.map(b => (
        <div
          key={b.id}
          role="button"
          tabIndex={0}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm cursor-pointer select-none transition-colors ${
            b.id === activeId
              ? 'bg-[var(--amber)] text-white'
              : 'text-[var(--text-muted)] hover:text-[var(--text-1)] hover:bg-[var(--bg-inset)]'
          }`}
          onClick={() => onSelect(b.id)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onSelect(b.id)
            }
          }}
        >
          {onRename && editingId === b.id ? (
            <input
              autoFocus
              defaultValue={b.label}
              className="w-20 bg-transparent border-b border-white text-xs focus:outline-none"
              onBlur={e => { onRename(b.id, e.target.value || b.label); setEditingId(null) }}
              onKeyDown={e => {
                e.stopPropagation()
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                if (e.key === 'Escape') setEditingId(null)
              }}
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <span onDoubleClick={onRename ? () => setEditingId(b.id) : undefined}>{b.label}</span>
          )}
          {renderBadge?.(b.id)}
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
        </div>
      ))}
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="px-2 py-1 text-sm rounded-md border border-dashed border-[var(--border-strong)] text-[var(--text-dim)] hover:text-[var(--amber)] hover:border-[var(--amber)] transition-colors"
        >
          +
        </button>
      )}
    </div>
  )
}
```

(Rename input's underline changes from `border-[var(--amber)]` to `border-white` because the active-tab background is now amber-filled — white text/underline reads correctly on that background; the close button drops its own amber/red hover color in favor of `opacity` since it now sits on a colored pill when active. The "+" button gets a dashed border matching the spec's `+` affordance elsewhere, e.g. "+ Ajouter un segment".)

- [ ] **Step 3: Run the test suite to confirm nothing broke**

Run: `npx vitest run src/__tests__/components/FlightTabStrip.test.tsx`
Expected: PASS (same 15 tests, unmodified, still green — confirms the restyle is text/role/behavior-neutral).

- [ ] **Step 4: Run the full suite**

Run: `npx vitest run`
Expected: no new failures (`BranchesPanel.test.tsx`, `FuelPanel.test.tsx`, `PerfPanel.test.tsx` all consume `FlightTabStrip` and only assert on text/role).

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/FlightTabStrip.tsx
git commit -m "feat: restyle FlightTabStrip with filled pill tabs"
```

---

### Task 8: Segment timeline (SegmentsSection) + chevron icon (SegmentCard)

**Files:**
- Modify: `src/components/ui/SegmentsSection.tsx`
- Modify: `src/components/ui/SegmentCard.tsx`
- Test: `src/__tests__/components/SegmentsSection.test.tsx` (add one test, keep the existing 7)

**Interfaces:**
- Consumes: `ChevronIcon` from `src/components/ui/icons.tsx` (Task 2).
- Produces: same public API for both components. `SegmentsSection` now renders a `data-testid="segment-timeline-dot"` element per ENROUTE segment (new, additive — doesn't change existing behavior).

- [ ] **Step 1: Write the new failing test (added to the existing file)**

Add to `src/__tests__/components/SegmentsSection.test.tsx`, inside the existing `describe('SegmentsSection', ...)` block:

```tsx
  it('renders one timeline dot per ENROUTE segment', () => {
    const segments = [makeSegment({ id: 's1' }), makeSegment({ id: 's2' }), makeSegment({ id: 's3', role: 'ALTERNATE' })]
    render(<SegmentsSection branch={makeBranch(segments)} tas={120} onChange={vi.fn()} />)
    expect(screen.getAllByTestId('segment-timeline-dot')).toHaveLength(2)
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/components/SegmentsSection.test.tsx`
Expected: FAIL — `getAllByTestId('segment-timeline-dot')` finds nothing.

- [ ] **Step 3: Update `src/components/ui/SegmentsSection.tsx`**

```tsx
import type { FlightBranch, FlightSegment } from '../../types'
import { SegmentCard } from './SegmentCard'
import { Button } from './Button'

interface SegmentsSectionProps {
  branch: FlightBranch
  tas: number
  onChange: (branch: FlightBranch) => void
}

export function SegmentsSection({ branch, tas, onChange }: SegmentsSectionProps) {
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
          <div className="flex flex-col items-center pt-2" aria-hidden="true">
            <span data-testid="segment-timeline-dot" className="w-2 h-2 rounded-full bg-[var(--amber)] flex-shrink-0" />
            {idx < enrouteSegments.length - 1 && (
              <span className="w-px flex-1 bg-[var(--border)] my-0.5" />
            )}
          </div>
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

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/components/SegmentsSection.test.tsx`
Expected: PASS (8 tests — the 7 original plus the new one).

- [ ] **Step 5: Update `src/components/ui/SegmentCard.tsx`'s collapse chevron**

In `src/components/ui/SegmentCard.tsx`, add the import and replace the glyph:

```tsx
import { ChevronIcon } from './icons'
```

Replace:

```tsx
        <button
          type="button"
          onClick={() => setCollapsed(c => !c)}
          aria-label={collapsed ? 'Déplier segment' : 'Replier segment'}
          className="text-[var(--text-dim)] hover:text-[var(--text-1)] px-1">
          {collapsed ? '▸' : '▾'}
        </button>
```

with:

```tsx
        <button
          type="button"
          onClick={() => setCollapsed(c => !c)}
          aria-label={collapsed ? 'Déplier segment' : 'Replier segment'}
          className="text-[var(--text-dim)] hover:text-[var(--text-1)] px-1">
          <ChevronIcon direction={collapsed ? 'up' : 'down'} />
        </button>
```

(The `aria-label` already carries the accessible name independent of the visible glyph, so `SegmentCard.test.tsx`'s `getByRole('button', { name: /replier segment/i })` / `/déplier segment/i` queries are unaffected — confirmed by reading the existing test file.)

- [ ] **Step 6: Run the full suite**

Run: `npx vitest run`
Expected: no new failures.

- [ ] **Step 7: Commit**

```bash
git add src/components/ui/SegmentsSection.tsx src/components/ui/SegmentCard.tsx src/__tests__/components/SegmentsSection.test.tsx
git commit -m "feat: render segments as a dot-and-line timeline, swap collapse glyph for icon"
```

---

### Task 9: `useMediaQuery` hook

**Files:**
- Create: `src/lib/useMediaQuery.ts`
- Test: `src/__tests__/lib/useMediaQuery.test.ts`
- Modify: `src/__tests__/setup.ts` (default `matchMedia` polyfill)

**Interfaces:**
- Produces: `useMediaQuery(query: string): boolean` — used by `AppChrome` in Task 10 as `useMediaQuery('(min-width: 768px)')`.

- [ ] **Step 1: Add the `matchMedia` polyfill to test setup first**

`window.matchMedia` doesn't exist in jsdom by default. Every existing test that renders `AppChrome` (or anything else that will call the new hook) needs a safe default, so this goes in first, before the hook itself is used anywhere. Append to `src/__tests__/setup.ts`:

```typescript
// jsdom does not implement matchMedia. Default to "matches: true" so
// components using useMediaQuery('(min-width: 768px)') render their
// desktop variant unless a test explicitly overrides this.
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  })
}
```

- [ ] **Step 2: Write the failing hook test**

```typescript
// src/__tests__/lib/useMediaQuery.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useMediaQuery } from '../../lib/useMediaQuery'

describe('useMediaQuery', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns the current matchMedia() result on mount', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false, media: '(min-width: 768px)', onchange: null,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
      addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList)

    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'))
    expect(result.current).toBe(false)
  })

  it('updates when the media query change event fires', () => {
    let changeHandler: (e: MediaQueryListEvent) => void = () => {}
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: true, media: '(min-width: 768px)', onchange: null,
      addEventListener: (_: string, handler: (e: MediaQueryListEvent) => void) => { changeHandler = handler },
      removeEventListener: vi.fn(),
      addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList)

    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'))
    expect(result.current).toBe(true)

    act(() => { changeHandler({ matches: false } as MediaQueryListEvent) })
    expect(result.current).toBe(false)
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/__tests__/lib/useMediaQuery.test.ts`
Expected: FAIL with "Failed to resolve import '../../lib/useMediaQuery'"

- [ ] **Step 4: Create `src/lib/useMediaQuery.ts`**

```typescript
import { useEffect, useState } from 'react'

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)

  useEffect(() => {
    const mql = window.matchMedia(query)
    setMatches(mql.matches)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [query])

  return matches
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/__tests__/lib/useMediaQuery.test.ts`
Expected: PASS

- [ ] **Step 6: Run the full suite**

Run: `npx vitest run`
Expected: no new failures — the setup.ts polyfill only activates when `window.matchMedia` is missing, and is harmless to every test that doesn't touch it.

- [ ] **Step 7: Commit**

```bash
git add src/lib/useMediaQuery.ts src/__tests__/lib/useMediaQuery.test.ts src/__tests__/setup.ts
git commit -m "feat: add useMediaQuery hook with a jsdom matchMedia polyfill"
```

---

### Task 10: AppChrome responsive rework

**Files:**
- Modify: `src/components/AppChrome.tsx`
- Modify: `src/__tests__/components/AppChrome.test.tsx`

**Interfaces:**
- Consumes: `useMediaQuery` (Task 9), `PrintIcon`/`DownloadIcon` (Task 2), `TabBar` (Task 6).
- Produces: same public `AppChromeProps` — no signature change, purely internal render logic.

- [ ] **Step 1: Update the JSON button test to match the new accessible name**

In `src/__tests__/components/AppChrome.test.tsx`, change:

```typescript
    fireEvent.click(screen.getByRole('button', { name: '↓ JSON' }))
```

to:

```typescript
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }))
```

- [ ] **Step 2: Add new mobile-nav tests to `src/__tests__/components/AppChrome.test.tsx`**

Add a new `describe` block at the end of the file, before the closing of the file (after the existing `describe('AppChrome — impression', ...)` block):

```tsx
describe('AppChrome — mobile nav', () => {
  const mockMobile = () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false, media: '(min-width: 768px)', onchange: null,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
      addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList)
  }

  it('renders dossier tabs in a bottom tab bar instead of the top row when narrow', () => {
    mockMobile()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.getByTestId('mobile-tab-bar')).toBeInTheDocument()
    expect(screen.getByTestId('mobile-tab-bar')).toHaveTextContent('Vols')
    expect(screen.getByTestId('mobile-tab-bar')).toHaveTextContent('Perf')
  })

  it('does not render the bottom tab bar on the home screen', () => {
    mockMobile()
    render(<AppChrome screen="home" dossier={null} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} />)
    expect(screen.queryByTestId('mobile-tab-bar')).not.toBeInTheDocument()
  })

  it('calls onSetTab when a bottom tab bar button is clicked', async () => {
    mockMobile()
    const onSetTab = vi.fn()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={onSetTab} />)
    fireEvent.click(screen.getByTestId('mobile-tab-bar').querySelector('button[data-tab="perf"]')!)
    expect(onSetTab).toHaveBeenCalledWith('perf')
  })

  it('still shows Imprimer/JSON on mobile, in the identity block', () => {
    mockMobile()
    const onDownload = vi.fn()
    render(<AppChrome screen="dossier" dossier={makeDossier()} dossierTab="branches" onGoHome={vi.fn()} onSetTab={vi.fn()} onDownload={onDownload} />)
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }))
    expect(onDownload).toHaveBeenCalled()
  })
})
```

- [ ] **Step 3: Run tests to verify the new ones fail**

Run: `npx vitest run src/__tests__/components/AppChrome.test.tsx`
Expected: FAIL on all 4 new tests (no `mobile-tab-bar` test id exists yet) and on the JSON button test (still says `'↓ JSON'` in the component).

- [ ] **Step 4: Update `src/components/AppChrome.tsx`**

```tsx
import { useState } from 'react'
import type { FlightDossier, DossierTab, Screen } from '../types'
import { TabBar } from './ui/Tabs'
import { Button } from './ui/Button'
import { ChangeAircraftModal } from './ui/ChangeAircraftModal'
import { computeDossierTotals } from '../lib/aviation/dossierTotals'
import { totalFuelCapacity } from '../lib/aviation/wbCalc'
import { formatDuration } from '../lib/format'
import { useMediaQuery } from '../lib/useMediaQuery'
import { PrintIcon, DownloadIcon } from './ui/icons'

const DOSSIER_TABS: { key: DossierTab; label: string }[] = [
  { key: 'branches', label: 'Vols' },
  { key: 'fuel', label: 'Carbu' },
  { key: 'wb', label: 'M&C' },
  { key: 'perf', label: 'Perf' },
]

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
}

function StatBadge({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center rounded-md border border-[var(--border)] bg-[var(--bg-inset)] px-3 py-1">
      <p className="font-mono font-semibold text-sm text-[var(--text-1)]">{value}</p>
      <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">{label}</p>
    </div>
  )
}

function PrintJsonActions({ onDownload }: { onDownload?: () => void }) {
  return (
    <div className="flex gap-2">
      <Button variant="secondary" size="sm" onClick={() => window.print()}>
        <PrintIcon /> Imprimer
      </Button>
      {onDownload && (
        <Button variant="secondary" size="sm" onClick={onDownload}>
          <DownloadIcon /> JSON
        </Button>
      )}
    </div>
  )
}

export function AppChrome({ screen, dossier, dossierTab, onGoHome, onSetTab, onDownload, onUpdateName, onUpdateDate, onChangeAircraft }: AppChromeProps) {
  const [editingName, setEditingName] = useState(false)
  const [nameValue, setNameValue] = useState('')
  const [editingDate, setEditingDate] = useState(false)
  const [dateValue, setDateValue] = useState('')
  const [showChangeModal, setShowChangeModal] = useState(false)
  const isDesktop = useMediaQuery('(min-width: 768px)')

  const totals = dossier ? computeDossierTotals(dossier) : null

  const handleNameClick = () => {
    if (!dossier || !onUpdateName) return
    setNameValue(dossier.name)
    setEditingName(true)
  }

  const handleNameConfirm = () => {
    if (nameValue.trim()) onUpdateName?.(nameValue.trim())
    setEditingName(false)
  }

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleNameConfirm()
    if (e.key === 'Escape') setEditingName(false)
  }

  const handleDateClick = () => {
    if (!dossier || !onUpdateDate) return
    setDateValue(dossier.date)
    setEditingDate(true)
  }

  const handleDateConfirm = () => {
    if (dateValue) onUpdateDate?.(dateValue)
    setEditingDate(false)
  }

  const handleDateKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleDateConfirm()
    if (e.key === 'Escape') setEditingDate(false)
  }

  return (
    <header
      className="sticky top-0 z-50 flex flex-col no-print"
      style={{ backgroundColor: 'var(--bg-chrome)', borderBottom: '1px solid var(--border)' }}
    >
      {/* Thin top bar */}
      <div className="flex items-center gap-3 px-4 py-2">
        <button
          onClick={onGoHome}
          className="text-[var(--amber)] font-semibold text-sm tracking-wide hover:opacity-80 transition-opacity"
        >
          dossier de vol
        </button>
        {!dossier && (
          <span className="text-[var(--text-dim)] text-xs">préparation de vol VFR</span>
        )}
        {screen !== 'home' && (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={onGoHome}>
            ← Accueil
          </Button>
        )}
      </div>

      {/* Dossier block — identité + synthèse */}
      {dossier && totals && (
        <div className="px-4 py-3 border-t border-[var(--border)] flex flex-col gap-2.5">
          {/* Row 1 — identité */}
          <div className="flex items-center gap-3 flex-wrap">
            {editingName ? (
              <input
                autoFocus
                value={nameValue}
                onChange={e => setNameValue(e.target.value)}
                onBlur={handleNameConfirm}
                onKeyDown={handleNameKeyDown}
                className="text-sm bg-transparent border-b border-[var(--amber)] text-[var(--text-2)] focus:outline-none flex-1 min-w-0"
              />
            ) : (
              <span
                className={`text-[var(--text-2)] text-sm truncate flex-1 min-w-0 ${onUpdateName ? 'cursor-pointer hover:text-[var(--text-1)]' : ''}`}
                onClick={handleNameClick}
                title={onUpdateName ? 'Cliquer pour renommer' : undefined}
              >
                {dossier.name}
              </span>
            )}

            {editingDate ? (
              <input
                autoFocus
                type="date"
                value={dateValue}
                onChange={e => setDateValue(e.target.value)}
                onBlur={handleDateConfirm}
                onKeyDown={handleDateKeyDown}
                className="text-xs bg-transparent border-b border-[var(--amber)] text-[var(--text-2)] focus:outline-none shrink-0"
              />
            ) : (
              <span
                className={`text-[var(--text-dim)] text-xs shrink-0 ${onUpdateDate ? 'cursor-pointer hover:text-[var(--text-1)]' : ''}`}
                onClick={handleDateClick}
                title={onUpdateDate ? 'Cliquer pour modifier' : undefined}
              >
                {dossier.date}
              </span>
            )}

            <div className="flex flex-col shrink-0 leading-tight">
              <span className="text-[var(--text-2)] text-xs">
                {dossier.aircraft.name} · {dossier.aircraft.registration}
              </span>
              <span className="text-[var(--text-dim)] text-[10px] font-mono">
                {dossier.aircraft.characteristics.regimes[0].speed} kt ·{' '}
                {formatDuration(
                  (totalFuelCapacity(dossier.aircraft.massBalance) / dossier.aircraft.characteristics.regimes[0].fuelBurn) * 60
                )}{' '}
                autonomie
              </span>
            </div>
            {onChangeAircraft && (
              <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setShowChangeModal(true)}>
                Changer
              </Button>
            )}
            {!isDesktop && <div className="ml-auto shrink-0"><PrintJsonActions onDownload={onDownload} /></div>}
          </div>

          {/* Row 2 — synthèse + actions (desktop) */}
          <div className="flex items-center gap-2 flex-wrap">
            <StatBadge label="Branches" value={String(totals.branchCount)} />
            <StatBadge label="Distance" value={`${totals.totalDistanceNm.toFixed(0)} nm`} />
            <StatBadge label="Temps brut" value={formatDuration(totals.totalRawTimeMin)} />
            {isDesktop && <div className="ml-auto"><PrintJsonActions onDownload={onDownload} /></div>}
          </div>
        </div>
      )}

      {/* Desktop: tab row + actions already rendered above; Mobile: bottom tab bar */}
      {isDesktop && screen === 'dossier' && dossier && (
        <TabBar
          tabs={DOSSIER_TABS}
          active={dossierTab}
          onChange={(key) => onSetTab(key as DossierTab)}
          className="px-4 pb-2"
        />
      )}
      {!isDesktop && screen === 'dossier' && dossier && (
        <nav
          data-testid="mobile-tab-bar"
          className="fixed left-0 right-0 bottom-0 z-50 h-16 flex bg-[var(--bg-card)] border-t border-[var(--border)] no-print"
        >
          {DOSSIER_TABS.map(t => (
            <button
              key={t.key}
              data-tab={t.key}
              onClick={() => onSetTab(t.key)}
              className={`flex-1 flex flex-col items-center justify-center gap-1 text-xs ${
                t.key === dossierTab ? 'text-[var(--amber)] font-semibold' : 'text-[var(--text-muted)]'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${t.key === dossierTab ? 'bg-[var(--amber)]' : 'bg-transparent'}`} />
              {t.label}
            </button>
          ))}
        </nav>
      )}
      {showChangeModal && dossier && onChangeAircraft && (
        <ChangeAircraftModal
          currentAircraftId={dossier.aircraft.id}
          onConfirm={onChangeAircraft}
          onClose={() => setShowChangeModal(false)}
        />
      )}
    </header>
  )
}
```

Note: `DossierScreen.tsx` (the content area under `AppChrome`) already scrolls independently inside its own container (`flex-1 overflow-auto` in each panel) — the mobile bottom nav is `position: fixed`, so the last card in any tab can still end up visually behind it. That padding fix belongs to whichever screen renders the scrollable content; call it out in Task 12's verification pass rather than guessing at a pixel value here, since it depends on the actual rendered height once this task's markup exists.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/components/AppChrome.test.tsx`
Expected: PASS — all original tests (desktop-default via the Task 9 polyfill) plus the 4 new mobile tests.

- [ ] **Step 6: Run the full suite**

Run: `npx vitest run`
Expected: no new failures.

- [ ] **Step 7: Commit**

```bash
git add src/components/AppChrome.tsx src/__tests__/components/AppChrome.test.tsx
git commit -m "feat: make AppChrome device-adaptive with a mobile bottom tab bar"
```

---

### Task 11: BranchesPanel — map behind a modal, light basemap

**Files:**
- Modify: `src/features/branches/BranchesPanel.tsx`
- Modify: `src/__tests__/branches/BranchesPanel.test.tsx`

**Interfaces:**
- Consumes: `Modal` (Task 5), `MapPinIcon` (Task 2).
- Produces: same public `Props` for `BranchesPanel` — no signature change.

- [ ] **Step 1: Update the existing "renders the map" test to open the modal first**

In `src/__tests__/branches/BranchesPanel.test.tsx`, replace:

```typescript
    it('renders the map', () => {
      render(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.getByTestId('map')).toBeInTheDocument()
    })
```

with:

```typescript
    it('does not render the map until "Voir la carte" is clicked', () => {
      render(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      expect(screen.queryByTestId('map')).not.toBeInTheDocument()
    })

    it('renders the map in a modal after clicking "Voir la carte"', async () => {
      render(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await userEvent.click(screen.getByText(/Voir la carte/i))
      expect(screen.getByTestId('map')).toBeInTheDocument()
    })

    it('closes the map modal', async () => {
      render(<BranchesPanel branches={[makeBranch()]} aircraft={aircraftStub} onUpdate={vi.fn()} />)
      await userEvent.click(screen.getByText(/Voir la carte/i))
      expect(screen.getByTestId('map')).toBeInTheDocument()
      await userEvent.click(screen.getByText('×'))
      expect(screen.queryByTestId('map')).not.toBeInTheDocument()
    })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/branches/BranchesPanel.test.tsx`
Expected: FAIL on all 3 — the map is still always-inline, and there's no "Voir la carte" text yet.

- [ ] **Step 3: Update `src/features/branches/BranchesPanel.tsx`**

Add the import at the top:

```tsx
import { Modal } from '../../components/ui/Modal'
import { MapPinIcon } from '../../components/ui/icons'
```

In the `BranchView` function, replace the map block:

```tsx
      <div className="h-48 flex-shrink-0">
        <MapContainer center={center} zoom={7} className="h-full w-full" style={{ backgroundColor: '#0e1217' }}>
          <TileLayer
            attribution='&copy; <a href="https://carto.com">CartoDB</a>'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            subdomains="abcd" maxZoom={19} />
          {routePositions.length >= 2 && <Polyline positions={routePositions} color="#f0a93b" weight={2} opacity={0.7} />}
          {resolved.filter(r => r.aero).map(({ a, aero }) => (
            <Marker key={a.id} position={[aero!.lat, aero!.lng]} icon={ROLE_ICONS[a.role]}>
              <Popup>{ROLE_LABELS[a.role]} — {a.identifier} — {aero!.name}</Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
```

with a toggle button (state added below) plus a modal-rendered map:

```tsx
      <button
        type="button"
        onClick={() => setShowMap(true)}
        className="flex items-center justify-between mx-4 mt-3 px-3.5 py-2.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border)] text-[var(--amber)] text-sm font-semibold"
      >
        <span className="flex items-center gap-2"><MapPinIcon /> Voir la carte</span>
        <span className="font-mono">{totalDistNm} nm</span>
      </button>

      {showMap && (
        <Modal open onClose={() => setShowMap(false)} title={`Carte — ${branch.label}`}>
          <div className="h-56 -m-4">
            <MapContainer center={center} zoom={7} className="h-full w-full">
              <TileLayer
                attribution='&copy; <a href="https://carto.com">CartoDB</a>'
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                subdomains="abcd" maxZoom={19} />
              {routePositions.length >= 2 && <Polyline positions={routePositions} color="#c1652f" weight={2} opacity={0.8} />}
              {resolved.filter(r => r.aero).map(({ a, aero }) => (
                <Marker key={a.id} position={[aero!.lat, aero!.lng]} icon={ROLE_ICONS[a.role]}>
                  <Popup>{ROLE_LABELS[a.role]} — {a.identifier} — {aero!.name}</Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </Modal>
      )}
```

Add `const [showMap, setShowMap] = useState(false)` next to the existing `const [showAddAero, setShowAddAero] = useState(false)` line in `BranchView`.

The old "Distance totale" toolbar row (`<div className="px-4 py-2 border-b ...">`) is now redundant with the distance shown on the map-toggle button — remove that toolbar `<div>` block entirely, but keep its "Supprimer vol" button by moving it to the top of the `flex-1 overflow-auto` content area:

```tsx
      <div className="flex-1 overflow-auto p-4 space-y-6">
        {!isOnly && (
          <div className="flex justify-end">
            <Button variant="danger" size="sm" onClick={onDelete}>Supprimer vol</Button>
          </div>
        )}
        {/* Aérodromes */}
        ...
```

(remove the old standalone toolbar `<div className="px-4 py-2 border-b ...">...</div>` block that contained "Distance totale" and the old placement of "Supprimer vol").

Route line and marker colors switch from the old dark-theme literals (`#f0a93b` amber, dark tile layer) to the new palette's amber (`#c1652f`, the sRGB approximation of `oklch(0.58 0.16 50)` — Leaflet's `color` prop requires a browser-parseable color string; unlike the manifest, `react-leaflet`'s `Polyline` passes this straight to Leaflet's own SVG renderer which doesn't reliably support `oklch()` across the browser matrix Leaflet targets, so this one stays a literal hex) and a light CartoDB basemap (`light_all` instead of `dark_all`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/branches/BranchesPanel.test.tsx`
Expected: PASS — all tests, including the 3 new/updated map tests. (The "Supprimer vol" tests still pass since the button still renders with the same text, just moved.)

- [ ] **Step 5: Run the full suite**

Run: `npx vitest run`
Expected: no new failures.

- [ ] **Step 6: Commit**

```bash
git add src/features/branches/BranchesPanel.tsx src/__tests__/branches/BranchesPanel.test.tsx
git commit -m "feat: move the branch map behind a modal, light basemap and updated colors"
```

---

### Task 12: Cascade verification pass

**Files:** none modified unless a problem is found (in which case: fix inline, following the same token/primitive patterns established in Tasks 1–11).

This task confirms the "zero code changes needed" claim from the File Structure section actually holds now that Tasks 1–11 are done, and does a manual pass for anything grep couldn't catch (inline `style={{ backgroundColor: ... }}` literals, SVG `fill`/`stroke` attributes, etc.).

- [ ] **Step 1: Run the full automated suite**

Run: `npx vitest run`
Expected: 100% pass, same or greater test count than before Task 1.

- [ ] **Step 2: Re-run the hardcoded-color greps from the design investigation to confirm no new regressions**

```bash
grep -rn "#[0-9a-fA-F]\{3,6\}\b" src --include="*.tsx" --include="*.ts" | grep -v assets
grep -rn "bg-elevated\|border-border\b\|text-text\b\|text-danger\|bg-surface\|ring-brand\|bg-brand" src
```

Expected: the first command returns only `src/features/branches/BranchesPanel.tsx` (the Leaflet colors intentionally kept as literals per Task 11) and `src/components/ui/Button.tsx` should return nothing now (hardcoded hex was removed in Task 3). The second command returns nothing (Modal and Select were fixed in Tasks 4–5). If either command shows something unexpected, fix that file to use the `var(--...)` tokens, matching the pattern from the nearest already-updated primitive, then re-run.

- [ ] **Step 3: Manually verify each screen in the dev server**

Run: `npm run dev`, open the app, and check each of the following renders with the light palette (cream page background, near-white cards, amber accents), with no leftover dark-theme visual artifacts:

- Home screen (fleet cards, aerodrome-DB teaser, drag-drop zone) — confirm Export/Import/Dupliquer/delete actions are all still present and usable.
- Dossier → Branches tab (aerodrome list, "Voir la carte" button, segment timeline).
- Dossier → Carbu (Fuel) tab.
- Dossier → M&C (WB) tab, including the centering envelope SVG (its `stroke`/`fill` attributes already reference `var(--...)` tokens directly — confirmed by reading `WBPanel.tsx` — so it repaints automatically, but visually confirm the SVG axes/legend are readable against the new light card background).
- Dossier → Perf tab, including `AerodromeWeatherCard`, `AerodromeTerrainCard`, `PerfResultCard`.
- Aircraft Editor screen.
- Aerodrome DB screen.
- Each modal: Change Aircraft, Fleet Import, Add Perf Aerodrome, Aerodrome Quick Edit, Add Aerodrome (inside Branches).
- Resize the browser window across the 768px breakpoint on a dossier screen and confirm the top tab row swaps for the bottom tab bar (Task 10) and the last card in each tab isn't hidden behind the bottom bar — if it is, add bottom padding to that panel's scroll container (e.g. `pb-20` on mobile) in the affected screen file(s) and re-check.
- Print preview (Ctrl/Cmd+P) — confirm it's still black-on-white, unaffected by any of the above (per Global Constraints).

- [ ] **Step 4: Commit any fixes found**

If Step 2 or Step 3 surfaced anything, stage exactly the files changed and commit:

```bash
git add <files>
git commit -m "fix: address remaining dark-theme artifacts found in verification pass"
```

If nothing was found, no commit is needed for this task — proceed to Task 13.

---

### Task 13: Final full-suite regression run

**Files:** none.

- [ ] **Step 1: Run the full test suite one more time**

Run: `npx vitest run`
Expected: 100% pass.

- [ ] **Step 2: Run the linter**

Run: `npm run lint`
Expected: no errors (the icon components, hook, and restyled primitives should all satisfy the existing ESLint config without special-casing).

- [ ] **Step 3: Run a production build**

Run: `npm run build`
Expected: builds successfully — this catches any TypeScript errors across the whole app that `vitest` alone wouldn't (e.g. an unused import left behind after a restyle).

- [ ] **Step 4: Review the full diff one last time**

Run: `git log --oneline docs/superpowers/specs/2026-07-23-vfr-redesign-design.md..HEAD` to list every commit made by this plan, then `git diff master...HEAD --stat` to confirm the changed-files list matches the "Modified files" section at the top of this plan — no unexpected files, nothing missed.

No commit for this task — it's verification-only. If the branch is ready, hand off to `superpowers:finishing-a-development-branch` for merge/PR.
