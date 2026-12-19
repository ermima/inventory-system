// src/app/site/ProductTile.tsx
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { IconKey } from '@/lib/siteContent'
import { ICONS } from './icons'
import SmartImage from './SmartImage'

export interface TileProduct {
  slug: string
  name: string
  category: string
  summary: string
  image_url: string | null
  icon: IconKey
}

/** One product in the catalogue. The whole tile is a link to the product page. */
export default function ProductTile({ p }: { p: TileProduct }) {
  const Icon = ICONS[p.icon]
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-md border border-slate-200 bg-white transition-colors hover:border-sun-navy">
      <div className="relative flex aspect-[4/3] items-center justify-center bg-slate-100">
        <Icon className="h-14 w-14 text-sun-navy/25" strokeWidth={1.25} aria-hidden />
        {p.image_url && (
          <SmartImage
            src={p.image_url}
            alt={p.name}
            sizes="(min-width:1024px) 22rem, (min-width:640px) 45vw, 92vw"
            className="absolute inset-0 h-full w-full bg-slate-100 object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col border-t border-slate-200 p-5">
        {p.category && <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sun-blue">{p.category}</p>}
        <h3 className="mt-1.5 font-display text-lg font-semibold leading-snug text-sun-navy">
          <Link
            href={`/site/products/${p.slug}`}
            className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sun-blue"
          >
            {p.name}
          </Link>
        </h3>
        {p.summary && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{p.summary}</p>}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-sun-navy">
          View details <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </span>
      </div>
    </article>
  )
}
