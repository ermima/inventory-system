// src/app/sitemap.ts
import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { getSiteContent } from '@/lib/siteData'
import { publishedProducts } from '@/lib/siteContent'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'
  if (!host) return []
  const base = `${proto}://${host}`
  const c = await getSiteContent()
  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    ...publishedProducts(c).map((p) => ({ url: `${base}/site/products/${p.slug}`, changeFrequency: 'monthly' as const, priority: 0.7 })),
  ]
}
