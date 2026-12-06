import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useMediaQuery } from '@/features/dossier/useMediaQuery'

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
    // Mimics real MediaQueryList semantics: `matches` is a live property that
    // the browser mutates before dispatching the `change` event, so the
    // subscriber's getSnapshot() (which re-reads `.matches`) observes the new
    // value rather than reading it off the event object.
    const mql = {
      matches: true, media: '(min-width: 768px)', onchange: null,
      addEventListener: (_: string, handler: (e: MediaQueryListEvent) => void) => { changeHandler = handler },
      removeEventListener: vi.fn(),
      addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList
    vi.spyOn(window, 'matchMedia').mockReturnValue(mql)

    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'))
    expect(result.current).toBe(true)

    act(() => {
      ;(mql as { matches: boolean }).matches = false
      changeHandler({ matches: false } as MediaQueryListEvent)
    })
    expect(result.current).toBe(false)
  })
})
