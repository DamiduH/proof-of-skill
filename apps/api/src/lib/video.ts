// Reads the stored file itself, so its type and length never rest on what the phone said.
import { ALL_FORMATS, BufferSource, Input } from 'mediabunny'
import { baseMime, VIDEO_MIME_TYPES } from '@pos/shared'

export interface VideoFacts {
  mimeType: string
  durationSec: number
}

/**
 * The real type and length of a clip, or null if it is not a video the app accepts.
 * Chrome's WebM recordings carry no length in the header, so it is worked out from the last frame.
 */
export async function readVideo(bytes: Uint8Array): Promise<VideoFacts | null> {
  const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(bytes) })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track) return null // sound only, or cut off before the first frame
    const mimeType = baseMime(await input.getMimeType())
    const durationSec = await track.computeDuration()
    if (!(VIDEO_MIME_TYPES as readonly string[]).includes(mimeType) || !(durationSec > 0)) return null
    return { mimeType, durationSec }
  } catch {
    return null // not a media file, or too damaged to read
  } finally {
    input.dispose()
  }
}
