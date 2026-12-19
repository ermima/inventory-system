// src/app/(dashboard)/settings/WebsiteForm.tsx
'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, ExternalLink, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import {
  DEFAULT_IMAGES,
  DEFAULT_LOGO,
  ICON_KEYS,
  ICON_LABELS,
  type IconItem,
  type IconKey,
  type SiteContent,
} from '@/lib/siteContent'
import { resetWebsiteAction, saveWebsiteAction } from './siteActions'
import ProductsEditor from './ProductsEditor'
import { Field, Notice, PicturePicker, Section, addBtn, iconBtn, input, move } from './websiteUi'

type HeadingSection = 'products' | 'industries' | 'capabilities' | 'quality' | 'credentials' | 'why'
type ItemSection = 'industries' | 'capabilities' | 'quality' | 'why'
type Upd = (fn: (d: SiteContent) => void) => void

/** Small heading, heading and text under it: the same three boxes for several sections. */
function HeadingFields({ c, upd, section }: { c: SiteContent; upd: Upd; section: HeadingSection }) {
  const s = c[section]
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Small heading">
          <input className={input} value={s.eyebrow} maxLength={80} onChange={(e) => upd((d) => void (d[section].eyebrow = e.target.value))} />
        </Field>
        <Field label="Heading *">
          <input className={input} value={s.title} maxLength={160} onChange={(e) => upd((d) => void (d[section].title = e.target.value))} />
        </Field>
      </div>
      <Field label="Text under the heading">
        <input className={input} value={s.subtitle} maxLength={300} onChange={(e) => upd((d) => void (d[section].subtitle = e.target.value))} />
      </Field>
    </>
  )
}

