// src/app/(dashboard)/settings/BrandingForm.tsx
'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Boxes, Check, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import {
  DEFAULT_BRAND_COLOR,
  HEX_COLOR,
  brandPalette,
  isTooLightForWhiteText,
  type AppSettings,
} from '@/lib/branding'
import { removeBrandingImageAction, saveBrandingAction, uploadBrandingImageAction } from './actions'

type Kind = 'sidebar' | 'login' | 'favicon'

const PRESETS = ['#ed9a51', '#2563eb', '#16a34a', '#7c3aed', '#dc2626', '#0f766e', '#334155']

/** Shrink a picture in the browser first, so the upload is small and fast. */
async function shrinkImage(file: File, maxSide: number): Promise<File> {
  if (file.type === 'image/x-icon' || file.type === 'image/vnd.microsoft.icon') return file
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('This file is not a picture the browser can read.'))
      el.src = url
    })
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)

    const isJpeg = file.type === 'image/jpeg'
    const toBlob = (type: string, quality?: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

    let blob = await toBlob(isJpeg ? 'image/jpeg' : 'image/png', 0.9)
    if (blob && blob.size > 900_000) blob = await toBlob('image/webp', 0.85)
    if (!blob) throw new Error('Could not prepare the picture.')
    const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png'
    return new File([blob], `logo.${ext}`, { type: blob.type })
  } finally {
    URL.revokeObjectURL(url)
  }
}

function ImagePicker({
  kind,
  title,
  help,
  current,
  maxSide,
  accept,
  square,
}: {
  kind: Kind
  title: string
  help: string
  current: string | null
  maxSide: number
  accept: string
  square?: boolean
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  const choose = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setNote(null)
    try {
      const small = await shrinkImage(file, maxSide)
      const form = new FormData()
      form.set('file', small)
      const r = await uploadBrandingImageAction(kind, form)
      setNote({ ok: r.ok, text: r.message })
      if (r.ok) router.refresh()
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : 'Upload failed.' })
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const remove = async () => {
    setBusy(true)
    setNote(null)
    const r = await removeBrandingImageAction(kind)
    setNote({ ok: r.ok, text: r.message })
    setBusy(false)
    if (r.ok) router.refresh()
  }

  return (
    <div className="flex items-start gap-4 p-4 border rounded-xl bg-white">
      <div className={`shrink-0 flex items-center justify-center border border-dashed rounded-lg bg-gray-50 overflow-hidden ${square ? 'h-16 w-16' : 'h-16 w-28'}`}>
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current} alt={title} className="max-h-full max-w-full object-contain" />
        ) : (
          <ImagePlus className="h-6 w-6 text-gray-300" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        <p className="text-xs text-gray-500 mt-0.5">{help}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold border rounded-lg bg-white hover:border-brand hover:text-brand disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {current ? 'Change picture' : 'Choose picture'}
          </button>
          {current && (
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 border border-red-100 rounded-lg hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" /> Use default
            </button>
          )}
        </div>
        {note && (
          <p role="status" className={`mt-2 text-xs ${note.ok ? 'text-green-700' : 'text-red-600'}`}>
            {note.text}
          </p>
        )}
      </div>
    </div>
  )
}

