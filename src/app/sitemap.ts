// src/app/sitemap.ts
import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  if (!host) return []
  const proto = h.get('x-forwarded-proto') ?? 'https'
  return [{ url: `${proto}://${host}/`, changeFrequency: 'monthly', priority: 1 }]
}
