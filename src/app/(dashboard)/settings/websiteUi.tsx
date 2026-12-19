// src/app/(dashboard)/settings/websiteUi.tsx
// Small pieces used by the Website editor in Settings.
'use client'

import { useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { uploadSiteImageAction } from './siteActions'
import { shrinkImage } from './imageTools'

export const input = 'w-full p-3 sm:p-2.5 text-base sm:text-sm border rounded-lg outline-none focus:ring-2 focus:ring-brand bg-white'
export const iconBtn = 'inline-flex h-9 w-9 items-center justify-center rounded-lg border bg-white text-gray-500 hover:border-brand hover:text-brand disabled:opacity-30'
export const addBtn = 'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold hover:border-brand hover:text-brand'

export function Field({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-gray-700 mb-1">{label}</span>
      {children}
      {help && <span className="block text-xs text-gray-500 mt-1">{help}</span>}
    </label>
  )
}

export function Section({ title, hint, defaultOpen, children }: { title: string; hint: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group bg-white rounded-xl border shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5">
        <span>
          <span className="block font-semibold text-gray-900">{title}</span>
          <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-gray-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t p-4 sm:p-5">{children}</div>
    </details>
  )
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{children}</div>
}

export function move<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir
  if (j < 0 || j >= list.length) return list
  const copy = list.slice()
  ;[copy[i], copy[j]] = [copy[j], copy[i]]
  return copy
}

/** One picture: shows what visitors see now (your picture or the default) and lets you change it. */
export function PicturePicker({
  label,
  help,
  value,
  fallback,
  slot,
  maxSide,
  mode,
  onChange,
  onNote,
  contain,
}: {
  label: string
  help: string
  value: string | null
  fallback?: string
  slot: 'logo' | 'hero' | 'about' | 'cta' | 'product'
  maxSide: number
  mode: 'photo' | 'logo'
  onChange: (url: string | null) => void
  onNote: (n: { ok: boolean; text: string }) => void
  contain?: boolean
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const shown = value ?? fallback ?? null

  const choose = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const small = await shrinkImage(file, maxSide, mode)
      const form = new FormData()
      form.set('file', small)
      const r = await uploadSiteImageAction(slot, form)
      if (r.ok && r.url) onChange(r.url)
      onNote({ ok: r.ok, text: r.message })
    } catch (e) {
      onNote({ ok: false, text: e instanceof Error ? e.message : 'Upload failed.' })
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-gray-50 p-3 sm:flex-row sm:items-center">
      <div
        className={`h-28 w-full shrink-0 rounded-lg border border-dashed bg-white bg-center sm:w-48 ${contain ? 'bg-contain bg-no-repeat' : 'bg-cover'}`}
        style={shown ? { backgroundImage: `url("${shown}")` } : undefined}
        role="img"
        aria-label={label}
      >
        {!shown && (
          <div className="flex h-full items-center justify-center">
            <ImagePlus className="h-6 w-6 text-gray-300" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900">{label}</p>
        <p className="text-xs text-gray-500 mt-0.5">{help}</p>
        <p className="text-xs mt-1 font-medium text-gray-600">{value ? 'Your picture' : fallback ? 'Default picture (from the internet)' : 'No picture'}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold border rounded-lg bg-white hover:border-brand hover:text-brand disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {value ? 'Change picture' : 'Upload picture'}
          </button>
          {value && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 border border-red-100 rounded-lg hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" /> {fallback ? 'Use default' : 'Remove picture'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
