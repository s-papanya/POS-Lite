import { describe, expect, it } from 'vitest'
import { clipSrc, clipTooLong } from './stepClip'

describe('step clips', () => {
  it('allows up to 15 seconds, with what phones add', () => {
    expect(clipTooLong(15.03)).toBe(false)
    expect(clipTooLong(15.5)).toBe(false)
    expect(clipTooLong(16)).toBe(true)
    // A clip this browser cannot read is left to the size limit.
    expect(clipTooLong(null)).toBe(false)
  })

  it('asks for the first frame', () => {
    expect(clipSrc('/media/a.mp4')).toBe('/media/a.mp4#t=0.1')
  })
})