export default function BrandingForm({ settings }: { settings: AppSettings }) {
  const router = useRouter()
  const [name, setName] = useState(settings.company_name)
  const [subtitle, setSubtitle] = useState(settings.company_subtitle)
  const [color, setColor] = useState(settings.brand_color)
  const [pending, start] = useTransition()
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  const validColor = HEX_COLOR.test(color)
  const palette = brandPalette(validColor ? color : DEFAULT_BRAND_COLOR)
  const changed = name.trim() !== settings.company_name || subtitle.trim() !== settings.company_subtitle || color.toLowerCase() !== settings.brand_color

  const save = () =>
    start(async () => {
      const r = await saveBrandingAction({ companyName: name, subtitle, brandColor: color })
      setNote({ ok: r.ok, text: r.message })
      if (r.ok) router.refresh()
    })

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] items-start">
      <div className="space-y-6">
        <section className="bg-white rounded-xl border shadow-sm p-4 sm:p-6 space-y-4">
          <h2 className="font-bold text-gray-900">Company</h2>
          <div>
            <label htmlFor="company-name" className="block text-sm font-medium mb-1">Company name *</label>
            <input
              id="company-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-3 sm:p-2.5 text-base sm:text-sm border rounded-lg outline-none focus:ring-2 focus:ring-brand"
            />
            <p className="text-xs text-gray-500 mt-1">Shown in the sidebar, on the sign-in page, in the browser tab and in backup e-mails.</p>
          </div>
          <div>
            <label htmlFor="company-subtitle" className="block text-sm font-medium mb-1">Line under the name</label>
            <input
              id="company-subtitle"
              value={subtitle}
              maxLength={40}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="e.g. Inventory"
              className="w-full p-3 sm:p-2.5 text-base sm:text-sm border rounded-lg outline-none focus:ring-2 focus:ring-brand"
            />
          </div>

          <div>
            <label htmlFor="brand-color" className="block text-sm font-medium mb-1">Main colour</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="brand-color"
                type="color"
                value={validColor ? color : DEFAULT_BRAND_COLOR}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-12 p-1 border rounded-lg bg-white cursor-pointer"
              />
              <input
                value={color}
                onChange={(e) => setColor(e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`)}
                maxLength={7}
                aria-label="Colour code"
                className="w-28 p-2.5 text-sm font-mono border rounded-lg outline-none focus:ring-2 focus:ring-brand"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setColor(p)}
                    aria-label={`Use colour ${p}`}
                    style={{ backgroundColor: p }}
                    className={`h-7 w-7 rounded-full border-2 ${color.toLowerCase() === p ? 'border-gray-900' : 'border-white shadow'}`}
                  />
                ))}
              </div>
            </div>
            {!validColor && <p className="text-xs text-red-600 mt-1">Use a colour like #ed9a51.</p>}
            {validColor && isTooLightForWhiteText(color) && (
              <p className="text-xs text-amber-700 mt-1">This colour is very light: white text on buttons may be hard to read.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={save}
              disabled={pending || !changed || !validColor || !name.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg disabled:opacity-50 hover:bg-brand-hover transition-colors"
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save changes
            </button>
            {color.toLowerCase() !== DEFAULT_BRAND_COLOR && (
              <button type="button" onClick={() => setColor(DEFAULT_BRAND_COLOR)} className="text-xs text-gray-500 underline">
                Reset colour
              </button>
            )}
            {note && (
              <p role="status" className={`text-sm flex items-center gap-1 ${note.ok ? 'text-green-700' : 'text-red-600'}`}>
                {note.ok && <Check className="h-4 w-4" />} {note.text}
              </p>
            )}
          </div>
        </section>

        <section className="bg-white rounded-xl border shadow-sm p-4 sm:p-6 space-y-3">
          <h2 className="font-bold text-gray-900">Pictures</h2>
          <p className="text-xs text-gray-500">Pictures are made smaller automatically. PNG with a transparent background looks best.</p>
          <ImagePicker
            kind="sidebar"
            title="Sidebar logo"
            help="Small square logo next to the company name in the menu."
            current={settings.sidebar_logo_url}
            maxSide={256}
            accept="image/png,image/jpeg,image/webp"
            square
          />
          <ImagePicker
            kind="login"
            title="Sign-in page logo"
            help="Bigger logo shown above the sign-in form."
            current={settings.login_logo_url}
            maxSide={512}
            accept="image/png,image/jpeg,image/webp"
          />
          <ImagePicker
            kind="favicon"
            title="Browser tab icon"
            help="The tiny icon in the browser tab. Square works best."
            current={settings.favicon_url}
            maxSide={128}
            accept="image/png,image/jpeg,image/webp,image/x-icon,.ico"
            square
          />
        </section>
      </div>

      {/* Live preview */}
      <aside className="bg-white rounded-xl border shadow-sm p-4 space-y-4 lg:sticky lg:top-4">
        <h2 className="font-bold text-gray-900 text-sm">Preview</h2>
        <div className="border rounded-xl p-3 bg-gray-50 space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white overflow-hidden" style={{ backgroundColor: settings.sidebar_logo_url ? 'transparent' : palette.brand }}>
              {settings.sidebar_logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.sidebar_logo_url} alt="" className="h-full w-full object-contain" />
              ) : (
                <Boxes className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-base font-bold text-gray-900 truncate">{name || 'Company'}</p>
              {subtitle && <p className="text-[11px] text-gray-500 truncate">{subtitle}</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="rounded-lg px-3 py-2 text-sm font-medium text-white" style={{ backgroundColor: palette.brand }}>Dashboard</div>
            <div className="rounded-lg px-3 py-2 text-sm font-medium" style={{ color: palette.brand, backgroundColor: palette.light }}>Shop</div>
            <button type="button" className="w-full rounded-lg px-3 py-2 text-sm font-semibold text-white" style={{ backgroundColor: palette.hover }}>
              Button (hover)
            </button>
          </div>
        </div>
        <p className="text-xs text-gray-500">The colour and name update everywhere after you press <b>Save changes</b>.</p>
      </aside>
    </div>
  )
}
