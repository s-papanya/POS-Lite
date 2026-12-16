import { describe, expect, it } from 'vitest'
import { youtubeEmbedUrl, youtubeId } from './youtube'

describe('youtubeId', () => {
  it('reads the id from the links people paste', () => {
    for (const link of [
      'https://youtu.be/dQw4w9WgXcQ?si=share',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'm.youtube.com/watch?v=dQw4w9WgXcQ&t=1s',
      'https://youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
    ]) {
      expect(youtubeId(link), link).toBe('dQw4w9WgXcQ')
    }
  })

  it('rejects other sites and broken links', () => {
    for (const link of ['https://vimeo.com/123', 'https://youtu.be/', 'https://youtube.com.evil.io/watch?v=dQw4w9WgXcQ', '']) {
      expect(youtubeId(link), link).toBeNull()
    }
    expect(youtubeEmbedUrl('dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0')
  })
})
