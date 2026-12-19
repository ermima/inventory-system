// src/app/(dashboard)/settings/ProductsEditor.tsx
'use client'

import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, EyeOff, Loader2, PackagePlus, Plus, Trash2 } from 'lucide-react'
import { ICON_KEYS, ICON_LABELS, MAX_PRODUCTS, type IconKey, type ProductItem, type SiteContent } from '@/lib/siteContent'
import { listInventoryNamesAction } from './siteActions'
import { Field, Notice, PicturePicker, addBtn, iconBtn, input, move } from './websiteUi'

type Upd = (fn: (d: SiteContent) => void) => void
type Note = (n: { ok: boolean; text: string }) => void

const blankProduct = (name = '', published = true): ProductItem => ({
  slug: '',
  name,
  category: '',
  summary: '',
  description: '',
  applications: [],
  packaging: [],
  specs: [],
  icon: 'package',
  image_url: null,
  published,
})

function StringList({
  label,
  items,
  max,
  maxLength,
  placeholder,
  addLabel,
  onChange,
}: {
  label: string
  items: string[]
  max: number
  maxLength: number
  placeholder?: string
  addLabel: string
  onChange: (next: string[]) => void
}) {
  return (
    <div>
      <p className="text-sm font-medium text-gray-700 mb-1">{label}</p>
      <div className="space-y-2">
        {items.map((v, i) => (
          <div key={i} className="flex gap-2">
            <input className={input} value={v} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" aria-label="Remove" className={iconBtn} onClick={() => onChange(items.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {items.length < max && (
          <button type="button" onClick={() => onChange([...items, ''])} className={addBtn}>
            <Plus className="h-4 w-4" /> {addLabel}
          </button>
        )}
      </div>
    </div>
  )
}

/** Lets the manager pick names from the inventory to start product pages (they start hidden). Nothing else is copied: no prices, costs or stock. */
function InventoryImport({ existing, room, onAdd }: { existing: string[]; room: number; onAdd: (names: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const [names, setNames] = useState<string[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  const load = () =>
    start(async () => {
      setMsg('')
      const r = await listInventoryNamesAction()
      if (!r.ok || !r.names) {
        setMsg(r.message)
        return
      }
      const have = new Set(existing.map((n) => n.trim().toLowerCase()))
      const fresh = r.names.filter((n) => !have.has(n.toLowerCase()))
      setNames(fresh)
      setPicked([])
      setOpen(true)
      if (fresh.length === 0) setMsg('Every inventory item name is already on the website list.')
    })

  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : p.length < room ? [...p, n] : p))

  return (
    <div className="rounded-xl border border-dashed bg-white p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          Start from your inventory: pick item names and they are added here as <b>hidden</b> drafts. Prices, costs and stock are never copied.
        </p>
        <button type="button" onClick={load} disabled={pending || room === 0} className={`${addBtn} disabled:opacity-50`}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />} Add from inventory
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-amber-700">{msg}</p>}
      {open && names.length > 0 && (
        <div className="mt-3">
          <p className="text-xs text-gray-500 mb-2">
            Choose up to {room}. Inventory names can be short or repeated, so give each product a proper name and description before you show it.
          </p>
          <ul className="grid max-h-64 gap-1 overflow-y-auto rounded-lg border bg-gray-50 p-2 sm:grid-cols-2">
            {names.map((n) => (
              <li key={n}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-white">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--color-brand)]" checked={picked.includes(n)} onChange={() => toggle(n)} />
                  {n}
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={picked.length === 0}
              onClick={() => {
                onAdd(picked)
                setOpen(false)
                setPicked([])
              }}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              Add {picked.length || ''} as hidden drafts
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ProductsEditor({ c, upd, onNote }: { c: SiteContent; upd: Upd; onNote: Note }) {
  const items = c.products.items
  const categories = [...new Set(items.map((p) => p.category).filter(Boolean))]

  return (
    <div className="space-y-3">
      <Notice>
        Each product gets its own page on the website. Only write facts you can stand behind: <b>specifications, packaging and applications are shown to customers exactly as typed</b>.
        Leave a list empty to hide that part of the page. Products marked <b>Hidden</b> stay here but visitors cannot see them.
      </Notice>

      <InventoryImport
        existing={items.map((p) => p.name)}
        room={MAX_PRODUCTS - items.length}
        onAdd={(names) => upd((d) => void d.products.items.push(...names.map((n) => blankProduct(n, false))))}
      />

      {items.map((p, i) => (
        <details key={i} className="group rounded-xl border bg-gray-50" open={!p.name}>
          <summary className="flex cursor-pointer list-none items-center gap-3 p-3 sm:p-4">
            <span
              className="h-12 w-12 shrink-0 rounded-lg border bg-white bg-contain bg-center bg-no-repeat"
              style={p.image_url ? { backgroundImage: `url("${p.image_url}")` } : undefined}
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-gray-900">{p.name || 'New product'}</span>
              <span className="block truncate text-xs text-gray-500">{[p.category, p.summary].filter(Boolean).join(' · ') || 'No details yet'}</span>
            </span>
            {!p.published && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-600">
                <EyeOff className="h-3 w-3" /> Hidden
              </span>
            )}
            <ChevronDown className="h-5 w-5 shrink-0 text-gray-400 transition-transform group-open:rotate-180" />
          </summary>

          <div className="space-y-4 border-t bg-white p-3 sm:p-4 rounded-b-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={p.published} onChange={(e) => upd((d) => void (d.products.items[i].published = e.target.checked))} />
                Show on the website
              </label>
              <div className="flex gap-1.5">
                {p.slug && p.published && (
                  <a href={`/site/products/${p.slug}`} target="_blank" rel="noopener noreferrer" className={`${iconBtn} w-auto gap-1.5 px-3 text-xs font-semibold`}>
                    <ExternalLink className="h-4 w-4" /> View page
                  </a>
                )}
                <button type="button" aria-label="Move up" disabled={i === 0} className={iconBtn} onClick={() => upd((d) => void (d.products.items = move(d.products.items, i, -1)))}>
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Move down" disabled={i === items.length - 1} className={iconBtn} onClick={() => upd((d) => void (d.products.items = move(d.products.items, i, 1)))}>
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Remove product"
                  className={iconBtn}
                  onClick={() => {
                    if (!p.name || window.confirm(`Remove "${p.name}" from the website list?`)) upd((d) => void d.products.items.splice(i, 1))
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Field label="Product name *">
                  <input className={input} value={p.name} maxLength={160} onChange={(e) => upd((d) => void (d.products.items[i].name = e.target.value))} />
                </Field>
              </div>
              <Field label="Icon (shown when there is no picture)">
                <select className={input} value={p.icon} onChange={(e) => upd((d) => void (d.products.items[i].icon = e.target.value as IconKey))}>
                  {ICON_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {ICON_LABELS[k]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Category" help="Products with the same category are grouped under one filter button. Leave empty for none.">
              <input className={input} list={`cats-${i}`} value={p.category} maxLength={40} onChange={(e) => upd((d) => void (d.products.items[i].category = e.target.value))} />
              <datalist id={`cats-${i}`}>
                {categories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </Field>

            <Field label="Short description" help="Shown on the product tile (one or two sentences).">
              <textarea className={input} rows={2} maxLength={300} value={p.summary} onChange={(e) => upd((d) => void (d.products.items[i].summary = e.target.value))} />
            </Field>

            <Field label="Full description" help="Shown on the product page. Leave an empty line between paragraphs.">
              <textarea className={input} rows={5} maxLength={2000} value={p.description} onChange={(e) => upd((d) => void (d.products.items[i].description = e.target.value))} />
            </Field>

            <StringList
              label="Applications (what it is used for)"
              items={p.applications}
              max={10}
              maxLength={140}
              placeholder="e.g. Dishwashing liquids"
              addLabel="Add an application"
              onChange={(next) => upd((d) => void (d.products.items[i].applications = next))}
            />

            <StringList
              label="Available packaging"
              items={p.packaging}
              max={10}
              maxLength={80}
              placeholder="e.g. 20 L jerrycan"
              addLabel="Add a pack size"
              onChange={(next) => upd((d) => void (d.products.items[i].packaging = next))}
            />

            <div>
              <p className="text-sm font-medium text-gray-700 mb-1">Technical specifications</p>
              <div className="space-y-2">
                {p.specs.map((s, j) => (
                  <div key={j} className="flex gap-2">
                    <input className={`${input} sm:w-2/5`} placeholder="Property (e.g. Purity)" value={s.label} maxLength={50} onChange={(e) => upd((d) => void (d.products.items[i].specs[j].label = e.target.value))} />
                    <input className={input} placeholder="Value (e.g. 99%)" value={s.value} maxLength={140} onChange={(e) => upd((d) => void (d.products.items[i].specs[j].value = e.target.value))} />
                    <button type="button" aria-label="Remove" className={iconBtn} onClick={() => upd((d) => void d.products.items[i].specs.splice(j, 1))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                {p.specs.length < 14 && (
                  <button type="button" onClick={() => upd((d) => void d.products.items[i].specs.push({ label: '', value: '' }))} className={addBtn}>
                    <Plus className="h-4 w-4" /> Add a specification
                  </button>
                )}
              </div>
            </div>

            <PicturePicker
              label="Product picture"
              help="A clear picture of the product or its container on a plain background works best."
              value={p.image_url}
              slot="product"
              maxSide={1000}
              mode="photo"
              contain
              onChange={(u) => upd((d) => void (d.products.items[i].image_url = u))}
              onNote={onNote}
            />
          </div>
        </details>
      ))}

      {items.length < MAX_PRODUCTS && (
        <button type="button" onClick={() => upd((d) => void d.products.items.push(blankProduct()))} className={addBtn}>
          <Plus className="h-4 w-4" /> Add a product
        </button>
      )}
    </div>
  )
}
