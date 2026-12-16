/** A step's clip loops like a GIF, so it is kept short. The API checks the size too. */
export const MAX_STEP_CLIP_SECONDS = 15
export const MAX_STEP_CLIP_BYTES = 20 * 1024 * 1024

/** Phones record a little over the length shown (15.03 s); allow that. */
export function clipTooLong(seconds: number | null): boolean {
  return seconds !== null && seconds > MAX_STEP_CLIP_SECONDS + 0.5
}

/** `#t=0.1` makes iPhones show the first frame instead of a blank box before playing. */
export const clipSrc = (url: string) => `${url}#t=0.1`
