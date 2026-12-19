// src/app/(dashboard)/settings/siteActions.ts
'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireSettingsAccess } from '@/lib/access'
import { logActivity } from '@/lib/activity'
import { SITE_CACHE_TAG, getSiteContentFresh } from '@/lib/siteData'
import { extractMapEmbed, imageUrlsOf, normalizeContent, type SiteContent } from '@/lib/siteContent'

type Result = { ok: boolean; message: string; content?: SiteContent; url?: string; names?: string[] }
const fail = (message: string): Result => ({ ok: false, message })

const MAX_IMAGE_BYTES = 1_000_000
const SLOTS = ['logo', 'hero', 'about', 'cta', 'product'] as const

function bucketPrefix(): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/branding/`
}
function objectPath(url: string): string | null {
  const prefix = bucketPrefix()
  if (!url.startsWith(prefix)) return null
  const rest = decodeURIComponent(url.slice(prefix.length).split('?')[0])
  // Only touch files this feature created.
  return /^site-[a-z]+-\d+\.(png|jpg|webp)$/.test(rest) ? rest : null
}

/** A picture link is only accepted if it points at our own "branding" bucket. */
function ownImage(url: string | null): string | null {
  return url && url.startsWith(bucketPrefix()) ? url : null
}
function restrictImages(c: SiteContent): SiteContent {
  return {
    ...c,
    logo_url: ownImage(c.logo_url),
    hero: { ...c.hero, image_url: ownImage(c.hero.image_url) },
    about: { ...c.about, image_url: ownImage(c.about.image_url) },
    cta: { ...c.cta, image_url: ownImage(c.cta.image_url) },
    products: { ...c.products, items: c.products.items.map((p) => ({ ...p, image_url: ownImage(p.image_url) })) },
  }
}

function sniffImage(b: Uint8Array): { mime: string; ext: string } | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png' }
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' }
  if (b.length > 12 && String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF' && String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' }
  }
  return null
}

/** Upload one picture. It only becomes part of the website when the manager presses Save. */
export async function uploadSiteImageAction(slot: string, formData: FormData): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)
  if (!(SLOTS as readonly string[]).includes(slot)) return fail('Unknown picture.')

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) return fail('Choose a picture first.')
  if (file.size > MAX_IMAGE_BYTES) return fail('The picture is too big (1 MB at most).')

  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = sniffImage(bytes)
  if (!type) return fail('Only PNG, JPG or WEBP pictures are allowed.')

  const admin = createAdminClient()
  const path = `site-${slot}-${Date.now()}.${type.ext}`
  const { error } = await admin.storage.from('branding').upload(path, bytes, { contentType: type.mime, cacheControl: '31536000', upsert: false })
  if (error) return fail(`Could not upload the picture: ${error.message}`)

  const { data } = admin.storage.from('branding').getPublicUrl(path)
  return { ok: true, message: 'Picture uploaded. Press "Save website" to publish it.', url: data.publicUrl }
}

/** Save everything the manager edited. Replaced pictures are removed from storage. */
export async function saveWebsiteAction(input: unknown): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)

  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  // The map may be pasted as a whole <iframe> code from Google Maps.
  const rawContact = raw.contact && typeof raw.contact === 'object' ? (raw.contact as Record<string, unknown>) : null
  if (rawContact && typeof rawContact.map_embed_url === 'string') {
    raw.contact = { ...rawContact, map_embed_url: extractMapEmbed(rawContact.map_embed_url) }
  }
  const content = restrictImages(normalizeContent(raw))

  if (!content.name) return fail('Enter the company name.')

  const admin = createAdminClient()
  const before = await getSiteContentFresh()
  if (!before.available) {
    return fail('The website table is not ready in the database yet. Ask your developer to run sql/007_website_content.sql.')
  }

  const { error } = await admin
    .from('site_content')
    .upsert({ id: 1, content, updated_at: new Date().toISOString(), updated_by: access.user.email }, { onConflict: 'id' })
  if (error) return fail(`Could not save: ${error.message}`)

  // Tidy up pictures that are no longer used.
  const stillUsed = new Set(imageUrlsOf(content))
  const unused = imageUrlsOf(before.content)
    .filter((u) => !stillUsed.has(u))
    .map(objectPath)
    .filter((p): p is string => !!p)
  if (unused.length) await admin.storage.from('branding').remove(unused)

  logActivity({ action: 'settings.website', entity: 'website', summary: 'Updated the public website' })
  updateTag(SITE_CACHE_TAG)
  revalidatePath('/site', 'layout')
  return { ok: true, message: 'Website saved. Visitors see the change now.', content }
}

/** Put the built-in text and pictures back. */
export async function resetWebsiteAction(): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)

  const admin = createAdminClient()
  const before = await getSiteContentFresh()
  if (!before.available) return fail('The website table is not ready in the database yet.')

  const { error } = await admin
    .from('site_content')
    .upsert({ id: 1, content: {}, updated_at: new Date().toISOString(), updated_by: access.user.email }, { onConflict: 'id' })
  if (error) return fail(`Could not reset: ${error.message}`)

  const unused = imageUrlsOf(before.content).map(objectPath).filter((p): p is string => !!p)
  if (unused.length) await admin.storage.from('branding').remove(unused)

  logActivity({ action: 'settings.website', entity: 'website', summary: 'Reset the public website to the default text and pictures' })
  updateTag(SITE_CACHE_TAG)
  revalidatePath('/site', 'layout')
  return { ok: true, message: 'The website was reset to the default.', content: normalizeContent({}) }
}

/**
 * Item names from the inventory, so the manager can start product pages from them.
 * Only names are returned (never prices, costs or stock), and nothing is changed.
 */
export async function listInventoryNamesAction(): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)

  const { data, error } = await createAdminClient()
    .from('items')
    .select('name')
    .eq('is_active', true)
    .limit(2000)
    .abortSignal(AbortSignal.timeout(8000))
  if (error) return fail(`Could not read the inventory: ${error.message}`)

  const seen = new Map<string, string>()
  for (const row of (data ?? []) as { name: string | null }[]) {
    const name = (row.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 160)
    if (!name) continue
    const key = name.toLowerCase()
    if (!seen.has(key)) seen.set(key, name.charAt(0).toUpperCase() + name.slice(1))
  }
  const names = [...seen.values()].sort((a, b) => a.localeCompare(b)).slice(0, 300)
  return { ok: true, message: `${names.length} item names found.`, names }
}
