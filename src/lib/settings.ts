// src/lib/settings.ts
import 'server-only'
import { cache } from 'react'
import { createAdminClient } from '@/utils/supabase/admin'
import { DEFAULT_SETTINGS, type AppSettings, type Branding } from './branding'

/**
 * The settings row. NEVER throws: if the table is missing or the database is
 * slow, the app simply looks the way it always did.
 * cache() = read once per request, so the layout and the page share one query.
 */
export const getAppSettings = cache(async (): Promise<AppSettings> => {
  try {
    const { data, error } = await createAdminClient()
      .from('app_settings')
      .select('*')
      .eq('id', 1)
      .abortSignal(AbortSignal.timeout(4000))
      .retry(false)
      .maybeSingle()
    if (error || !data) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...(data as Partial<AppSettings>) }
  } catch {
    return DEFAULT_SETTINGS
  }
})

export async function getBranding(): Promise<Branding> {
  const s = await getAppSettings()
  return {
    company_name: s.company_name,
    company_subtitle: s.company_subtitle,
    sidebar_logo_url: s.sidebar_logo_url,
    login_logo_url: s.login_logo_url,
    favicon_url: s.favicon_url,
    brand_color: s.brand_color,
  }
}
