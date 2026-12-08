// Limits shared by the recorder (web), the API and eval/.

/** Longest take the recorder allows. */
export const MAX_SECONDS = 120
/** Raw clip cap. Base64 adds ~33% and the Gemini Developer API caps an inline request at 20 MB. */
export const MAX_INLINE_BYTES = 14 * 1024 * 1024
/** Video types the bucket and Gemini both accept. */
export const VIDEO_MIME_TYPES = ['video/webm', 'video/mp4', 'video/quicktime'] as const
/** A spoken code is valid this long after the server issues it (preview + 2 min take + slack). */
export const CODE_TTL_SECONDS = 15 * 60

/** Gemini wants the bare container type, e.g. "video/webm", not the codec string. */
export const baseMime = (type: string | null | undefined): string => (type || 'video/webm').split(';')[0]!.trim()
export const extFor = (type: string | null | undefined): string => {
  const m = baseMime(type)
  return m === 'video/mp4' ? 'mp4' : m === 'video/quicktime' ? 'mov' : 'webm'
}
