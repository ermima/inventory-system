// src/app/site/ProductCatalogue.tsx
'use client'

import { useId, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import ProductTile, { type TileProduct } from './ProductTile'

/** The product range with a category filter and a search box. Works with any number of products. */
export default function ProductCatalogue({ products }: { products: TileProduct[] }) {
  const uid = useId()
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of products) if (p.category) counts.set(p.category, (counts.get(p.category) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [products])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return products.filter(
      (p) => (!cat || p.category === cat) && (!needle || `${p.name} ${p.category} ${p.summary}`.toLowerCase().includes(needle))
    )
  }, [products, cat, q])

  const showSearch = products.length > 4
  // Filter buttons only help when some products share a category.
  const showFilter = categories.length > 1 && categories.length < products.length

  const chip = (active: boolean) =>
    `shrink-0 rounded-md border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sun-blue ${
      active ? 'border-sun-navy bg-sun-navy text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-sun-navy hover:text-sun-navy'
    }`

  return (
    <div>
      {(showSearch || showFilter) && (
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {showFilter && (
            <div role="group" aria-label="Filter by category" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              <button type="button" aria-pressed={cat === ''} onClick={() => setCat('')} className={chip(cat === '')}>
                All products <span className="ml-1 opacity-70">{products.length}</span>
              </button>
              {categories.map(([name, n]) => (
                <button key={name} type="button" aria-pressed={cat === name} onClick={() => setCat(name)} className={chip(cat === name)}>
                  {name} <span className="ml-1 opacity-70">{n}</span>
                </button>
              ))}
            </div>
          )}
          {showSearch && (
            <div className="relative w-full lg:w-80">
              <label htmlFor={`${uid}-search`} className="sr-only">
                Search products
              </label>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                id={`${uid}-search`}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search products"
                className="w-full rounded-md border border-slate-300 bg-white py-3 pl-10 pr-3 text-base text-sun-ink placeholder:text-slate-400 focus:border-sun-blue focus:outline-2 focus:outline-sun-blue/40"
              />
            </div>
          )}
        </div>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {shown.length} {shown.length === 1 ? 'product' : 'products'} shown
      </p>

      {shown.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
          No product matches your search. Try another word, or{' '}
          <a href="#quote-quote" className="font-semibold text-sun-navy underline">
            tell us what you need
          </a>
          .
        </div>
      ) : (
        <ul className={`grid gap-5 sm:grid-cols-2 ${products.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          {shown.map((p) => (
            <li key={p.slug}>
              <ProductTile p={p} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
