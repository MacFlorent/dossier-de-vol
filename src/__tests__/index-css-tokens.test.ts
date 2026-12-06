/// <reference types="node" />
import { describe, it, expect } from 'vitest'
import { readFileSync, globSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8')

describe('index.css design tokens', () => {
  it('uses the light paper palette, not the old dark palette', () => {
    expect(css).toContain('--color-app: oklch(0.93 0.012 75)')
    expect(css).toContain('--color-card: oklch(0.99 0.005 75)')
    expect(css).toContain('--color-inset: oklch(0.93 0.012 75)')
    expect(css).toContain('--color-line: oklch(0.85 0.015 75)')
    expect(css).toContain('--color-line-strong: oklch(0.75 0.02 75)')
    expect(css).toContain('--color-ink: oklch(0.2 0.02 260)')
    expect(css).toContain('--color-ink-2: oklch(0.3 0.02 260)')
    expect(css).toContain('--color-muted: oklch(0.5 0.02 260)')
    expect(css).toContain('--color-dim: oklch(0.58 0.02 260)')
    expect(css).toContain('--color-amber: oklch(0.58 0.16 50)')
    expect(css).toContain('--color-amber-btn: oklch(0.58 0.16 50)')
    expect(css).toContain('--color-amber-dark: oklch(0.4 0.16 50)')
    expect(css).toContain('--color-blue: oklch(0.45 0.1 250)')
    expect(css).toContain('--color-green: oklch(0.5 0.13 150)')
    expect(css).toContain('--color-red: oklch(0.55 0.18 25)')
    expect(css).not.toContain('#0e1217')
    expect(css).not.toContain('#2a2e35')
  })

  it('loads IBM Plex Sans at weight 700 for the mock\'s bold headings', () => {
    expect(css).toMatch(/IBM\+Plex\+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400/)
  })

  it('n’utilise plus de variables CSS arbitraires dans les composants', () => {
    // Every source file, .ts included (inline styles, chart colours); not this file, which quotes the patterns.
    const self = resolve(__filename)
    const offenders = globSync('src/**/*.{ts,tsx}')
      .filter(f => resolve(f) !== self)
      .filter(f => /\[var\(--|var\(--(?!color-|font-)/.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })

  it('donne ses sauts de page à l’impression, et seulement à l’impression', () => {
    const start = css.indexOf('@media print {')
    // Le bloc se termine à l’accolade fermante de même niveau.
    let depth = 0
    let end = start
    for (let i = css.indexOf('{', start); i < css.length; i++) {
      if (css[i] === '{') depth++
      if (css[i] === '}' && --depth === 0) { end = i; break }
    }
    const printBlock = css.slice(start, end)
    const outside = css.slice(0, start) + css.slice(end)
    expect(printBlock).toMatch(/\.print-sheet \+ \.print-sheet\s*\{[^}]*break-before:\s*page/)
    expect(printBlock).toMatch(/\.no-print-break\s*\{[^}]*break-inside:\s*avoid/)
    expect(outside).not.toContain('.print-sheet')
    expect(outside).not.toContain('.no-print-break')
  })
})