/** A list of points that each have an icon, a title and a short text (industries, manufacturing steps, safety, strengths). */
function IconItemsEditor({ c, upd, section, max, noun }: { c: SiteContent; upd: Upd; section: ItemSection; max: number; noun: string }) {
  const items = c[section].items
  return (
    <div className="space-y-3">
      {items.map((w, i) => (
        <div key={i} className="space-y-3 rounded-xl border bg-gray-50 p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-gray-700">
              {noun} {i + 1}
            </p>
            <div className="flex gap-1.5">
              <button type="button" aria-label="Move up" disabled={i === 0} className={iconBtn} onClick={() => upd((d) => void (d[section].items = move(d[section].items, i, -1)))}>
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Move down" disabled={i === items.length - 1} className={iconBtn} onClick={() => upd((d) => void (d[section].items = move(d[section].items, i, 1)))}>
                <ArrowDown className="h-4 w-4" />
              </button>
              <button type="button" aria-label={`Remove ${noun.toLowerCase()}`} className={iconBtn} onClick={() => upd((d) => void d[section].items.splice(i, 1))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label="Title">
                <input className={input} value={w.title} maxLength={160} onChange={(e) => upd((d) => void (d[section].items[i].title = e.target.value))} />
              </Field>
            </div>
            <Field label="Icon">
              <select className={input} value={w.icon} onChange={(e) => upd((d) => void (d[section].items[i].icon = e.target.value as IconKey))}>
                {ICON_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {ICON_LABELS[k]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Description">
            <textarea className={input} rows={2} maxLength={300} value={w.text} onChange={(e) => upd((d) => void (d[section].items[i].text = e.target.value))} />
          </Field>
        </div>
      ))}
      {items.length < max && (
        <button
          type="button"
          onClick={() => upd((d) => void d[section].items.push({ title: '', text: '', icon: 'award' } satisfies IconItem))}
          className={addBtn}
        >
          <Plus className="h-4 w-4" /> Add a {noun.toLowerCase()}
        </button>
      )}
    </div>
  )
}

export default function WebsiteForm({ initial, available }: { initial: SiteContent; available: boolean }) {
  const router = useRouter()
  const [c, setC] = useState<SiteContent>(initial)
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial))
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const dirty = JSON.stringify(c) !== baseline

  const upd: Upd = (fn) =>
    setC((prev) => {
      const d = structuredClone(prev)
      fn(d)
      return d
    })

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const save = () => {
    setNote(null)
    startTransition(async () => {
      const r = await saveWebsiteAction(c)
      setNote({ ok: r.ok, text: r.message })
      if (r.ok && r.content) {
        setC(r.content)
        setBaseline(JSON.stringify(r.content))
        router.refresh()
      }
    })
  }

  const reset = () => {
    if (!window.confirm('Put the default text and pictures back on the whole website? Your own text, products and pictures will be removed.')) return
    setNote(null)
    startTransition(async () => {
      const r = await resetWebsiteAction()
      setNote({ ok: r.ok, text: r.message })
      if (r.ok && r.content) {
        setC(r.content)
        setBaseline(JSON.stringify(r.content))
        router.refresh()
      }
    })
  }

  const overlay = Math.min(c.hero.darkness, 80) / 100
  const visible = c.products.items.filter((p) => p.published).length

  return (
    <div className="space-y-4">
      {!available && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          The website table is not set up in the database yet, so changes cannot be saved. Run <b>sql/007_website_content.sql</b> in Supabase first.
        </div>
      )}

      <div className="rounded-xl border bg-white p-4 text-sm text-gray-600 shadow-sm">
        This is the public website that visitors see at your main address. Change the text, products, pictures and contact details here and press{' '}
        <b>Save website</b>. Pictures marked <i>default</i> come from the internet until you upload your own. A section with no points is hidden on the website.
      </div>

      <Section title="Company and logo" hint="Name, logo, search-engine text" defaultOpen>
        <Field label="Company name *">
          <input className={input} value={c.name} maxLength={80} onChange={(e) => upd((d) => void (d.name = e.target.value))} />
        </Field>
        <PicturePicker
          label="Website logo"
          help="Shown in the top bar and the footer. A wide logo on a white or transparent background works best."
          value={c.logo_url}
          fallback={DEFAULT_LOGO}
          slot="logo"
          maxSide={900}
          mode="logo"
          contain
          onChange={(u) => upd((d) => void (d.logo_url = u))}
          onNote={setNote}
        />
        <Field label="Page title (shown in the browser tab and on Google)">
          <input className={input} value={c.seo.title} maxLength={160} onChange={(e) => upd((d) => void (d.seo.title = e.target.value))} />
        </Field>
        <Field label="Short description (shown on Google and when the link is shared)" help="One or two sentences, up to 300 letters.">
          <textarea className={input} rows={3} maxLength={300} value={c.seo.description} onChange={(e) => upd((d) => void (d.seo.description = e.target.value))} />
        </Field>
        <label className="flex items-center gap-3 text-sm text-gray-700">
          <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={c.show_staff_login} onChange={(e) => upd((d) => void (d.show_staff_login = e.target.checked))} />
          Show a small &quot;Staff login&quot; link on the website
        </label>
      </Section>

      <Section title="Main banner (hero)" hint="The big picture and headline at the top" defaultOpen>
        <PicturePicker
          label="Background picture"
          help="A wide picture works best (at least 1600 px wide). It is made smaller automatically."
          value={c.hero.image_url}
          fallback={DEFAULT_IMAGES.hero}
          slot="hero"
          maxSide={1920}
          mode="photo"
          onChange={(u) => upd((d) => void (d.hero.image_url = u))}
          onNote={setNote}
        />
        <div>
          <Field label={`Picture darkness: ${c.hero.darkness}%`} help="Darker makes the white text easier to read. Lighter shows more of the picture.">
            <input
              type="range"
              min={30}
              max={80}
              step={5}
              value={c.hero.darkness}
              onChange={(e) => upd((d) => void (d.hero.darkness = Number(e.target.value)))}
              className="w-full accent-[var(--color-brand)]"
            />
          </Field>
          <div className="mt-3 overflow-hidden rounded-xl bg-cover bg-center" style={{ backgroundImage: `url("${c.hero.image_url ?? DEFAULT_IMAGES.hero}")`, backgroundColor: '#00407f' }}>
            <div className="p-5" style={{ backgroundColor: `rgba(0,42,85,${overlay})` }}>
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/80">{c.hero.eyebrow}</p>
              <p className="mt-1 max-w-sm text-lg font-extrabold leading-tight text-white">{c.hero.title}</p>
              <p className="mt-1 max-w-sm text-xs text-white/80 line-clamp-2">{c.hero.subtitle}</p>
            </div>
          </div>
        </div>
        <Field label="Small line above the headline">
          <input className={input} value={c.hero.eyebrow} maxLength={160} onChange={(e) => upd((d) => void (d.hero.eyebrow = e.target.value))} />
        </Field>
        <Field label="Headline *">
          <input className={input} value={c.hero.title} maxLength={160} onChange={(e) => upd((d) => void (d.hero.title = e.target.value))} />
        </Field>
        <Field label="Text under the headline">
          <textarea className={input} rows={3} maxLength={400} value={c.hero.subtitle} onChange={(e) => upd((d) => void (d.hero.subtitle = e.target.value))} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First button text">
            <input className={input} value={c.hero.primary_label} maxLength={40} onChange={(e) => upd((d) => void (d.hero.primary_label = e.target.value))} />
          </Field>
          <Field label="First button goes to" help="#products, #about, #quote, #contact, or a full https:// link">
            <input className={input} value={c.hero.primary_href} maxLength={300} onChange={(e) => upd((d) => void (d.hero.primary_href = e.target.value))} />
          </Field>
          <Field label="Second button text">
            <input className={input} value={c.hero.secondary_label} maxLength={40} onChange={(e) => upd((d) => void (d.hero.secondary_label = e.target.value))} />
          </Field>
          <Field label="Second button goes to">
            <input className={input} value={c.hero.secondary_href} maxLength={300} onChange={(e) => upd((d) => void (d.hero.secondary_href = e.target.value))} />
          </Field>
        </div>
      </Section>

      <Section title="Numbers" hint="Optional, for example &quot;10+ Years&quot;. Only add figures that are true. Leave empty to hide this strip.">
        {c.stats.map((s, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2">
            <div className="w-28">
              <Field label="Number">
                <input className={input} value={s.value} maxLength={20} placeholder="500+" onChange={(e) => upd((d) => void (d.stats[i].value = e.target.value))} />
              </Field>
            </div>
            <div className="min-w-[10rem] flex-1">
              <Field label="Label">
                <input className={input} value={s.label} maxLength={50} placeholder="Products" onChange={(e) => upd((d) => void (d.stats[i].label = e.target.value))} />
              </Field>
            </div>
            <button type="button" aria-label="Remove" className={iconBtn} onClick={() => upd((d) => void d.stats.splice(i, 1))}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {c.stats.length < 4 && (
          <button type="button" onClick={() => upd((d) => void d.stats.push({ value: '', label: '' }))} className={addBtn}>
            <Plus className="h-4 w-4" /> Add a number
          </button>
        )}
      </Section>

      <Section title="About us" hint="Who you are">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Small heading">
            <input className={input} value={c.about.eyebrow} maxLength={80} onChange={(e) => upd((d) => void (d.about.eyebrow = e.target.value))} />
          </Field>
          <Field label="Heading *">
            <input className={input} value={c.about.title} maxLength={160} onChange={(e) => upd((d) => void (d.about.title = e.target.value))} />
          </Field>
        </div>
        <Field label="Text" help="Leave an empty line between paragraphs.">
          <textarea className={input} rows={6} maxLength={2000} value={c.about.text} onChange={(e) => upd((d) => void (d.about.text = e.target.value))} />
        </Field>
        <div>
          <p className="text-sm font-medium text-gray-700 mb-1">Key points (with a green tick)</p>
          <div className="space-y-2">
            {c.about.points.map((p, i) => (
              <div key={i} className="flex gap-2">
                <input className={input} value={p} maxLength={160} onChange={(e) => upd((d) => void (d.about.points[i] = e.target.value))} />
                <button type="button" aria-label="Remove" className={iconBtn} onClick={() => upd((d) => void d.about.points.splice(i, 1))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {c.about.points.length < 6 && (
              <button type="button" onClick={() => upd((d) => void d.about.points.push(''))} className={addBtn}>
                <Plus className="h-4 w-4" /> Add a point
              </button>
            )}
          </div>
        </div>
        <PicturePicker
          label="About picture"
          help="Shown next to the text."
          value={c.about.image_url}
          fallback={DEFAULT_IMAGES.about}
          slot="about"
          maxSide={1400}
          mode="photo"
          onChange={(u) => upd((d) => void (d.about.image_url = u))}
          onNote={setNote}
        />
      </Section>

      <Section title="Products" hint={`The product catalogue: ${visible} shown on the website, ${c.products.items.length - visible} hidden`} defaultOpen>
        <HeadingFields c={c} upd={upd} section="products" />
        <ProductsEditor c={c} upd={upd} onNote={setNote} />
      </Section>

      <Section title="Industries and applications" hint="Where your products are used (up to 8). Remove all to hide the section.">
        <HeadingFields c={c} upd={upd} section="industries" />
        <IconItemsEditor c={c} upd={upd} section="industries" max={8} noun="Industry" />
      </Section>

      <Section title="Manufacturing" hint="How your products are made (up to 6). Remove all to hide the section.">
        <Notice>Describe only what is true for your plant. Do not claim machines, capacity or standards you do not have.</Notice>
        <HeadingFields c={c} upd={upd} section="capabilities" />
        <IconItemsEditor c={c} upd={upd} section="capabilities" max={6} noun="Step" />
      </Section>

      <Section title="Safety and quality" hint="Safe-use advice and quality practices (up to 6). Remove all to hide the section.">
        <HeadingFields c={c} upd={upd} section="quality" />
        <IconItemsEditor c={c} upd={upd} section="quality" max={6} noun="Point" />
      </Section>

      <Section title="Licences and certificates" hint="Optional. Hidden until you add something.">
        <Notice>Add only real licences, registrations, certificates or partners that you can show on request (for example a trade licence or a quality certificate).</Notice>
        <HeadingFields c={c} upd={upd} section="credentials" />
        <div className="space-y-3">
          {c.credentials.items.map((it, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl border bg-gray-50 p-3">
              <div className="min-w-[10rem] flex-1">
                <Field label="Name">
                  <input className={input} value={it.label} maxLength={80} placeholder="e.g. Trade licence" onChange={(e) => upd((d) => void (d.credentials.items[i].label = e.target.value))} />
                </Field>
              </div>
              <div className="min-w-[10rem] flex-[2]">
                <Field label="Details">
                  <input className={input} value={it.text} maxLength={200} placeholder="e.g. Issued by ... , valid until ..." onChange={(e) => upd((d) => void (d.credentials.items[i].text = e.target.value))} />
                </Field>
              </div>
              <button type="button" aria-label="Remove" className={iconBtn} onClick={() => upd((d) => void d.credentials.items.splice(i, 1))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {c.credentials.items.length < 8 && (
            <button type="button" onClick={() => upd((d) => void d.credentials.items.push({ label: '', text: '' }))} className={addBtn}>
              <Plus className="h-4 w-4" /> Add a licence or certificate
            </button>
          )}
        </div>
      </Section>

      <Section title="Why choose us" hint="Your strengths (up to 6). Remove all to hide the section.">
        <HeadingFields c={c} upd={upd} section="why" />
        <IconItemsEditor c={c} upd={upd} section="why" max={6} noun="Point" />
      </Section>

      <Section title="Quote and enquiry section" hint="The section with the enquiry form">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Small heading">
            <input className={input} value={c.cta.eyebrow} maxLength={80} onChange={(e) => upd((d) => void (d.cta.eyebrow = e.target.value))} />
          </Field>
          <Field label="Heading *">
            <input className={input} value={c.cta.title} maxLength={160} onChange={(e) => upd((d) => void (d.cta.title = e.target.value))} />
          </Field>
        </div>
        <Field label="Text">
          <textarea className={input} rows={2} maxLength={300} value={c.cta.text} onChange={(e) => upd((d) => void (d.cta.text = e.target.value))} />
        </Field>
        <PicturePicker
          label="Background picture of the left panel"
          help="Shown softly behind the dark blue colour."
          value={c.cta.image_url}
          fallback={DEFAULT_IMAGES.cta}
          slot="cta"
          maxSide={1600}
          mode="photo"
          onChange={(u) => upd((d) => void (d.cta.image_url = u))}
          onNote={setNote}
        />
        <Field
          label="E-mail address that receives enquiries"
          help="Leave empty to use the contact e-mail below. Every enquiry is also saved in Settings > Enquiries. E-mail alerts need the sender set up in Settings > Backup."
        >
          <input className={input} type="email" inputMode="email" value={c.enquiry.notify_email} maxLength={120} onChange={(e) => upd((d) => void (d.enquiry.notify_email = e.target.value))} />
        </Field>
      </Section>

      <Section title="Contact details" hint="Address, phone, e-mail, hours, map and social links" defaultOpen>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Small heading">
            <input className={input} value={c.contact.eyebrow} maxLength={80} onChange={(e) => upd((d) => void (d.contact.eyebrow = e.target.value))} />
          </Field>
          <Field label="Heading *">
            <input className={input} value={c.contact.title} maxLength={160} onChange={(e) => upd((d) => void (d.contact.title = e.target.value))} />
          </Field>
        </div>
        <Field label="Text under the heading">
          <input className={input} value={c.contact.subtitle} maxLength={300} onChange={(e) => upd((d) => void (d.contact.subtitle = e.target.value))} />
        </Field>
        <Field label="Address" help="You can use more than one line.">
          <textarea className={input} rows={2} maxLength={300} value={c.contact.address} onChange={(e) => upd((d) => void (d.contact.address = e.target.value))} />
        </Field>
        <div>
          <p className="text-sm font-medium text-gray-700 mb-1">Phone numbers (up to 4)</p>
          <div className="space-y-2">
            {c.contact.phones.map((p, i) => (
              <div key={i} className="flex gap-2">
                <input className={input} inputMode="tel" placeholder="+251 9XX XXX XXX" value={p} maxLength={30} onChange={(e) => upd((d) => void (d.contact.phones[i] = e.target.value))} />
                <button type="button" aria-label="Remove" className={iconBtn} onClick={() => upd((d) => void d.contact.phones.splice(i, 1))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {c.contact.phones.length < 4 && (
              <button type="button" onClick={() => upd((d) => void d.contact.phones.push(''))} className={addBtn}>
                <Plus className="h-4 w-4" /> Add a phone number
              </button>
            )}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="E-mail address">
            <input className={input} type="email" inputMode="email" value={c.contact.email} maxLength={120} onChange={(e) => upd((d) => void (d.contact.email = e.target.value))} />
          </Field>
          <Field label="Working hours" help="For example: Mon - Sat, 8:00 - 17:00">
            <input className={input} value={c.contact.hours} maxLength={200} onChange={(e) => upd((d) => void (d.contact.hours = e.target.value))} />
          </Field>
          <Field label="WhatsApp number" help="With country code, for example +251911000000">
            <input className={input} inputMode="tel" value={c.contact.whatsapp} maxLength={30} onChange={(e) => upd((d) => void (d.contact.whatsapp = e.target.value))} />
          </Field>
          <Field label="Telegram username" help="For example @sunshine_chem">
            <input className={input} value={c.contact.telegram} maxLength={60} onChange={(e) => upd((d) => void (d.contact.telegram = e.target.value))} />
          </Field>
          <Field label="Facebook page link">
            <input className={input} inputMode="url" placeholder="https://facebook.com/..." value={c.contact.facebook} maxLength={300} onChange={(e) => upd((d) => void (d.contact.facebook = e.target.value))} />
          </Field>
          <Field label="Instagram link">
            <input className={input} inputMode="url" placeholder="https://instagram.com/..." value={c.contact.instagram} maxLength={300} onChange={(e) => upd((d) => void (d.contact.instagram = e.target.value))} />
          </Field>
          <Field label="LinkedIn link">
            <input className={input} inputMode="url" placeholder="https://linkedin.com/company/..." value={c.contact.linkedin} maxLength={300} onChange={(e) => upd((d) => void (d.contact.linkedin = e.target.value))} />
          </Field>
          <Field label="Google Maps link (for the &quot;Get directions&quot; button)">
            <input className={input} inputMode="url" placeholder="https://maps.app.goo.gl/..." value={c.contact.map_url} maxLength={300} onChange={(e) => upd((d) => void (d.contact.map_url = e.target.value))} />
          </Field>
        </div>
        <Field label="Map on the page (optional)" help="In Google Maps: Share → Embed a map → copy the HTML, and paste it here. Leave empty to hide the map.">
          <textarea className={input} rows={3} value={c.contact.map_embed_url} maxLength={800} onChange={(e) => upd((d) => void (d.contact.map_embed_url = e.target.value))} />
        </Field>
      </Section>

      <Section title="Footer" hint="The short text at the bottom of every page">
        <Field label="Footer text">
          <input className={input} value={c.footer.text} maxLength={200} onChange={(e) => upd((d) => void (d.footer.text = e.target.value))} />
        </Field>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 border-t bg-white/95 p-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:shadow-lg">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={save}
            disabled={pending || !dirty || !available}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-hover disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save website
          </button>
          <a href="/site" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold text-gray-700 hover:border-brand hover:text-brand">
            <ExternalLink className="h-4 w-4" /> View website
          </a>
          <button
            type="button"
            onClick={reset}
            disabled={pending || !available}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-3 text-xs font-semibold text-gray-500 hover:text-red-600 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" /> Reset to default
          </button>
          <span role="status" className={`text-sm ${note ? (note.ok ? 'text-green-700' : 'text-red-600') : 'text-amber-700'}`}>
            {note ? note.text : dirty ? 'You have changes that are not saved yet.' : ''}
          </span>
        </div>
      </div>
    </div>
  )
}
