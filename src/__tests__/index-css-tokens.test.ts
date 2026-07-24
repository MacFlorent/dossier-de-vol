/// <reference types="node" />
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
