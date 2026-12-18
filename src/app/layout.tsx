// src/app/layout.tsx
import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Inter } from 'next/font/google'
import { brandCss, DEFAULT_SETTINGS } from '@/lib/branding'
import { getBranding } from '@/lib/settings'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export async function generateMetadata(): Promise<Metadata> {
  const b = await getBranding()
  const isDefault = b.company_name === DEFAULT_SETTINGS.company_name && b.company_subtitle === DEFAULT_SETTINGS.company_subtitle
  return {
    title: isDefault ? 'Inventory Management System' : [b.company_name, b.company_subtitle].filter(Boolean).join(' - '),
    description: 'Enterprise level inventory management',
    ...(b.favicon_url ? { icons: { icon: b.favicon_url } } : {}),
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Branding is read at request time, so a change in Settings shows straight away.
  await connection()
  const css = brandCss((await getBranding()).brand_color)

  return (
    <html lang="en">
      <head>{css && <style dangerouslySetInnerHTML={{ __html: css }} />}</head>
      <body className={inter.className}>
        {children}
      </body>
    </html>
  )
}
