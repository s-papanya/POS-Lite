/**
 * The 11-character video id of a YouTube link, or null if it is not one. Same rules as the API
 * (apps/backend/src/schemas/media.schema.ts): youtu.be/ID, youtube.com/watch?v=ID, /shorts/, /embed/, /live/.
 */
export function youtubeId(link: string): string | null {
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '')
  const parts = url.pathname.split('/').filter(Boolean)
  let id: string | null | undefined = null
  if (host === 'youtu.be') id = parts[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') id = url.searchParams.get('v')
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0] ?? '')) id = parts[1]
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
}

/** Player address that sets no tracking cookies until the video is played. */
export const youtubeEmbedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`
