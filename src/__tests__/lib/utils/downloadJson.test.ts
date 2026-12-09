import { describe, it, expect, vi, afterEach } from 'vitest'
import { downloadJson } from '@/lib/utils/downloadJson'

afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(URL, 'createObjectURL')
  Reflect.deleteProperty(URL, 'revokeObjectURL')
})

describe('downloadJson', () => {
  it('clicks a temporary link with the requested filename, then revokes the URL', () => {
    const create = vi.fn(() => 'blob:fake')
    const revoke = vi.fn()
    URL.createObjectURL = create
    URL.revokeObjectURL = revoke
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    downloadJson('flotte.json', '{}')

    const clicked = click.mock.contexts[0] as HTMLAnchorElement
    expect(clicked.download).toBe('flotte.json')
    expect(clicked.href).toBe('blob:fake')
    expect(revoke).toHaveBeenCalledWith('blob:fake')
    expect(document.querySelector('a[download]')).toBeNull()
  })
})
