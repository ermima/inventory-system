// src/app/site/not-found.tsx
import Link from 'next/link'
import { getSiteContent } from '@/lib/siteData'
import SiteShell from './SiteShell'
import { WRAP, btnNavy } from './ui'

export default async function SiteNotFound() {
  const c = await getSiteContent()
  return (
    <SiteShell c={c} home={false}>
      <section className="py-24 sm:py-32">
        <div className={`${WRAP} max-w-3xl`}>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sun-blue">Error 404</p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-sun-navy sm:text-5xl">We could not find that page</h1>
          <p className="mt-5 text-lg text-slate-600">The product or page you are looking for may have moved or is no longer available.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/site#products" className={btnNavy}>
              Browse our products
            </Link>
            <Link href="/site" className="inline-flex items-center rounded-md px-4 py-3.5 text-[15px] font-semibold text-sun-navy hover:underline">
              Back to the home page
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  )
}
