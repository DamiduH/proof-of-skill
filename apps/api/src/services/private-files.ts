// The private Supabase bucket for ID documents and test recordings. Used with the secret key only.
import { createClient } from '@supabase/supabase-js'
import type { PrivateFiles } from '../ports-rpl.ts'
import { listFiles, removeFiles } from './bucket.ts'

const missing = (error: { message: string }) =>
  String((error as { statusCode?: unknown }).statusCode ?? (error as { status?: unknown }).status) === '404' || /not found/i.test(error.message)

export function privateFiles({ url, secretKey, bucket }: { url: string; secretKey: string; bucket: string }): PrivateFiles {
  const supabase = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const files = () => supabase.storage.from(bucket)
  return {
    async createUploadUrl(path) {
      const { data, error } = await files().createSignedUploadUrl(path)
      if (error) throw error
      return data.signedUrl
    },
    async createViewUrl(path, ttlSeconds) {
      const { data, error } = await files().createSignedUrl(path, ttlSeconds)
      if (error) throw error
      return data.signedUrl
    },
    async download(path) {
      const { data, error } = await files().download(path)
      if (error) {
        if (missing(error)) return null
        throw error
      }
      return new Uint8Array(await data.arrayBuffer())
    },
    async exists(path) {
      const { error } = await files().info(path)
      if (error && !missing(error)) throw error
      return !error
    },
    remove: (paths) => removeFiles(files(), paths),
    list: (folder) => listFiles(files(), folder),
  }
}
