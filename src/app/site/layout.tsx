// src/app/site/layout.tsx
// Wraps the public website pages only. The inventory pages are not affected.
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { Archivo } from 'next/font/google'

const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo', display: 'swap' })

export async function generateMetadata(): Promise<Metadata> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'
  try {
    return host ? { metadataBase: new URL(`${proto}://${host}`) } : {}
  } catch {
    return {}
  }
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <div className={archivo.variable}>{children}</div>
}
