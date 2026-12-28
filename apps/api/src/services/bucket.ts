// Listing and deleting files in a Supabase bucket, shared by the clips and the private bucket.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { StoredFile } from '../ports.ts'

type Bucket = ReturnType<SupabaseClient['storage']['from']>
const PAGE = 1000

/** Every file under a folder. Supabase lists one level at a time; a folder comes back without an id. */
export async function listFiles(bucket: Bucket, folder: string): Promise<StoredFile[]> {
  const out: StoredFile[] = []
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await bucket.list(folder, { limit: PAGE, offset })
    if (error) throw error
    for (const item of data) {
      const path = `${folder}/${item.name}`
      if (item.id) out.push({ path, createdAt: new Date(item.created_at!) })
      else out.push(...(await listFiles(bucket, path)))
    }
    if (data.length < PAGE) return out
  }
}

/** Deletes files. One that is already gone is not an error. */
export async function removeFiles(bucket: Bucket, paths: string | string[]): Promise<void> {
  const all = [paths].flat()
  for (let i = 0; i < all.length; i += PAGE) {
    const { error } = await bucket.remove(all.slice(i, i + PAGE))
    if (error) throw error
  }
}
