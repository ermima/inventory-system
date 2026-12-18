// src/app/robots.ts
import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/login', '/api/', '/auth/'] }],
    ...(host ? { sitemap: `${proto}://${host}/sitemap.xml` } : {}),
  }
}
