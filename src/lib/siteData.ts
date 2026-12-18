// src/lib/siteData.ts
import 'server-only'
import { unstable_cache } from 'next/cache'
import { createAdminClient } from '@/utils/supabase/admin'
import { DEFAULT_CONTENT, normalizeContent, type SiteContent } from './siteContent'

export const SITE_CACHE_TAG = 'site-content'

async function readRow(): Promise<unknown> {
  // A slow database must never hold the public page hostage: give up after 4 seconds.
  const { data, error } = await createAdminClient()
    .from('site_content')
    .select('content')
    .eq('id', 1)
    .abortSignal(AbortSignal.timeout(4000))
    .retry(false)
    .maybeSingle()
  // Throwing (instead of returning null) keeps a temporary problem out of the cache.
  if (error) throw new Error(error.message)
  return data?.content ?? {}
}

// Visitors share one cached copy. It is refreshed the moment Settings -> Website is saved
// (see saveWebsiteAction), and at the latest every 10 minutes.
const readCached = unstable_cache(readRow, ['site-content-v1'], { tags: [SITE_CACHE_TAG], revalidate: 600 })

/** The website content for visitors. NEVER throws: on any problem the default site is shown. */
export async function getSiteContent(): Promise<SiteContent> {
  try {
    return normalizeContent(await readCached())
  } catch {
    return DEFAULT_CONTENT
  }
}

/** Straight from the database (not cached). Used by the admin form so it always shows the truth. */
export async function getSiteContentFresh(): Promise<{ content: SiteContent; available: boolean }> {
  try {
    return { content: normalizeContent(await readRow()), available: true }
  } catch {
    return { content: DEFAULT_CONTENT, available: false }
  }
}
